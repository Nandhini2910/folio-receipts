import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { openDB } from "idb";
import { read, save } from "../src/storage";
import {
  empty,
  cents,
  period,
  sum,
  move,
  duplicate,
  parse,
  validate,
  csv,
  type Entry,
} from "../src/domain";
const sample: Entry = {
  id: "a",
  merchant: "Market",
  date: "2024-04-30",
  cents: 1825,
  currency: "USD",
  kind: "purchase",
  category: "Groceries",
  notes: "",
  image: "",
  text: "",
};
const fixture = {
  ...empty(),
  entries: [
    sample,
    { ...sample, id: "b", cents: 675 },
    { ...sample, id: "c", kind: "refund" as const, cents: 500 },
    { ...sample, id: "d", currency: "EUR", cents: 900 },
  ],
};
test("F05 decimal inputs and limits", () => {
  for (const raw of [
    "0",
    "-1",
    "0.001",
    "1e2",
    "NaN",
    "1.222",
    "1,000.00",
    "1000000000",
    "",
  ])
    assert.equal(cents(raw), 0);
  assert.equal(cents("1,25"), 125);
  assert.equal(cents("999999999.99"), 99999999999);
  for (let i = 1; i < 50000; i += 7)
    assert.equal(cents((i / 100).toFixed(2)), i);
});
test("F05 duplicate allows repeat on different day or kind", () => {
  const b = { ...sample, id: "b", merchant: " MARKET " };
  assert(duplicate(sample, b));
  assert(!duplicate(sample, sample));
  assert(!duplicate(sample, { ...b, kind: "refund" }));
  assert(!duplicate(sample, { ...b, date: "2024-05-01" }));
});
test("F07 F08 F09 April example and cross-period refund", () => {
  const v = structuredClone(fixture);
  assert.equal(sum(period(v, "2024-04")), 2000);
  assert.equal(sum(period({ ...v, currency: "EUR" }, "2024-04")), 900);
  v.entries[2].date = "2024-05-01";
  assert.equal(sum(period(v, "2024-04")), 2500);
  assert.equal(sum(period(v, "2024-05")), -500);
});
test("F07 month round trips for 200 years", () => {
  for (let year = 1900; year < 2100; year++)
    for (let m = 1; m <= 12; m++) {
      const k = year + "-" + String(m).padStart(2, "0");
      assert.equal(move(move(k, 1), -1), k);
    }
  assert.equal(move("2024-01", -1), "2023-12");
});
for (const [name, source, expected] of [
  [
    "cash and change",
    "SUBTOTAL 21.50\nTOTAL 25.33\nCASH 50.00\nCHANGE 24.67",
    2533,
  ],
  ["misleading tax", "TOTAL TAX 5.00\nSUB TOTAL 10.00", 0],
  ["highest label", "Grand Total EUR 1.234,55\nTotal 234.00", 123455],
  ["no evidence", "Bottle 23.00\nVISA 99.00", 0],
  ["tips", "Total 13.50\nAmount paid 15.50", 1550],
  ["thousands", "Total $1,299.00", 129900],
  ["blur", "TOTAL ???", 0],
  ["discount", "TOTAL DISCOUNT 9.00", 0],
] as const)
  test("F03 " + name, () => assert.equal(parse(source, "USD").cents, expected));
test("F04 date, merchant, category and currency suggestions", () => {
  assert.deepEqual(parse("Green Market\n02/29/24\nTOTAL €19,80", "USD"), {
    merchant: "Green Market",
    category: "Groceries",
    currency: "EUR",
    date: "2024-02-29",
    cents: 1980,
  });
  assert.equal(parse("2025-02-29", "USD").date, "");
  assert.equal(parse("TOTAL $15.00", "CAD").currency, "CAD");
});
test("F10 malicious backup and bad dates rejected", () => {
  validate(fixture);
  for (const patch of [
    { version: 2 },
    { entries: [sample, sample] },
    { currency: "JPY" },
    { budgets: { "2023-13/USD": 1 } },
    { budgets: { "2023-01/USD": -1 } },
  ])
    assert.throws(() => validate({ ...fixture, ...patch } as typeof fixture));
  for (const patch of [
    { merchant: "" },
    { date: "2023-02-29" },
    { cents: 1.5 },
    { cents: 0 },
    { image: "javascript:alert(1)" },
    { kind: "credit" },
    { notes: 1 },
    { text: "x".repeat(12001) },
  ])
    assert.throws(() =>
      validate({ ...empty(), entries: [{ ...sample, ...patch } as Entry] }),
    );
});
test("F10 escaped CSV and signed refund", () => {
  const output = csv({
    ...empty(),
    entries: [
      { ...sample, merchant: " =A1", notes: '"hi",ok', kind: "refund" },
    ],
  });
  assert(output.includes('"\' =A1"'));
  assert(output.includes('-18.25,"""hi"",ok"'));
});
test("F11 stale writes blocked and latest stored data retained", async () => {
  assert.deepEqual(await read(), empty());
  await save(fixture);
  const db = await openDB("folio", 1);
  await db.put(
    "ledger",
    { revision: 2, data: { ...empty(), currency: "GBP" } },
    1,
  );
  await assert.rejects(save(fixture), /changed elsewhere/);
  assert.equal((await read()).currency, "GBP");
});

