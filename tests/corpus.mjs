// Repeatable synthetic OCR and storage exercise. No real receipts or external services.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 4553, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage();
  const url = server.resolvedUrls.local[0];
  const unexpected = [];
  await page.route("**/*", (route) => {
    const u = route.request().url();
    if (u.startsWith(url) || /^(data:|blob:)/.test(u)) return route.continue();
    unexpected.push(u);
    return route.abort();
  });
  await page.goto(url);
  await page.locator("nav").waitFor();
  const scores = [];
  for (let batch = 0; batch < 10; batch++) {
    const result = await page.evaluate(async (batch) => {
      const { scan, resize } = await import("/src/device.ts");
      const { parse, empty, sum } = await import("/src/domain.ts");
      const { read, save } = await import("/src/storage.ts");
      const results = [];
      const canvas = document.createElement("canvas");
      canvas.width = 780;
      canvas.height = 560;
      const ctx = canvas.getContext("2d");
      for (let n = batch * 10; n < batch * 10 + 10; n++) {
        const cents = 1234 + 173 * n;
        const labels = [
          "TOTAL",
          "GRAND TOTAL",
          "AMOUNT PAID",
          "TOTAL DUE",
          "FINAL TOTAL",
        ];
        const amount = (cents / 100).toFixed(2);
        ctx.save();
        ctx.fillStyle = n % 2 ? "#f5f2e9" : "white";
        ctx.fillRect(0, 0, 780, 560);
        ctx.translate(65, 75);
        ctx.rotate(((n % 5) - 2) * 0.006);
        ctx.fillStyle = n % 3 ? "#151515" : "#454545";
        ctx.font =
          (batch % 2 ? "bold " : "") +
          (32 + (n % 7)) +
          "px " +
          ["monospace", "sans-serif", "serif"][batch % 3];
        const code = ["USD", "EUR", "GBP", "CAD", "INR", "AUD"][n % 6];
        const lines = [
          "PINE MARKET",
          "2024-12-31",
          "ITEMS     4",
          "SUBTOTAL   " + ((cents - 120) / 100).toFixed(2),
          "TAX        1.20",
          labels[n % 5] +
            "   " +
            code +
            " " +
            (n % 4 === 0 ? amount.replace(".", ",") : amount),
          "CASH     250.00",
          "CHANGE   " + ((25000 - cents) / 100).toFixed(2),
        ];
        lines.forEach((line, i) => ctx.fillText(line, 0, i * 60));
        ctx.restore();
        const image = await resize(
          await new Promise((resolve) =>
            canvas.toBlob(resolve, "image/jpeg", 0.8),
          ),
        );
        const t = performance.now();
        const text = await scan(image, new AbortController().signal, () => {});
        const fields = parse(text, "USD");
        results.push({
          n,
          ms: Math.round(performance.now() - t),
          expected: cents,
          actual: fields.cents,
          date: fields.date === "2024-12-31",
          code: fields.currency === code,
          merchant: fields.merchant === "PINE MARKET",
        });
        if (n === 0) {
          const vault = empty();
          for (let k = 0; k < 200; k++)
            vault.entries.push({
              id: String(k),
              merchant: "Pine Market",
              currency: "USD",
              date: "2024-12-31",
              category: "Groceries",
              kind: "purchase",
              notes: "",
              cents,
              image,
              text,
            });
          const start = performance.now();
          await save(vault);
          const ms = Math.round(performance.now() - start);
          const reopened = await read();
          if (
            sum(reopened.entries) !== 200 * cents ||
            reopened.entries.some((e) => e.image !== image)
          )
            throw Error("Large ledger mismatch");
          results[0].storage = { ms, bytes: JSON.stringify(vault).length };
        }
      }
      return results;
    }, batch);
    scores.push(...result);
    console.log("Completed", scores.length, "images");
  }
  const exact = scores.filter((r) => r.actual === r.expected).length;
  const missing = scores.filter((r) => !r.actual).length;
  const count = (k) => scores.filter((r) => r[k]).length;
  console.log(
    JSON.stringify({
      exact,
      missing,
      wrong: 100 - exact - missing,
      merchant: count("merchant"),
      date: count("date"),
      currency: count("code"),
      p95ms: scores.map((r) => r.ms).sort((a, b) => a - b)[94],
      storage: scores[0].storage,
    }),
  );
  console.log(
    "Mismatches",
    scores
      .filter((r) => r.expected !== r.actual)
      .map((r) => [r.n, r.expected, r.actual]),
  );
  assert.deepEqual(unexpected, []);
  assert(exact >= 90);
} finally {
  await browser.close();
  await server.close();
}
