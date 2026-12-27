// Local PostgreSQL executes the shipping migration. Only the HTTP/Auth boundary is simulated.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { createServer } from "vite";
const db = new PGlite();
const owners = [
  "00000000-0000-4000-8000-000000000001",
  "00000000-0000-4000-8000-000000000002",
];
await db.exec(`
create role service_role; create role anon; create role authenticated;
create schema auth;
grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
insert into auth.users values ('${owners[0]}'),('${owners[1]}');
create function auth.uid() returns uuid language sql as $$ select current_setting('request.jwt.claim.sub')::uuid $$;
`);
await db.exec(
  readFileSync("supabase/migrations/202612260001_folio.sql", "utf8"),
);
await db.exec(
  "alter table auth.users add column email text, add column raw_app_meta_data jsonb, add column raw_user_meta_data jsonb",
);
for (const migration of [
  "202612270001_invitations",
  "202612270002_activation",
  "202612270003_strip_proof",
  "202612270004_public_accounts",
]) {
  await db.exec(
    readFileSync("supabase/migrations/" + migration + ".sql", "utf8"),
  );
}
const claim = (proof) =>
  db.query(
    "insert into auth.users (id,email,raw_user_meta_data) values(gen_random_uuid(), 'sample@folio.invalid', jsonb_build_object('folio_invitation',$1::text)) returning raw_user_meta_data",
    [proof],
  );
await db.exec(`insert into folio_private.invitations values
(encode(sha256(convert_to('expired','UTF8')),'hex'),now()-interval '1 hour'),
(encode(sha256(convert_to('valid','UTF8')),'hex'),now()+interval '1 hour')`);
await assert.rejects(claim("wrong"), /invitation required/);
await assert.rejects(claim("expired"), /invitation required/);
assert.deepEqual((await claim("valid")).rows[0].raw_user_meta_data, {});
assert.deepEqual(
  (
    await db.query(
      `update auth.users set raw_user_meta_data='{"folio_invitation":"spent","other":"preserved"}' where email='sample@folio.invalid' returning raw_user_meta_data`,
    )
  ).rows[0].raw_user_meta_data,
  { other: "preserved" },
);
await assert.rejects(claim("valid"), /invitation required/);
console.log(
  "PASS invalid, expired, valid, stripped and replayed activation proofs",
);
const reserve =
  "select public.folio_reserve_registration(encode(sha256(convert_to('server','UTF8')),'hex')) as ok";
await db.exec("set role service_role");
assert.equal((await db.query(reserve)).rows[0].ok, true);
await db.exec("reset role");
await claim("server");
await assert.rejects(claim("server"), /invitation required/);
await db.exec("update folio_private.registration_window set attempts=120");
assert.equal((await db.query(reserve)).rows[0].ok, false);
for (const role of ["authenticated", "anon"]) {
  await db.exec("set role " + role);
  await assert.rejects(db.exec(reserve), /permission denied/);
}
console.log(
  "PASS public registration proof, throttling and server-only issuance",
);

for (const fn of [
  "folio_read()",
  "folio_photo('id',1)",
  "folio_save(0,'{}','{}','[]')",
]) {
  await assert.rejects(db.exec("select public." + fn), /permission denied/);
}
const as = async (n) =>
  db.exec(`set role authenticated; set request.jwt.claim.sub='${owners[n]}'`);
