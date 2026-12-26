import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { preview } from "vite";
import { choose } from "./picker.mjs";

const server = await preview({ preview: { host: "127.0.0.1", port: 4526 } });
const url = server.resolvedUrls.local[0];
const apple = process.argv.includes("webkit");
const browser = apple
  ? await webkit.launch()
  : await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "Europe/London",
  });
  p.setDefaultTimeout(12000);
  const external = [],
    errors = [];
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) => {
    const s = r.request().url();
    if (s.startsWith(url) || /^(blob:|data:)/.test(s)) return r.continue();
    external.push(s);
    return r.abort();
  });
  await p.clock.setFixedTime(new Date("2026-12-15T12:00:00Z"));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const entries = [];
  function add(date, cents, merchant, category, items = []) {
    entries.push({
      id: String(entries.length),
      date,
      cents,
      merchant,
      category,
      items,
      currency: "GBP",
      notes: "",
      image: "",
      text: "",
      kind: "purchase",
    });
  }
  for (let i = 4; i <= 11; i++) {
    const month = "2026-" + String(i).padStart(2, "0");
    add(month + "-03", 500 * i, "High Street Market", "Groceries");
    add(month + "-09", 500, "Cafe", "Dining");
  }
  for (const d of ["01", "08", "15"])
    add("2026-12-" + d, 350, "Bean House", "Dining", [
      { name: "Latte", cents: 350, category: "Dining" },
    ]);
  await p.goto(url);
  await click("Settings");
  const data = {
    version: 1,
    currency: "GBP",
    entries,
    budgets: { "2026-12/GBP": 1400 },
  };
  await p
    .locator("input[type=file]")
    .last()
    .setInputFiles({
      name: "history.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await p.getByText("Backup restored").waitFor();
  await p.reload();
  await click("Insights");
  await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const read = (selector) => p.locator(selector).innerText();
  assert.match(await read(".forecast"), /January 2027/i);
  assert.match(await read(".forecast"), /Hybrid model/);
  assert.match(await read(".forecast"), /Rising/);
  assert.match(await read(".band"), /£/);
  assert.match(await read(".patterns"), /Bean House/);
  assert.match(await read(".patterns"), /Latte[\s\S]*22 Dec/);
  assert.match(await read(".pace"), /21 Dec/);
  assert.match(await read(".saving"), /Worth reviewing/);
  assert.match(
    await read(".saving"),
    /One fewer purchase of Latte could save about £3.50/,
  );
  const initial = await read(".forecast h3");
  await click("20%");
  assert.match(await read(".outcome"), /£1.00/);
  await choose(p, "Savings category", "Groceries");
  assert.doesNotMatch(await read(".outcome"), /£1.00/);
  assert.equal(await read(".forecast h3"), initial);
  await p.locator(".method summary").click();
  assert.match(await read(".method"), /absolute errors/);
  await p.locator(".method summary").click();
  await p.evaluate(() => document.fonts.ready);
  if (process.argv.includes("--capture"))
    await p
      .locator(".forecast")
      .screenshot({
        path: "reference/forecast.png",
        animations: "disabled",
        style: "nav,.toast{visibility:hidden}",
      });
  const violations = await p.evaluate(async () =>
    (
      await window.axe.run({
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  );
  assert.deepEqual(violations, []);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  assert.deepEqual(
    await p.evaluate(() =>
      Array.from(document.querySelectorAll("article,article *"))
        .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
        .map((e) => e.className),
    ),
    [],
  );
  await p.evaluate(() => (document.documentElement.style.fontSize = "100%"));
  await choose(p, "Report currency", "EUR");
  await p.getByText("Showing EUR").waitFor();
  assert.equal(
    await p.locator(".forecast h3,.pace,.patterns,.saving").count(),
    0,
  );
  await choose(p, "Report currency", "GBP");
  await p.getByText("Showing GBP").waitFor();
  assert.equal(await read(".forecast h3"), initial);
  await click("Settings");
  await click("Erase local data");
  await p.getByText("Local data cleared").waitFor();
  await click("Insights");
  assert.equal(
    await p.locator(".forecast h3,.pace,.patterns,.saving").count(),
    0,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "PASS offline learning, model selection, confidence ranges, repeats, overspend date, savings, accessibility, currency switch and erase",
  );
} finally {
  await browser.close();
  await server.close();
}
