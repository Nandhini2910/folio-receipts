import { choose } from "./picker.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4305 } });
const url = server.resolvedUrls.local[0];
const apple = process.argv.includes("webkit");
const browser = apple
  ? await webkit.launch()
  : await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
try {
  const context = await browser.newContext({
    viewport: { width: 375, height: 760 },
    timezoneId: "Pacific/Auckland",
  });
  const p = await context.newPage();
  p.setDefaultTimeout(20000);
  const errors = [],
    dialogs = [];
  let accept = true;
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("dialog", async (d) => {
    dialogs.push(d.message());
    await (accept ? d.accept() : d.dismiss());
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const field = (name) => p.getByLabel(name, { exact: true });
  const shown = (text) => p.getByText(text, { exact: true }).first().waitFor();
  const close = () => p.getByRole("dialog").waitFor({ state: "hidden" });
  const net = async (value) => {
    await p.waitForFunction(
      (v) => document.querySelector(".hero h1")?.textContent === v,
      value,
    );
  };
  const add = async (refund = false) => {
    await click("Scan");
    await p.getByRole("dialog").getByText("Enter manually").click();
    if (refund) await click("refund");
    await field("Amount").fill("10,75");
    await field("Merchant").fill("Market & Tea");
    await field("Notes (optional)").fill("Late TRIP");
    await field("Date").fill("2024-12-31");
    await choose(p, "Receipt category", "Dining");
    await click("Save receipt");
    await close();
  };
  await p.goto(url);
  await net("$0.00");
  await add();
  await net("$10.75");
  await shown("December 2024");
  await click("Set monthly budget");
  await p.locator("form input").fill("10.75");
  accept = false;
  await click("Close");
  assert.match(dialogs.pop(), /Discard/);
  assert.equal(await p.locator("form input").inputValue(), "10.75");
  accept = true;
  await click("Save budget");
  await shown("$0.00 left");
  await add();
  assert.match(dialogs.pop(), /similar/);
  await net("$21.50");
  await click("Receipts");
  await field("Search receipts").fill("tRiP");
  assert.equal(await p.locator(".row").count(), 2);
  await choose(p, "Filter category", "Bills");
  await click("No matches · Clear filters");
  await p.locator(".row").first().click();
  await field("Date").fill("2025-01-01");
  await choose(p, "Receipt currency", "GBP");
  await click("Save changes");
  await close();
  await shown("January 2025");
  await click("Home");
  await net("£10.75");
  await p.reload();
  await p.locator("nav").waitFor();
  assert.equal(
    await p
      .getByRole("button", { name: "Report currency" })
      .getAttribute("value"),
    "GBP",
  );
  await choose(p, "Report currency", "USD");
  await net("$0.00");
  await add(true);
  await net("$0.00");
  await click("Receipts");
  await p.locator(".row").filter({ hasText: "-$10.75" }).click();
  await field("Date").fill("2025-01-01");
  await click("Save changes");
  await close();
  await click("Insights");
  await net("-$10.75");
  await shown("$21.50 less than December 2024");
  assert.equal(await p.locator("article .track i").count(), 0);
  await click("Previous month");
  await net("$10.75");
  await shown("$0.00 left");
  await click("Budget");
  await click("Edit budget");
  await click("Remove budget");
  await shown("Set budget");
  await click("Next month");
  await net("-$10.75");
  console.log(
    "PASS date migration, currency persistence, duplicate override, filter reset, budget boundaries and refund-only comparison",
  );
  await click("Settings");
  const restore = async (v) =>
    p
      .locator("input[type=file]")
      .last()
      .setInputFiles({
        name: "data.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(v)),
      });
  const sample = {
    id: "1",
    merchant: "Test",
    date: "2024-01-01",
    kind: "purchase",
    currency: "USD",
    cents: 900,
    category: "Other",
    image: "data:image/jpeg;base64,/9j/AAAA/9k=",
    notes: "",
    text: "",
  };
  const backup = {
    version: 1,
    currency: "USD",
    entries: [sample],
    budgets: {},
  };
  await Promise.all([p.waitForEvent("dialog"), restore(backup)]);
  assert.match(dialogs.pop(), /Invalid/);
  accept = false;
  await Promise.all([
    p.waitForEvent("dialog"),
    restore({ ...backup, entries: [] }),
  ]);
  assert.match(dialogs.pop(), /Replace/);
  await click("Close");
  await net("-$10.75");
  await click("Receipts");
  await p.locator(".row").first().click();
  await click("Delete receipt");
  assert.match(dialogs.pop(), /Delete/);
  await click("Close");
  await click("Home");
  await net("-$10.75");
  accept = true;
  console.log(
    "PASS invalid photo, cancelled restore and cancelled deletion preserve original ledger",
  );
  const other = await context.newPage();
  await other.goto(url);
  await other.locator("nav").waitFor();
  await choose(other, "Report currency", "EUR");
  await other.getByText("Showing EUR").waitFor();
  await Promise.all([
    p.waitForEvent("dialog"),
    choose(p, "Report currency", "CAD"),
  ]);
  assert.match(dialogs.pop(), /changed elsewhere/);
  await p.reload();
  await p.locator("nav").waitFor();
  assert.equal(
    await p
      .getByRole("button", { name: "Report currency" })
      .getAttribute("value"),
    "EUR",
  );
  await other.close();
  await p.route("**/ocr/eng.traineddata.bin", (route) => route.abort());
  await click("Scan");
  const img = await p.evaluate(
    () => document.createElement("canvas").toDataURL().split(",")[1],
  );
  await p
    .locator("input[type=file]")
    .nth(1)
    .setInputFiles({
      name: "image.png",
      mimeType: "image/png",
      buffer: Buffer.from(img, "base64"),
    });
  await p.getByText(/No text recognized/).waitFor();
  assert.equal(await field("Amount").inputValue(), "");
  await field("Amount").fill("2.00");
  await field("Merchant").fill("Manual recovery");
  await click("Save receipt");
  await net("€2.00");
  assert.deepEqual(errors, []);
  console.log("PASS conflicting writers and manual recovery without OCR model");
} finally {
  await browser.close();
  server.httpServer.close();
}