const rpc = async (name, args = []) => {
  const result = await db.query(
    "select public.folio_" +
      name +
      "(" +
      args.map((_, i) => "$" + (i + 1)).join(",") +
      ") as value",
    args,
  );
  return result.rows[0].value;
};
const base = {
  version: 1,
  currency: "GBP",
  entries: [{ id: "a", image: "" }],
  budgets: {},
};
const image = "/9j/AAECA//Z";
await as(1);
assert.equal(await rpc("save", [0, base, { a: image }, []]), 1);
assert.equal(await rpc("photo", ["a", 1]), image);
await assert.rejects(rpc("save", [0, base, {}, []]), /Stale/);
await assert.rejects(rpc("save", [1, base, { a: "AAAA" }, []]), /constraint/);
assert.equal(await rpc("photo", ["a", 1]), image);
await assert.rejects(
  rpc("save", [1, base, { b: image }, []]),
  /Invalid receipt/,
);
await as(0);
assert.equal(await rpc("read"), null);
assert.equal(await rpc("photo", ["a", 1]), null);
assert.equal(
  (await db.query("delete from folio_private.photos returning *")).rows.length,
  0,
);
assert.equal(
  (await db.query("update folio_private.ledgers set revision=5 returning *"))
    .rows.length,
  0,
);
console.log(
  "PASS SQL grants, row isolation, atomic rollback, orphan rejection and create race",
);
const server = await createServer({
  mode: "cloud",
  envFile: false,
  define: {
    "import.meta.env.VITE_FOLIO_PROJECT": JSON.stringify(
      "abcdefghijklmnopqrst",
    ),
    "import.meta.env.VITE_FOLIO_PUBLISHABLE_KEY": JSON.stringify(
      "sb_publishable_test",
    ),
  },
  server: { host: "127.0.0.1", port: 4328 },
});
await server.listen();
const browser = process.argv.includes("webkit")
  ? await webkit.launch()
  : await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  page.setDefaultTimeout(10000);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (label, value) =>
    page.getByLabel(label, { exact: true }).fill(value);
  const alerts = [],
    errors = [];
  let registered = false,
    deleted = false;
  let fail = false,
    reads = 0,
    refresh = 0,
    logout = false;
  page.on("dialog", (d) => {
    alerts.push(d.message());
    return d.accept();
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("https://*.supabase.co/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "POST,OPTIONS",
    };
    const send = (json, status = 200) =>
      route.fulfill({
        status,
        body: JSON.stringify(json),
        contentType: "application/json",
        headers,
      });
    if (req.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    const body = req.postDataJSON();
    assert.equal(req.headers().apikey, "sb_publishable_test");
    if (url.pathname === "/functions/v1/folio-account") {
      if (body.action === "register") {
        assert.equal(body.username, "sample");
        assert.equal(body.password, "demo-password-88");
        assert.equal(body.code, undefined);
        registered = true;
        return send({ ok: true });
      }
      assert.equal(req.headers().authorization, "Bearer synthetic");
      assert.equal(body.action, "delete");
      assert.equal(body.confirm, "DELETE");
      if (body.password !== "demo-password-88") return send({ ok: false }, 403);
      deleted = true;
      return send({ ok: true });
    }
    if (url.pathname === "/auth/v1/token") {
      if (body.password === "bad") return send({}, 400);
      if (body.refresh_token) refresh++;
      return send({
        access_token: "synthetic",
        refresh_token: "demo",
        expires_in: body.refresh_token ? 3600 : 30,
      });
    }
    assert.equal(req.headers().authorization, "Bearer synthetic");
    if (url.pathname === "/auth/v1/logout") {
      logout = true;
      return route.fulfill({ status: 204, headers });
    }
    if (fail) return send({}, 503);
    try {
      if (url.pathname.endsWith("_read")) return send(await rpc("read"));
      if (url.pathname.endsWith("_photo")) {
        reads++;
        return send(await rpc("photo", [body.receipt_id, body.expected]));
      }
      assert(url.pathname.endsWith("_save"));
      return send(
        await rpc("save", [
          body.expected,
          body.snapshot,
          body.uploads,
          body.retained,
        ]),
      );
    } catch (e) {
      if (e.code === "PT409") return send({}, 409);
      throw e;
    }
  });
  await page.goto(server.resolvedUrls.local[0]);
  const login = async (pw) => {
    await fill("Username", "sample");
    await fill("Password", pw);
    await click("Sign in");
  };
  await login("bad");
  await page.getByRole("alert").waitFor();
  await click("Create an account");
  await fill("Username", "Sample");
  await fill("Password", "demo-password-88");
  await fill("Confirm password", "mismatch");
  await click("Create account");
  await page.getByText("The passwords do not match.").waitFor();
  assert(!registered);
  await fill("Confirm password", "demo-password-88");
  await click("Create account");
  await page.locator("nav").waitFor();
  assert(registered);
  assert.equal(refresh, 1);
  await click("Scan");
  await click("Enter manually");
  await fill("Merchant", "Synthetic shop");
  await fill("Amount", "2.50");
  fail = true;
  await Promise.all([page.waitForEvent("dialog"), click("Save receipt")]);
  fail = false;
  assert.match(alerts.pop(), /unconfirmed/);
  assert.equal(
    await page.getByLabel("Merchant").inputValue(),
    "Synthetic shop",
  );
  await click("Save receipt");
  await page.locator(".row").first().waitFor();
  const snapshot = await rpc("read");
  assert.equal(snapshot.data.entries[0].cents, 250);
  await rpc("save", [1, snapshot.data, {}, []]);
  await click("Set monthly budget");
  await page.locator("form input").fill("20");
  await Promise.all([page.waitForEvent("dialog"), click("Save budget")]);
  assert.match(alerts.pop(), /changed/);
  await click("Close");
  await click("Settings");
  await click("Refresh cloud records");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  const jpeg = await page.evaluate(() =>
    document.createElement("canvas").toDataURL("image/jpeg"),
  );
  const restored = {
    ...snapshot.data,
    entries: [
      {
        ...snapshot.data.entries[0],
        image: jpeg,
        merchant: "Restored",
        items: [{ name: "Bread", category: "Groceries", cents: 250 }],
      },
    ],
  };
  await click("Settings");
  await page
    .locator("input[type=file]")
    .last()
    .setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(restored)),
    });
  await page.getByText("Restored", { exact: true }).first().waitFor();
  await page.reload();
  await login("test");
  await page.locator(".row").first().waitFor();
  assert.equal(reads, 0);
  await page.getByText("Restored", { exact: true }).first().click();
  await page.getByAltText("Receipt", { exact: true }).waitFor();
  assert.equal(reads, 1);
  await click("Save changes");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Back up with images");
  assert.deepEqual(
    JSON.parse(readFileSync(await (await download).path(), "utf8")),
    restored,
  );
  await click("Erase cloud data");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.deepEqual((await rpc("read")).photos, []);
  assert.deepEqual((await rpc("read")).data.entries, []);
  await click("Settings");
  await click("Sign out");
  await page.getByLabel("Password").waitFor();
  assert(logout);
  await login("test");
  await click("Settings");
  await click("Delete account");
  await fill("Current password", "wrong");
  await click("Permanently delete account");
  await page.waitForFunction(
    () => !document.querySelector("form button.danger:disabled"),
  );
  assert(!deleted);
  await fill("Current password", "demo-password-88");
  await click("Permanently delete account");
  await page.getByLabel("Username").waitFor();
  assert(deleted);
  console.log(
    "PASS public sign-up, mismatched passwords, deletion reauthentication and session removal",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(
    await page.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      (await indexedDB.databases()).map((x) => x.name),
    ]),
    [0, 0, []],
  );
  await as(1);
  assert.equal(await rpc("photo", ["a", 1]), image);
  console.log(
    "PASS sign-in, token refresh, offline retry, conflicts, refresh, import, lazy photo, export, erase, logout, zero browser ledger storage",
  );
} finally {
  await browser.close();
  await server.close();
  await db.close();
}