for (const [label, source, expected] of [
  ["subtotal with punctuation", "SUB-TOTAL 23.40", 0],
  ["tax labelled in reverse", "TAX TOTAL 4.50", 0],
  [
    "misleading total after actual charge",
    "TOTAL 17.15\nTOTAL CHANGE 2.85\nTOTAL DISCOUNTS 1.50",
    1715,
  ],
  ["mixed payment line", "TOTAL 12.45  CASH 50.00  CHANGE 37.55", 1245],
  ["next-line amount", "Grand total\n£ 79.50", 7950],
  ["malformed punctuation", "TOTAL 1.2.3.45", 0],
  ["negative sign is not a purchase", "TOTAL -$19.95", 0],
  ["cash tendered below total", "TOTAL\nCASH 50.00", 0],
  ["tax included in total", "TOTAL incl. VAT 49.00", 4900],
  ["percent is not a price", "TOTAL SAVED 10.00%", 0],
  ["last amount in payment line", "AMOUNT PAID 26.00    TIP 4.00", 2600],
  ["Indian grouping", "TOTAL INR 1,23,456.78", 12345678],
] as const)
  test("F03 " + label, () =>
    assert.equal(parse(source, "USD").cents, expected),
  );
test("F04 currency prefixes override a conflicting report currency", () => {
  assert.equal(parse("TOTAL A$42.00", "USD").currency, "AUD");
  assert.equal(parse("TOTAL CA$42.00", "AUD").currency, "CAD");
  assert.equal(parse("TOTAL US$42.00", "CAD").currency, "USD");
});
test("F05 internal whitespace in OCR merchant does not hide duplicates", () => {
  assert(
    duplicate(
      { ...sample, merchant: "GREEN    MARKET" },
      { ...sample, id: "other", merchant: "Green Market" },
    ),
  );
});
test("F10 malformed JPEG padding and truncated data must not replace the vault", () => {
  for (const tail of ["AAAA", "AAAA====", "AA="])
    assert.throws(() =>
      validate({
        ...empty(),
        entries: [{ ...sample, image: "data:image/jpeg;base64,/9j/" + tail }],
      }),
    );
});
for (const [description, receipt, expected] of [
  ["split tender", "TOTAL 24.50\nAMOUNT PAID 20.00\nAMOUNT PAID 4.50", 2450],
  ["partial payment", "TOTAL 10.00\nAMOUNT PAID 2.00 GIFT CARD", 1000],
  ["ambiguous split without total", "AMOUNT PAID 8.20\nAMOUNT PAID 5.00", 0],
  ["voided charge", "TOTAL 9.00\nVOID TOTAL 20.00", 900],
  ["balance remaining", "TOTAL 10.00\nBALANCE DUE 2.00", 1000],
  ["negative suffix", "TOTAL 12.00-", 0],
  ["loyalty points", "TOTAL 9.00\nTOTAL 15.00 POINTS", 900],
  ["French grouping", "TOTAL 1\u202f234,56 EUR", 123456],
  [
    "invalid date before sale date",
    "Ref 99/99/99\nDate 2024-12-01\nTotal 12.00",
    1200,
  ],
] as const)
  test("F03 " + description, () =>
    assert.equal(parse(receipt, "USD").cents, expected),
  );
test("F04 favor transaction information over coupon and payment metadata", () => {
  const result = parse(
    "EXPIRES 12/31/26\nSALE DATE 03/04/2024\nFOOD MART\nTOTAL 9.00",
    "USD",
  );
  assert.equal(result.date, "2024-03-04");
  assert.equal(result.merchant, "FOOD MART");
  assert.equal(
    parse("Ref 99/99/99\nDate 2024-12-01", "USD").date,
    "2024-12-01",
  );
  assert.equal(parse("AMOUNT PAID 10.00", "USD").merchant, "");
});
test("F04 use currency on selected charge before currency in unrelated text", () => {
  assert.equal(
    parse("TOTAL €18.00\nUSD EQUIVALENT 19.00", "USD").currency,
    "EUR",
  );
  assert.equal(
    parse("USD Exchange possible\nTOTAL GBP 18.00", "USD").currency,
    "GBP",
  );
  assert.equal(parse("TOTAL Rs. 10.00", "USD").currency, "INR");
});
test("F11 aborted IndexedDB write retains previous vault and permits retry", async () => {
  const previous = await read();
  const original = IDBObjectStore.prototype.put;
  try {
    IDBObjectStore.prototype.put = function (...args) {
      const request = original.apply(this, args);
      this.transaction.abort();
      return request;
    };
    await assert.rejects(save({ ...previous, currency: "CAD" }));
  } finally {
    IDBObjectStore.prototype.put = original;
  }
  assert.deepEqual(await read(), previous);
  assert.deepEqual(await save(previous), previous);
});
