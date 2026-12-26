import test from "node:test";
import assert from "node:assert/strict";
import { empty, move, type Vault, type Entry } from "../src/domain";
import { insights } from "../src/learning";
const day = "2026-12-15";
function purchase(
  date: string,
  cents: number,
  props: Partial<Entry> = {},
): Entry {
  return {
    date,
    cents,
    category: "Dining",
    currency: "USD",
    merchant: "Cafe",
    id: date,
    notes: "",
    image: "",
    text: "",
    kind: "purchase",
    ...props,
  };
}
function ledger(values: number[]): Vault {
  return {
    ...empty(),
    entries: values.map((n, i) =>
      purchase(move("2026-12", i - values.length) + "-05", n),
    ),
  };
}
test("no history or future leakage, edited snapshot recalculates", () => {
  const v = empty();
  assert.equal(insights(v, day).total, 0);
  v.entries = [
    purchase("2026-12-16", 800),
    purchase(day, 350),
    purchase(day, 900, { currency: "GBP" }),
  ];
  const original = structuredClone(v);
  assert.equal(insights(v, day).total, 350);
  assert.deepEqual(v, original);
  v.entries[1].cents = 230;
  assert.equal(insights(v, day).total, 230);
});
test("short history retains rolling mean and withholding of unsupported range", () => {
  const one = insights(ledger([100]), day);
  assert.equal(one.total, 100);
  assert.equal(one.band, null);
  const short = insights(ledger([100, 200, 300, 400, 500]), day);
  assert.equal(short.total, 400);
  assert.equal(short.rows[0].weight, 0);
});
test("learns rising and falling trends, forecasts two steps from last complete month", () => {
  const up = insights(ledger([100, 200, 300, 400, 500, 600, 700, 800]), day);
  assert.ok(up.total > 800 && up.total <= 1000);
  assert.ok(up.rows[0].weight > 0);
  assert.equal(up.rows[0].trend, "Rising");
  assert.ok(up.band && up.band.low <= up.total && up.band.high >= up.total);
  const down = insights(ledger([1000, 900, 800, 700, 600, 500, 400, 300]), day);
  assert.equal(down.rows[0].trend, "Falling");
  assert.ok(down.total < 300);
});
test("flat history, reversals and gaps fall back", () => {
  for (const values of [
    [200, 200, 200, 200, 200, 200],
    [100, 200, 300, 400, 100, 50],
  ]) {
    assert.equal(insights(ledger(values), day).rows[0].weight, 0);
  }
  const v = ledger([100, 200, 300, 400, 500, 600]);
  v.entries.splice(3, 1);
  assert.equal(insights(v, day).rows[0].weight, 0);
});
test("recurrence uses separate days and excludes refunds, stale events and other currencies", () => {
  const v = empty();
  v.entries = [1, 8, 15].map((n) =>
    purchase("2026-12-" + String(n).padStart(2, "0"), 350, {
      items: [{ name: "Latte", category: "Dining", cents: 350 }],
    }),
  );
  v.entries.push(
    purchase(day, 200, { kind: "refund" }),
    purchase("2026-12-07", 900, { currency: "GBP" }),
  );
  const r = insights(v, day);
  assert.equal(r.repeats[0].due, "2026-12-22");
  assert.equal(r.repeats[0].cost, 350);
  assert.equal(r.habit?.visits, 3);
  assert.equal(r.total, 850);
  assert.deepEqual(insights(v, "2027-04-12").repeats, []);
  v.entries[0].date = day;
  assert.deepEqual(insights(v, day).repeats, []);
});
test("budget forecasts first day over, including equality and refunds", () => {
  const v = empty();
  v.entries = [purchase(day, 1500)];
  v.budgets["2026-12/USD"] = 2000;
  assert.equal(insights(v, day).budget?.crossing, "2026-12-21");
  v.entries.push(purchase(day, 1200, { kind: "refund" }));
  assert.equal(insights(v, day).budget?.crossing, null);
  v.budgets["2026-12/USD"] = 250;
  assert.equal(insights(v, day).budget?.crossing, day);
  assert.equal(insights(v, "2027-01-01").budget, null);
});
test("flags unusual discretionary spending without labelling essentials", () => {
  const v = ledger([500, 500, 500]);
  v.entries.push(
    purchase(day, 900),
    purchase(day, 5000, { category: "Health" }),
  );
  assert.equal(insights(v, day).review?.category, "Dining");
  v.entries.pop();
  v.entries.pop();
  assert.equal(insights(v, day).review, undefined);
});
test("monthly recurrence follows calendar dates, clamps leap February and ignores same-day duplicates", () => {
  const v = empty();
  v.entries = ["2023-11-30", "2023-12-30", "2024-01-30", "2024-01-30"].map(
    (d) => purchase(d, 500),
  );
  const r = insights(v, "2024-02-12");
  assert.equal(r.repeats[0].due, "2024-02-29");
  assert.equal(r.repeats[0].cost, 500);
});
test("irregular purchases never produce a schedule", () => {
  const v = empty();
  v.entries = ["2026-12-01", "2026-12-03", "2026-12-15"].map((d) =>
    purchase(d, 100),
  );
  assert.equal(insights(v, day).repeats.length, 0);
});
test("calendar lengths and remaining pace respect month-end and no data", () => {
  const v = empty();
  v.budgets = { "2024-02/USD": 2800 };
  assert.equal(insights(v, "2024-02-16").budget?.projected, null);
  v.entries = [purchase("2024-02-14", 1400)];
  assert.equal(insights(v, "2024-02-14").budget?.crossing, "2024-02-29");
  assert.equal(insights(v, "2024-02-29").budget?.projected, 1400);
});
test("mixed products and refunds feed only their allocated shares", () => {
  const v = ledger([1000, 1000, 1000, 1000, 1000, 1000]);
  for (const e of v.entries)
    e.items = [
      { name: "Milk", cents: 800, category: "Groceries" },
      { name: "Tea", cents: 1200, category: "Dining" },
    ];
  v.entries.push(
    purchase("2026-11-25", 300, { kind: "refund", category: "Dining" }),
  );
  const r = insights(v, day);
  assert.equal(r.total, 900);
  assert.equal(r.rows.find((x) => x.category === "Groceries")?.cents, 400);
});
test("generated ledgers conserve nonnegative integer forecasts and ordered ranges", () => {
  for (let seed = 1; seed <= 150; seed++) {
    const v = ledger(
      Array.from(
        { length: (seed % 17) + 1 },
        (_, i) => ((seed * i + 123) ** 2 % 100000) + 1,
      ),
    );
    v.entries.forEach((e, i) => {
      if ((i + seed) % 5 === 0) e.kind = "refund";
      if (i % 3 === 0) e.category = "Transport";
    });
    const f = insights(v, day);
    assert.equal(
      f.total,
      f.rows.reduce((n, r) => n + r.cents, 0),
    );
    for (const { cents, band } of [
      ...f.rows,
      { cents: f.total, band: f.band },
    ]) {
      assert.ok(Number.isSafeInteger(cents) && cents >= 0);
      if (band)
        assert.ok(band.low >= 0 && band.low <= cents && band.high >= cents);
    }
    assert.equal(
      f.total,
      insights({ ...v, entries: [...v.entries].reverse() }, day).total,
    );
  }
});
test("overdue merchant patterns cannot displace the next upcoming product", () => {
  const v = ledger([100, 100, 100, 100]);
  v.entries.push(
    ...["01", "08", "15"].map((d) =>
      purchase("2026-12-" + d, 100, {
        items: [{ name: "Latte", category: "Dining", cents: 100 }],
      }),
    ),
  );
  const r = insights(v, day);
  assert.equal(r.repeats[0].name, "Latte");
  assert.equal(r.repeats[0].merchant, false);
  assert.ok(r.repeats.every((x) => x.due >= day));
});
