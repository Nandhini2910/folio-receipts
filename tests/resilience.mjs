import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 4301 } });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 650 } });
  const dialogs = [];
  page.on("dialog", async (d) => {
    dialogs.push(d.message());
    await d.accept();
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const upload = (buffer) =>
    page
      .locator("input[type=file]")
      .nth(1)
      .setInputFiles({ name: "sample.png", mimeType: "image/png", buffer });
  const url = server.resolvedUrls.local[0];
  await page.goto(url);
  await click("Scan");
  await upload(Buffer.from("corrupt"));
  await page.waitForFunction(
    () => document.querySelector("[role=dialog]")?.ariaLabel === "Add receipt",
  );
  await click("Close");
  assert.match(dialogs.pop(), /Could not open/);
  await click("Scan");
  const blank = Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 500;
      c.height = 500;
      return c.toDataURL().split(",")[1];
    }),
    "base64",
  );
  await upload(blank);
  await page.getByText(/No text recognized/).waitFor();
  assert.equal(await page.getByLabel("Amount").inputValue(), "");
  await page.keyboard.press("Escape");
  assert.match(dialogs.pop(), /Discard/);
  await click("Enter manually");
  await page.getByLabel("Merchant").fill("M".repeat(100));
  await page.getByLabel("Amount").fill("0.001");
  await click("Save receipt");
  assert.match(dialogs.pop(), /positive amount/);
  await page.getByLabel("Amount").fill("999999999.99");
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("Storage is full", "QuotaExceededError");
    };
  });
  await Promise.all([page.waitForEvent("dialog"), click("Save receipt")]);
  assert.match(dialogs.pop(), /Nothing saved/);
  assert.equal(await page.getByLabel("Amount").inputValue(), "999999999.99");
  await page.getByRole("button", { name: "Save receipt" }).evaluate((b) => {
    b.click();
    b.click();
  });
  await page.getByText("Receipt saved").waitFor();
  assert.equal(await page.locator(".hero h1").innerText(), "$999,999,999.99");
  await page.reload();
  await page.getByText("1 receipt", { exact: true }).waitFor();
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  for (const tab of ["Home", "Insights", "Receipts", "Budget"]) {
    await click(tab);
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    assert.equal(width, 320, tab + " at 200%");
  }
  console.log(
    "Passed corrupt image, empty OCR, discard, validation, storage fault recovery, double submit, maximum amount and 200% width checks",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
