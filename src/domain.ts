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
export type Product = { name: string; cents: number; category: string };
export type Entry = {
  items?: Product[];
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
const normalizeMerchant = (value: string) =>
  value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export const duplicate = (a: Entry, b: Entry) =>
  a.id !== b.id &&
  a.kind === b.kind &&
  a.date === b.date &&
  a.currency === b.currency &&
  a.cents === b.cents &&
  normalizeMerchant(a.merchant) === normalizeMerchant(b.merchant);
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
function validImageEnvelope(uri: string) {
  const prefix = "data:image/jpeg;base64,";
  if (!uri.startsWith(prefix + "/9j/")) return false;
  const data = uri.slice(prefix.length);
  if (
    data.length < 12 ||
    data.length % 4 !== 0 ||
    !/^[a-zA-Z0-9+/]+={0,2}$/.test(data)
  )
    return false;
  return atob(data.slice(-8)).endsWith("\xff\xd9");
}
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
      Object.keys(e).length !==
        (Object.prototype.hasOwnProperty.call(e, "items") ? 11 : 10) ||
      (Object.prototype.hasOwnProperty.call(e, "items") &&
        (!Array.isArray(e.items) ||
          e.items.length > 200 ||
          e.items.some(
            (i) =>
              !i ||
              Object.keys(i).length !== 3 ||
              typeof i.name !== "string" ||
              !i.name.trim() ||
              i.name.length > 100 ||
              !validAmount(i.cents) ||
              !cats.includes(i.category),
          ))) ||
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
      (e.image && !validImageEnvelope(e.image))
    )
      fail();
    ids.add(e.id);
  }
  return v;
}
const chargeLabel =
  /\b(grand\s+total|final\s+total|amount\s+paid|total\s+(?:paid|due)|amount\s+due|balance\s+due|total)\b/i;
const dateMetadata =
  /\b(?:expiry|expires?|exp|expiration|valid until|due date|return by|redeem by)\b/i;
