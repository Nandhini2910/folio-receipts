import { choose } from "./picker.mjs";
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { createServer } from "vite";

// A separate dev server keeps layout diagnostics independent of the native bundle.
const server = await createServer({
  server: { host: "127.0.0.1", port: 4551, hmr: false },
});
await server.listen();
let browser;
try {
  const apple = process.argv.includes("webkit");
  browser = apple
    ? await webkit.launch()
    : await chromium.launch({
        executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
        args: ["--no-sandbox"],
      });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(18000);
  const errors = [];
  const failures = new Set();
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const dialog = p.getByRole("dialog");
  const press = async (key) => {
    await p.keyboard.press(key);
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  const checkLayout = async (context) => {
    const issues = await p.evaluate(() => {
      const errors = [];
      const region =
        document.querySelector("[role=dialog]") || document.documentElement;
      if (region.scrollWidth > region.clientWidth + 1)
        errors.push("horizontal scrolling");
      for (const node of region.querySelectorAll(
        "button, .row strong, .heroMain h1, select, .month",
      )) {
        if (!node.clientWidth) continue;
        const id =
          node.getAttribute("aria-label") || node.innerText.slice(0, 24);
        if (node.scrollWidth > node.clientWidth + 2)
          errors.push("overflow " + id);
        if (
          node.matches("button, select") &&
          (node.offsetWidth < 44 || node.offsetHeight < 44)
        )
          errors.push("small target " + id);
      }
      const dock = document.querySelector("nav");
      if (
        !region.matches("[role=dialog]") &&
        dock.getBoundingClientRect().bottom > innerHeight + 1
      )
        errors.push("dock outside viewport");
      return errors;
    });
    for (const issue of issues) failures.add(context + " " + issue);
  };
  const checkFocus = async (direction) => {
    for (let i = 0; i < 15; i++) {
      await press(direction);
      const failure = await p.evaluate(() => {
        const focused = document.activeElement;
        if (!focused.closest("[role=dialog]")) return "focus escaped";
        const rect = focused.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
        );
        if (!focused.contains(hit))
          return (
            "hidden focus " +
            (focused.getAttribute("aria-label") || focused.tagName)
          );
      });
      if (failure) failures.add(direction + " " + failure);
    }
  };
  await p.goto(server.resolvedUrls.local[0]);
  await button("Scan").waitFor();
  await p.evaluate(() => document.fonts.ready);
  const emptyAction = await button("Add receipt").boundingBox();
  assert(
    emptyAction.y + emptyAction.height <
      (await p.locator("nav").boundingBox()).y,
  );
  await button("Scan").focus();
  await press("Enter");
  await dialog.waitFor();
  await press("Escape");
  await dialog.waitFor({ state: "hidden" });
  if (!(await button("Scan").evaluate((e) => document.activeElement === e)))
    failures.add("Scan lost keyboard focus on Escape");
  await button("Scan").focus();
  await press("Enter");
  await click("Enter manually");
  await p.setViewportSize({ width: 320, height: 350 });
  await p.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await checkLayout("review");
  // WebKit's default keyboard traversal is platform-dependent.
  if (!apple) {
    await checkFocus("Tab");
    await checkFocus("Shift+Tab");
  }
  await press("Escape");
  await dialog.waitFor({ state: "hidden" });
  if (!(await button("Scan").evaluate((e) => document.activeElement === e)))
    failures.add("Scan lost focus after manual review");
  await p.evaluate(() => (document.documentElement.style.fontSize = "100%"));
  await click("Enter manually");
  await p.getByLabel("Merchant", { exact: true }).fill("W".repeat(100));
  await p.getByLabel("Amount", { exact: true }).fill("999999999.99");
  await choose(p, "Receipt category", "Transport");
  await click("Save receipt");
  await dialog.waitFor({ state: "hidden" });
  for (const [width, height, scale] of [
    [320, 568, 100],
    [320, 568, 200],
    [390, 844, 100],
    [430, 932, 150],
    [844, 390, 100],
    [768, 1024, 200],
    [1280, 800, 100],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      (size) => (document.documentElement.style.fontSize = size + "%"),
      scale,
    );
    const context = width + "x" + height + " @" + scale + "%";
    for (const tab of ["Home", "Receipts", "Insights", "Budget"]) {
      await click(tab);
      assert.equal(await button(tab).getAttribute("aria-current"), "page");
      await checkLayout(context + " " + tab);
    }
    await click("Settings");
    await checkLayout(context + " Settings");
    await click("Close");
    await dialog.waitFor({ state: "hidden" });
  }
  assert.deepEqual(errors, []);
  assert.deepEqual([...failures], []);
  console.log(
    "PASS mobile and tablet layouts, desktop, landscape, text scaling, touch targets, dialog navigation and keyboard return",
  );
} finally {
  await browser?.close();
  await server.close();
}
