import {
  allocation,
  cats,
  forecast,
  move,
  sum,
  type Entry,
  type Vault,
} from "./domain";

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const positive = (x: number) => Math.max(0, Math.round(x));
const baseline = (xs: number[]) => positive(mean(xs.slice(-3)));
const dayMs = 86400000;
const ordinal = (s: string) => Date.parse(s) / dayMs;
const civil = (n: number) => new Date(n * dayMs).toISOString().slice(0, 10);
const norm = (s: string) =>
  s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
const median = (values: number[]) => {
  const a = values.slice().sort((x, y) => x - y);
  return Math.round(
    (a[Math.floor(a.length / 2)] + a[Math.floor((a.length - 1) / 2)]) / 2,
  );
};

// Fit y = intercept + slope * month with a small ridge penalty on slope.
// Month n is still open, so our target index is n+1.
function ridge(xs: number[]) {
  const centre = (xs.length - 1) / 2;
  const average = mean(xs);
  let covariance = 0,
    variance = 0;
  xs.forEach((y, i) => {
    covariance += (i - centre) * (y - average);
    variance += (i - centre) ** 2;
  });
  const slope = covariance / (variance + 1);
  return positive(
    Math.min(Math.max(...xs) * 1.5, average + slope * (xs.length + 1 - centre)),
  );
}
function fit(xs: number[]) {
  const base = baseline(xs);
  if (xs.length < 6 || xs.filter((x) => x > 0).length < 4 || !base)
    return { cents: base, weight: 0 };
  let simpleError = 0,
    modelError = 0;
  for (let i = 3; i + 1 < xs.length; i++) {
    const train = xs.slice(0, i),
      target = Math.max(0, xs[i + 1]);
    simpleError += Math.abs(target - baseline(train));
    modelError += Math.abs(target - ridge(train));
  }
  // Trust a trend only if it improved historical two-step absolute error.
  const gain = simpleError ? 1 - modelError / simpleError : 0;
  const weight = gain > 0.1 ? Math.min(0.85, gain, (xs.length - 3) / 5) : 0;
  return { cents: positive(base * (1 - weight) + ridge(xs) * weight), weight };
}
function range(point: number, errors: number[]) {
  if (errors.length < 3) return null;
  const sorted = errors.map(Math.abs).sort((a, b) => a - b);
  const width = Math.max(
    Math.ceil(point * 0.05),
    sorted[Math.ceil(sorted.length * 0.8) - 1],
  );
  return { low: Math.max(0, point - width), high: point + width };
}
function trend(values: number[]) {
  if (values.length < 3) return "Early";
  const [a, b, c] = values.slice(-3);
  if (c > a * 1.1 && c >= b && b >= a) return "Rising";
  if (c < a * 0.9 && c <= b && b <= a) return "Falling";
  return Math.max(a, b, c) - Math.min(a, b, c) <= mean([a, b, c]) * 0.1
    ? "Steady"
    : "Variable";
}

function habits(entries: Entry[], asOf: string) {
  const now = ordinal(asOf);
  const vendors = new Map<
    string,
    { name: string; visits: number; spent: number }
  >();
  const series = new Map<
    string,
    {
      name: string;
      category: string;
      merchant: boolean;
      days: Map<number, number>;
    }
  >();
  for (const e of entries) {
    if (e.kind === "refund") continue;
    const date = ordinal(e.date);
    if (now - date < 90) {
      const key = norm(e.merchant);
      const v = vendors.get(key) ?? { name: e.merchant, visits: 0, spent: 0 };
      v.visits++;
      v.spent += e.cents;
      vendors.set(key, v);
    }
    // Count the merchant only on receipts without item lines. Never add these
    // suggestions to the monthly forecast: their history is already included.
    for (const item of e.items?.length
      ? e.items
      : [{ name: e.merchant, cents: e.cents, category: e.category }]) {
      const key =
        (e.items?.length ? "item:" : "store:") +
        item.category +
        ":" +
        norm(item.name);
      const seq = series.get(key) ?? {
        name: item.name,
        category: item.category,
        merchant: !e.items?.length,
        days: new Map<number, number>(),
      };
      seq.days.set(date, (seq.days.get(date) ?? 0) + item.cents);
      series.set(key, seq);
    }
  }
  const repeats = [];
  for (const { name, days, category, merchant } of series.values()) {
    if (days.size < 3) continue;
    const dates = Array.from(days.keys())
      .sort((a, b) => a - b)
      .slice(-6);
    const gaps = dates.slice(1).map((d, i) => d - dates[i]);
    const interval = median(gaps);
    if (
      interval > 93 ||
      gaps.some((g) => Math.abs(g - interval) > Math.max(1, interval * 0.25))
    )
      continue;
    const last = dates[dates.length - 1];
    // Preserve a regular day of month even when the month length changes.
    const monthly =
      interval >= 28 &&
      interval <= 31 &&
      dates.every((d) => civil(d).slice(-2) === civil(last).slice(-2));
    const next = move(civil(last).slice(0, 7), 1);
    const due = monthly
      ? Math.min(
          ordinal(next + "-01") + Number(civil(last).slice(-2)) - 1,
          ordinal(move(next, 1) + "-01") - 1,
        )
      : last + interval;
    if (due < now) continue;
    repeats.push({
      name,
      merchant,
      category,
      monthly,
      interval,
      due: civil(due),
      cost: median(dates.map((d) => days.get(d)!)),
    });
  }
  return {
    repeats: repeats
      .sort(
        (a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name),
      )
      .slice(0, 5),
    habit: Array.from(vendors.values())
      .filter((v) => v.visits >= 3)
      .sort(
        (a, b) =>
          b.visits - a.visits ||
          b.spent - a.spent ||
          a.name.localeCompare(b.name),
      )[0],
  };
}

