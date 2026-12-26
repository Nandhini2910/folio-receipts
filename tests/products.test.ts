import test from "node:test";
import assert from "node:assert/strict";
import {
  empty,
  validate,
  type Entry,
  products,
  forecast,
  allocation,
} from "../src/domain";

const text =
  "Sainsbury's\n2 x Apples £1.20 A\nToothpaste 2,40\nClubcard savings 0.30\nVAT 0.25\nSubtotal 3.60\nTotal GBP 3.60\nVISA Debit 3.60";
const receipt: Entry = {
  id: "one",
  merchant: "Shop",
  date: "2025-12-01",
  currency: "USD",
  category: "Other",
  kind: "purchase",
  text,
  image: "",
  notes: "",
  cents: 360,
};
test("mixed UK basket ignores tender, totals and taxes", () => {
  assert.deepEqual(products(text), [
    { name: "2 x Apples", cents: 120, category: "Groceries" },
    { name: "Toothpaste", cents: 240, category: "Health" },
  ]);
  assert.deepEqual(
    products("Bread -1.00\nDiscount 1.00\nCARD 22.44\nTOTAL 1.00\nCash 10.00"),
    [],
  );
});
test("old records stay unchanged and corrections survive backup", () => {
  const v = { ...empty(), entries: [receipt] };
  assert.deepEqual(validate(structuredClone(v)), v);
  const items = products(text);
  assert.equal(
    validate(
      JSON.parse(JSON.stringify({ ...v, entries: [{ ...receipt, items }] })),
    ).entries[0].items?.length,
    2,
  );
  for (const bad of [
    null,
    {},
    [null],
    [{ ...items[0], cents: 0 }],
    [{ ...items[0], name: " " }],
    [{ ...items[0], category: "unknown" }],
    Array(201).fill(items[0]),
  ])
    assert.throws(() =>
      validate({ ...v, entries: [{ ...receipt, items: bad as any }] }),
    );
});
test("reconciles discounts and tax and signs refunds exactly once", () => {
  const e = { ...receipt, items: products(text) };
  assert.deepEqual(allocation(e), { Groceries: 120, Health: 240 });
  assert.deepEqual(allocation({ ...e, kind: "refund" }), {
    Groceries: -120,
    Health: -240,
  });
  assert.deepEqual(allocation({ ...e, cents: 330 }), {
    Groceries: 110,
    Health: 220,
  });
  assert.deepEqual(allocation({ ...e, cents: 375 }), {
    Groceries: 120,
    Health: 240,
    Other: 15,
  });
  for (let n = 1; n < 500; n++)
    assert.equal(
      Object.values(allocation({ ...e, cents: n })).reduce((a, b) => a + b, 0),
      n,
    );
});
test("forecast excludes partial and future months, other currencies and respects gaps and returns", () => {
  const v = empty();
  assert.deepEqual(forecast(v, "2026-01").rows, []);
  v.entries = [
    { ...receipt, items: products(text) },
    {
      ...receipt,
      date: "2025-10-03",
      category: "Health",
      kind: "refund",
      cents: 90,
    },
    { ...receipt, date: "2026-01-03" },
    { ...receipt, currency: "GBP" },
    { ...receipt, date: "2025-09-30" },
  ];
  assert.deepEqual(forecast(v, "2026-01"), {
    months: 3,
    rows: [
      { category: "Health", cents: 50 },
      { category: "Groceries", cents: 40 },
    ],
  });
  assert.equal(forecast(v, "2025-10").months, 1);
});

test("learns a corrected category and handles attached currency markers", () => {
  const items = [{ name: "House Blend", category: "Dining", cents: 200 }];
  assert.deepEqual(
    products("House Blend£2.00\nTotal £2.00\nOffer 4.00", [
      { ...receipt, items },
    ]),
    items,
  );
});
test("new users get a clearly distinguishable provisional estimate", () => {
  assert.deepEqual(forecast({ ...empty(), entries: [receipt] }, "2025-12"), {
    months: 0,
    rows: [{ category: "Other", cents: 360 }],
  });
});
