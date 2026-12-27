import { choose } from "./picker.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { preview } from "vite";
const server = await preview({ preview: { host: "127.0.0.1", port: 4299 } });
const url = server.resolvedUrls.local[0];
const browser = process.argv.includes("webkit")
  ? await webkit.launch()
  : await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "America/Los_Angeles",
  });
  p.setDefaultTimeout(12000);
  const errors = [],
    external = [],
    violations = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    console.log(m.text());
  });
  await p.route("**/*", (r) => {
    const u = r.request().url();
    if (u.startsWith(url) || /^(blob:|data:)/.test(u)) return r.continue();
    external.push(u);
    return r.abort();
  });
  let accept = true,
    dialogs = [];
  p.on("dialog", async (d) => {
    dialogs.push(d.message());
    await (accept ? d.accept() : d.dismiss());
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const field = (name) => p.getByLabel(name, { exact: true });
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    if (process.argv.includes("--capture"))
      await p.screenshot({
        path: "reference/" + name + ".png",
        animations: "disabled",
        mask: [],
        style: ".toast{visibility:hidden}",
      });
    const issues = await p.evaluate(async () =>
      (
        await window.axe.run({
          runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        })
      ).violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
    );
    if (issues.length) {
      violations.push([name, issues]);
      console.log(name, JSON.stringify(issues));
    }
  };
  const load = async () => {
    await p.goto(url);
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    await p.locator("nav").waitFor();
  };
  await load();
  await shot("welcome");
  await click("Scan");
  await shot("capture");
  const image = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 850;
    c.height = 630;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 850, 630);
    ctx.fillStyle = "black";
    ctx.font = "bold 42px monospace";
    [
      "GREEN MARKET",
      "12 Main Street",
      "Apples         8.50",
      "Bread          7.50",
      "SUBTOTAL      16.00",
      "TAX            2.25",
      "TOTAL         18.25",
      "CASH          50.00",
      "CHANGE        31.75",
    ].forEach((l, i) => ctx.fillText(l, 80, 70 + i * 59));
    return c.toDataURL().split(",")[1];
  });
  const file = {
    name: "market.png",
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64"),
  };
  const upload = () => p.locator("input[type=file]").nth(1).setInputFiles(file);
  await upload();
  await field("Amount").waitFor({ timeout: 65000 });
  console.log(
    "OCR",
    await p.locator("pre").allTextContents(),
    await field("Amount").inputValue(),
  );
  assert.equal(await field("Amount").inputValue(), "18.25");
  assert.equal(await field("Merchant").inputValue(), "GREEN MARKET");
  assert.equal(await p.locator(".line").count(), 2);
  await shot("review");
  await p.getByText("Apples", { exact: true }).click();
  const picker = p.getByRole("button", { name: /Product category/ });
  await picker.click();
  await p.keyboard.press("ArrowDown");
  assert.equal(
    await p.locator("dialog[open] button:focus").getAttribute("aria-label"),
    "Dining",
  );
  await p.keyboard.press("Escape");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await choose(p, "Product category", "Shopping");
  await click("Apply product");
  await p.locator(".groupTitle").getByText("Shopping").waitFor();
  await field("Merchant").fill("Green Market");
  const date = await field("Date").inputValue();
  await click("Save receipt");
  await p.getByText("Receipt saved").waitFor();
  await load();
  const net = async (s) => {
    await p.waitForFunction(
      (s) => document.querySelector(".hero h1")?.textContent === s,
      s,
    );
    assert.equal(await p.locator(".hero h1").innerText(), s);
  };
  await net("$18.25");
  await click("Insights");
  assert.equal(await p.locator(".forecast h3").innerText(), "$18.25");
  assert.match(await p.locator(".forecast").innerText(), /Shopping[\s\S]*8.50/);
  await click("Receipts");
  await field("Search receipts").fill("apples");
  await choose(p, "Filter category", "Shopping");
  assert.equal(await p.locator(".row strong").innerText(), "$8.50");
  await p.locator(".row").click();
  await click("Add product");
  // The editor focuses the first field on the next animation frame.
  // Wait for that handoff before filling the price so focus cannot move back.
  await p.locator(".basket .editor input:focus").waitFor();
  await field("Product name").fill("Milk");
  await field("Line price").fill("1.00");
  assert.equal(await field("Product name").inputValue(), "Milk");
  assert.equal(await field("Line price").inputValue(), "1.00");
  await click("Apply product");
  await click("Remove Milk");
  await click("Save changes");
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  await click("Home");
  const add = async (name, value, cat, refund = false) => {
    await click("Scan");
    await p.getByRole("dialog").getByText("Enter manually").click();
    if (refund) await click("refund");
    await field("Merchant").fill(name);
    await field("Amount").fill(value);
    await choose(p, "Receipt category", cat);
    await click("Save receipt");
  };
  accept = false;
  await add("green market", "18.25", "Groceries");
  assert.match(dialogs.pop(), /similar/);
  accept = true;
  await click("Close");
  await add("Milo Coffee", "6.75", "Dining");
  await add("Green Market", "5", "Groceries", true);
  await net("$20.00");
  await click("Set monthly budget");
  await p.locator("form input").fill("19");
  await click("Save budget");
  await p.getByText("$1.00 over").waitFor();
  await click("Budget");
  await click("Edit budget");
  await p.locator("form input").fill("600");
  await click("Save budget");
  await click("Home");
  await add("Northline", "45.50", "Transport");
  await add("Studio Goods", "126.20", "Shopping");
  await add("Olive Kitchen", "32.50", "Dining");
  await net("$224.20");
  await shot("home");
  await click("Insights");
  await shot("insights");
  await click("Receipts");
  await shot("ledger");
  await field("Search receipts").fill("coffee");
  await choose(p, "Filter category", "Dining");
  assert.equal(await p.locator(".row").count(), 1);
  await p.locator(".row").first().click();
  await field("Amount").fill("7.75");
  await click("Save changes");
  await click("Home");
  await net("$225.20");
  await click("Previous month");
  await click("Enter manually");
  assert.equal((await field("Date").inputValue()).slice(-2), "01");
  await click("Close");
  await click("Next month");
  await net("$225.20");
  await choose(p, "Report currency", "EUR");
  await net("€0.00");
  await add("Euro Shop", "9", "Shopping");
  await net("€9.00");
  await choose(p, "Report currency", "USD");
  await net("$225.20");
  await click("Settings");
  await shot("settings");
  async function exportFile(name) {
    const pending = p.waitForEvent("download");
    await click(name);
    return fs.readFileSync(await (await pending).path(), "utf8");
  }
  assert.match(await exportFile("Export all as CSV"), /refund,USD,-5.00/);
  const backup = await exportFile("Back up with images");
  assert.equal(JSON.parse(backup).entries.length, 7);
  assert.equal(
    JSON.parse(backup).entries.find((e) => e.text).items[0].category,
    "Shopping",
  );
  await click("Erase local data");
  await net("$0.00");
  await click("Settings");
  const restore = (data) =>
    p
      .locator("input[type=file]")
      .last()
      .setInputFiles({
        name: "backup.json",
        mimeType: "application/json",
        buffer: Buffer.from(data),
      });
  await Promise.all([p.waitForEvent("dialog"), restore("{}")]);
  assert.match(dialogs.pop(), /Invalid/);
  await restore(backup);
  await p.getByText("Backup restored").waitFor();
  await net("$225.20");
  await click("Receipts");
  await p.getByText("Olive Kitchen").click();
  await click("Delete receipt");
  await click("Home");
  await net("$192.70");
  await click("Scan");
  await upload();
  await click("Cancel scan");
  await net("$192.70");
  for (const width of [320, 390, 430, 768, 1280]) {
    await p.setViewportSize({ width, height: 850 });
    for (const tab of ["Home", "Receipts", "Budget", "Insights"]) {
      await click(tab);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " " + tab,
      );
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.deepEqual(violations, []);
  console.log(
    "Passed UI, offline OCR, persistence, refunds, duplicates, corrections, currency, budget, export, restore, deletion, cancel, responsive widths and accessibility checks",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