function receiptDate(lines: string[]) {
  let fallback = "";
  for (const line of lines) {
    if (dateMetadata.test(line)) continue;
    const d = line.match(/\b(\d{4}|\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
    if (!d) continue;
    const pad = (x: string) => x.padStart(2, "0");
    const date = (
      d[1].length === 4
        ? [d[1], pad(d[2]), pad(d[3])]
        : [d[3].length === 2 ? "20" + d[3] : d[3], pad(d[1]), pad(d[2])]
    ).join("-");
    if (!validDate(date)) continue;
    if (/\b(date|sale|transaction|purchased?)\b/i.test(line)) return date;
    if (!fallback) fallback = date;
  }
  return fallback;
}
function explicitCurrency(text: string) {
  const iso = text.match(/\b(?:USD|CAD|GBP|INR|AUD|EUR)\b/i)?.[0];
  if (iso) return iso.toUpperCase();
  if (/\b(?:AU|A)\$/i.test(text)) return "AUD";
  if (/\b(?:CA|C)\$/i.test(text)) return "CAD";
  if (/\bUS\$/i.test(text)) return "USD";
  if (text.includes("€")) return "EUR";
  if (text.includes("£")) return "GBP";
  if (/₹|\bRs\.?\s*\d/i.test(text)) return "INR";
  return "";
}

export function parse(text: string, currency: string) {
  const lines = text
    .split(/\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const merchant = (
    lines
      .slice(0, 8)
      .find(
        (x) =>
          /[a-z]{3}/i.test(x) &&
          !chargeLabel.test(x) &&
          !dateMetadata.test(x) &&
          !/(receipt|invoice|total|welcome|thank you|date|tel:|www\.|cashier|^\d|\b(tax|cash|change|tendered|equivalent|discount|savings?)\b.*\d)/i.test(
            x,
          ),
      ) || ""
  ).slice(0, 100);
  type Charge = { cents: number; source: string };
  let best = 0;
  let total: Charge | undefined;
  const payments: Charge[] = [];
  const price =
    /^(?:(?:USD|CAD|GBP|INR|AUD|EUR|US|CA|AU|C|A|Rs\.?)\s*)?[$€₹£]?\s*((?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d[\d.,]*)[.,]\d{2})(?![\d.,]|\s*(?:%|[-−]|points?\b|CR\b))/i;
  for (const [i, line] of lines.entries()) {
    const label = chargeLabel.exec(line);
    if (!label) continue;
    const before = line.slice(0, label.index);
    if (
      /\b(sub|tax|vat|gst|change|tender|savings?|discounts?|items?|cash|tip|refund|void(?:ed)?|points?|balance forward)\b/i.test(
        before,
      )
    )
      continue;
    const after = line
      .slice(label.index + label[0].length)
      .replace(/^\s*(?:incl(?:uding)?\.?\s*(?:tax|vat|gst)|to pay)\b/i, "")
      .replace(/^[\s:=*]+/, "");
    // Only inspect the adjacent amount. Tender, tip and change can follow on the same line.
    const source = after || lines[i + 1] || "";
    const token = price.exec(source)?.[1];
    if (!token) continue;
    const whole = token.slice(0, -3).replace(/\s/g, "");
    const decimal = token[token.length - 3];
    if (!/^\d+$/.test(whole)) {
      if (
        decimal === ","
          ? !/^\d{1,3}(?:\.\d{3})+$/.test(whole)
          : !/^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})$/.test(whole)
      )
        continue;
    }
    const n = cents(whole.replace(/[.,]/g, "") + "." + token.slice(-2));
    if (!n) continue;
    const charge = { cents: n, source };
    if (/amount\s+paid/i.test(label[0])) {
      payments.push(charge);
      continue;
    }
    const score = /grand|final|total\s+(due|paid)/i.test(label[0])
      ? 3
      : /total/i.test(label[0])
        ? 2
        : 1;
    if (score >= best) {
      total = charge;
      best = score;
    }
  }
  // Multiple tender rows are not a reliable charge. A single larger
  // payment may include a tip that the printed total omitted.
  const single = payments.length === 1 ? payments[0] : undefined;
  const selected =
    single && (!total || single.cents > total.cents) ? single : total;
  const value = selected?.cents ?? 0;
  const date = receiptDate(lines);
  const code =
    explicitCurrency(selected?.source ?? "") ||
    explicitCurrency(text) ||
    (text.includes("$") && !["USD", "CAD", "AUD"].includes(currency)
      ? "USD"
      : currency);
  const index = [
    /market|sainsbury|tesco|lidl|aldi|asda|waitrose|morrisons|grocery|grocer|foods|supermart/i,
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
    date,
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

const productRules: [string, RegExp][] = [
  [
    "Health",
    /\b(toothpaste|toothbrush|paracetamol|ibuprofen|vitamins?|shampoo|soap|deodorant|medicine|bandages?|tablets?|dental|sunscreen)\b/i,
  ],
  [
    "Shopping",
    /\b(bags?|laundry|detergent|cleaner|bleach|tissue|foil|kitchen roll|toilet|batteries|shirt|socks|clothing|cable|charger|washing up|wipes)\b/i,
  ],
  ["Transport", /\b(diesel|petrol|fuel|parking|taxi|bus fare|unleaded)\b/i],
  ["Bills", /\b(broadband|electricity|utility|phone bill)\b/i],
  ["Travel", /\b(hotel|flight|airfare|lodging)\b/i],
  [
    "Dining",
    /\b(latte|cappuccino|espresso|takeaway|burger meal|flat white)\b/i,
  ],
  [
    "Groceries",
    /\b(apples?|bananas?|oranges?|grapes?|berries|strawberries|pears?|lemons?|avocados?|fruit|vegetables?|carrots?|tomato(es)?|onions?|potato(es)?|spinach|lettuce|broccoli|peppers?|cucumber|salad|milk|bread|loaf|eggs?|butter|cheese|yogh?urt|cream|chicken|beef|pork|bacon|ham|meat|fish|salmon|tuna|rice|pasta|noodles|beans|lentils|cereal|oats|flour|oil|sugar|salt|spices?|chocolate|biscuits?|crisps|chips|nuts|juice|tea|coffee|water|cola|pizza|soup|cake|sauce|sandwich|baguette|croissant|mushrooms?)\b/i,
  ],
];
export function productCategory(name: string) {
  return productRules.find(([, pattern]) => pattern.test(name))?.[0] ?? "Other";
}
export function products(text: string, history: Entry[] = []): Product[] {
  const previous = new Map<string, string>();
  for (const e of history)
    for (const item of e.items ?? []) {
      const key = normalizeMerchant(item.name);
      if (!previous.has(key)) previous.set(key, item.category);
    }
  const found: Product[] = [];
  for (const raw of text.slice(0, 12000).split(/\r?\n/)) {
    const line = raw
      .trim()
      .replace(/^\d{6,14}\s+/, "")
      .replace(/\s*[.]{2,}\s*/g, " ");
    if (/^(?:grand total|total|amount (?:paid|due))\b/i.test(line)) break;
    if (
      /^(?:sub\s*total|grand total|total|amount|balance|payment|tax|vat|cash|change|tender|card|debit|credit|visa|mastercard|amex|contactless|discount|savings?|coupon|clubcard|nectar|refund|tip|service charge|rounding|points|you saved|paid|net total)\b/i.test(
        line,
      )
    )
      continue;
    const match = line.match(
      /^(.{1,100}?)(?:\s+|(?=[£$€₹]))(?:(?:GBP|EUR|USD|CAD|AUD|INR|[£€$₹])\s*)?(\d{1,9}[.,]\d{2})(?:\s*[A-Z*])?$/i,
    );
    if (!match) continue;
    const name = match[1].trim(),
      price = cents(match[2]);
    if (
      !price ||
      !/[a-z]{2}/i.test(name) ||
      /[-@]$|\b(?:discount|savings?|coupon|subtotal|total|loyalty)\b/i.test(
        name,
      )
    )
      continue;
    found.push({
      name,
      cents: price,
      category: previous.get(normalizeMerchant(name)) ?? productCategory(name),
    });
    if (found.length === 200) break;
  }
  return found;
}
export function allocation(e: Entry): Record<string, number> {
  const subtotal = e.items?.reduce((n, i) => n + i.cents, 0) ?? 0;
  if (!subtotal) return { [e.category]: amount(e) };
  const result: Record<string, number> = {};
  const sign = e.kind === "refund" ? -1 : 1;
  // Round cumulative shares, so even a one-cent discount reconciles exactly.
  let running = 0,
    allocated = 0;
  for (const item of e.items!) {
    running += item.cents;
    const next =
      subtotal <= e.cents
        ? running
        : Number(
            (BigInt(running) * BigInt(e.cents) +
              BigInt(Math.floor(subtotal / 2))) /
              BigInt(subtotal),
          );
    if (next > allocated)
      result[item.category] =
        (result[item.category] ?? 0) + sign * (next - allocated);
    allocated = next;
  }
  if (e.cents > subtotal)
    result[e.category] =
      (result[e.category] ?? 0) + sign * (e.cents - subtotal);
  return result;
}
// Estimate a typical full month from up to three completed calendar months.
export function forecast(v: Vault, current: string) {
  const start = move(current, -3);
  const totals: Record<string, number> = {};
  let first = current;
  let hasHistory = false;
  for (const e of v.entries) {
    const month = e.date.slice(0, 7);
    if (e.currency !== v.currency || month >= current) continue;
    if (month < first) first = month;
    if (month < start) continue;
    hasHistory = true;
    for (const [category, n] of Object.entries(allocation(e)))
      totals[category] = (totals[category] ?? 0) + n;
  }
  const months = [1, 2, 3].filter((n) => move(current, -n) >= first).length;
  if (!hasHistory) {
    for (const e of period(v, current))
      for (const [category, n] of Object.entries(allocation(e)))
        totals[category] = (totals[category] ?? 0) + n;
  }
  const rows = Object.entries(totals)
    .map(([category, n]) => ({
      category,
      cents: Math.round(n / (hasHistory ? months : 1)),
    }))
    .filter((r) => r.cents > 0)
    .sort((a, b) => b.cents - a.cents);
  return { months: hasHistory ? months : 0, rows };
}