function budgetPace(entries: Entry[], asOf: string, limit: number) {
  if (!limit) return null;
  const month = asOf.slice(0, 7),
    day = Number(asOf.slice(-2));
  const length = ordinal(move(month, 1) + "-01") - ordinal(month + "-01");
  const current = entries.filter((e) => e.date.startsWith(month));
  const spent = sum(current);
  const past = [-1, -2, -3]
    .map((i) => move(month, i))
    .map((key) => entries.filter((e) => e.date.startsWith(key)))
    .filter((m) => m.length);
  if (!current.length && !past.length)
    return { spent, limit, projected: null, crossing: null };
  const pace = Math.max(0, spent / day);
  const history = past.length
    ? Math.max(0, mean(past.map(sum)) / length)
    : pace;
  const trust = current.length ? Math.min(1, day / 14) : 0;
  const daily = trust * pace + (1 - trust) * history;
  let projected = spent,
    crossing = spent > limit ? asOf : null;
  for (let i = 1; i <= length - day; i++) {
    projected = spent + Math.round(i * daily);
    if (!crossing && projected > limit) crossing = civil(ordinal(asOf) + i);
  }
  return { spent, limit, projected, crossing };
}

export function insights(v: Vault, asOf: string) {
  const month = asOf.slice(0, 7),
    start = move(month, -12);
  const all = v.entries.filter(
    (e) => e.currency === v.currency && e.date <= asOf,
  );
  const entries = all.filter((e) => e.date.slice(0, 7) >= start);
  const simple = forecast({ ...v, entries: all }, month);
  const totals = new Map<string, Record<string, number>>();
  for (const e of entries) {
    const key = e.date.slice(0, 7),
      bucket = totals.get(key) ?? {};
    for (const [category, n] of Object.entries(allocation(e)))
      bucket[category] = (bucket[category] ?? 0) + n;
    totals.set(key, bucket);
  }
  const history: Record<string, number>[] = [];
  for (let i = 1; i <= 12; i++) {
    const m = totals.get(move(month, -i));
    if (!m) break;
    history.unshift(m);
  }
  const n = history.length;
  const series = cats.map((category) => history.map((m) => m[category] ?? 0));
  // Replay the entire hybrid on past prefixes. Each target is unseen at fit time.
  const residuals = series.map((values) => {
    const errors = [];
    for (let i = 2; i + 1 < n; i++)
      errors.push(Math.max(0, values[i + 1]) - fit(values.slice(0, i)).cents);
    return errors;
  });
  const rows = simple.rows
    .map((r) => {
      const index = cats.indexOf(r.category),
        values = series[index];
      const model = n >= 6 ? fit(values) : { cents: r.cents, weight: 0 };
      return {
        ...r,
        ...model,
        trend: trend(values.map((x) => Math.max(0, x))),
        band: range(model.cents, residuals[index]),
      };
    })
    .sort((a, b) => b.cents - a.cents);
  const total = rows.reduce((n, r) => n + r.cents, 0);
  const errors = residuals[0].map((_, i) =>
    residuals.reduce((s, r) => s + r[i], 0),
  );
  const review = rows
    .filter((r) => ["Dining", "Shopping"].includes(r.category) && n >= 3)
    .map((r) => {
      const typical = median(
        history.slice(-3).map((m) => Math.max(0, m[r.category] ?? 0)),
      );
      const actual = totals.get(month)?.[r.category] ?? 0;
      return { category: r.category, typical, actual, extra: actual - typical };
    })
    .filter((r) => r.typical > 0 && r.extra >= r.typical * 0.25)
    .sort((a, b) => b.extra - a.extra)[0];
  return {
    rows,
    total,
    months: simple.months,
    history: n,
    band: range(total, errors),
    review,
    budget: budgetPace(entries, asOf, v.budgets[month + "/" + v.currency]),
    ...habits(entries, asOf),
  };
}
