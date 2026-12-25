export const currencies = ["USD", "GBP", "EUR", "INR", "CAD", "AUD"];
export const cats = [
  "Groceries",
  "Dining",
  "Transport",
  "Shopping",
  "Bills",
  "Health",
  "Travel",
  "Other",
];
export type Entry = {
  id: string;
  merchant: string;
  cents: number;
  date: string;
  currency: string;
  kind: "purchase" | "refund";
  category: string;
  notes: string;
  image: string;
  text: string;
};
export type Vault = {
  version: 1;
  currency: string;
  entries: Entry[];
  budgets: Record<string, number>;
};
export const empty = (): Vault => ({
  version: 1,
  currency: "USD",
  entries: [],
  budgets: {},
});
export const today = () => {
  const d = new Date();
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export function move(month: string, n: number) {
  const d = new Date(month + "-01T12:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}
export const amount = (e: Entry) => (e.kind === "refund" ? -e.cents : e.cents);
export const sum = (rows: Entry[]) =>
  rows.reduce((total, e) => total + amount(e), 0);
export const period = (v: Vault, m: string) =>
  v.entries
    .filter((e) => e.currency === v.currency && e.date.startsWith(m))
    .sort((a, b) => b.date.localeCompare(a.date));
export const duplicate = (a: Entry, b: Entry) =>
  a.id !== b.id &&
  a.kind === b.kind &&
  a.date === b.date &&
  a.currency === b.currency &&
  a.cents === b.cents &&
  a.merchant.trim().toLowerCase() === b.merchant.trim().toLowerCase();
const validAmount = (x: number) =>
  Number.isSafeInteger(x) && x > 0 && x <= 99999999999;
export function cents(raw: string) {
  const s = raw.trim().replace(",", ".");
  const n = Math.round(Number(s) * 100);
  return /^\d{1,9}(\.\d{1,2})?$/.test(s) && validAmount(n) ? n : 0;
}
const validDate = (s: string) =>
  /^(19|20)\d\d-\d\d-\d\d$/.test(s) &&
  !isNaN(Date.parse(s)) &&
  new Date(s).toISOString().startsWith(s);
export function validate(v: Vault): Vault {
  const fail = () => {
    throw Error(
      "Invalid or unsupported Folio data. Check dates, amounts and file format.",
    );
  };
  if (
    !v ||
    v.version !== 1 ||
    !currencies.includes(v.currency) ||
    !Array.isArray(v.entries) ||
    !v.budgets ||
    Object.getPrototypeOf(v.budgets) !== Object.prototype ||
    Object.keys(v).length !== 4
  )
    fail();
  for (const [k, n] of Object.entries(v.budgets))
    if (
      !validAmount(n) ||
      k.length !== 11 ||
      k[7] !== "/" ||
      !validDate(k.slice(0, 7) + "-01") ||
      !currencies.includes(k.slice(8))
    )
      fail();
  const ids = new Set();
  for (const e of v.entries) {
    if (
      !e ||
      Object.keys(e).length !== 10 ||
      !validAmount(e.cents) ||
      ![
        e.id,
        e.date,
        e.merchant,
        e.currency,
        e.kind,
        e.category,
        e.notes,
        e.image,
        e.text,
      ].every((x) => typeof x === "string") ||
      !validDate(e.date) ||
      !e.merchant.trim() ||
      e.merchant.length > 100 ||
      e.notes.length > 500 ||
      e.text.length > 12000 ||
      !cats.includes(e.category) ||
      !currencies.includes(e.currency) ||
      !["purchase", "refund"].includes(e.kind) ||
      !e.id ||
      e.id.length > 80 ||
      ids.has(e.id) ||
      e.image.length > 8000000 ||
      (e.image &&
        !/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(e.image))
    )
      fail();
    ids.add(e.id);
  }
  return v;
}
export function parse(text: string, currency: string) {
  const lines = text
    .split(/\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const merchant = (
    lines.find(
      (x) =>
        /[a-z]{3}/i.test(x) &&
        !/(receipt|invoice|total|welcome|thank you|date|tel:|www\.|cashier|^\d)/i.test(
          x,
        ),
    ) || ""
  ).slice(0, 100);
  let best = 0,
    value = 0;
  for (const line of lines) {
    if (
      /sub[ -]?total|change|tender|total (tax|savings|items|discount)/i.test(
        line,
      )
    )
      continue;
    const score =
      /grand total|amount paid|total due|total paid|final total/i.test(line)
        ? 3
        : /\btotal\b|amount due|balance due/i.test(line)
          ? 2
          : 0;
    const token = line.match(/\d[\d.,]*[.,]\d{2}\b/g)?.pop();
    if (score && token && score >= best) {
      const n = cents(
        token.slice(0, -3).replace(/[.,]/g, "") + "." + token.slice(-2),
      );
      if (n) {
        best = score;
        value = n;
      }
    }
  }
  const d = text.match(/\b(\d{4}|\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
  const pad = (x: string) => x.padStart(2, "0");
  const date = d
    ? (d[1].length === 4
        ? [d[1], pad(d[2]), pad(d[3])]
        : [d[3].length === 2 ? "20" + d[3] : d[3], pad(d[1]), pad(d[2])]
      ).join("-")
    : "";
  const code =
    currencies.find((c) => new RegExp("\\b" + c + "\\b", "i").test(text)) ||
    (text.includes("€")
      ? "EUR"
      : text.includes("£")
        ? "GBP"
        : text.includes("₹")
          ? "INR"
          : text.includes("$") && !["USD", "CAD", "AUD"].includes(currency)
            ? "USD"
            : currency);
  const index = [
    /market|grocery|grocer|foods|supermart/i,
    /restaurant|cafe|coffee|pizza|bistro|kitchen/i,
    /uber|fuel|gas |taxi|metro/i,
    /store|shop|clothing/i,
    /electric|internet|utility/i,
    /pharmacy|medical|clinic/i,
    /hotel|airlines/i,
  ].findIndex((r) => r.test(merchant));
  return {
    merchant,
    cents: value,
    date: validDate(date) ? date : "",
    category: cats[index] || "Other",
    currency: code,
  };
}
export function csv(v: Vault) {
  const cell = (s: string) =>
    '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"';
  return [
    "Date,Merchant,Category,Type,Currency,Amount,Notes",
    ...v.entries.map((e) =>
      [
        e.date,
        cell(e.merchant),
        e.category,
        e.kind,
        e.currency,
        (amount(e) / 100).toFixed(2),
        cell(e.notes),
      ].join(","),
    ),
  ].join("\r\n");
}
