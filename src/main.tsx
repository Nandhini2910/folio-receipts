import { insights } from "./learning";
import { requireAccess } from "./device";
import {
  useMemo,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { FocusTrap } from "focus-trap-react";
import { App as Device } from "@capacitor/app";
import {
  ShoppingBasket,
  Utensils,
  Car,
  ShoppingBag,
  Lightbulb,
  HeartPulse,
  Plane,
  Shapes,
  House,
  ReceiptText,
  ScanLine,
  ChartNoAxesColumn,
  Wallet,
  Settings,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  X,
  Camera,
  Images,
  PenLine,
  ShieldCheck,
  Download,
  Upload,
  Trash2,
  Search,
  Plus,
  CalendarDays,
  Check,
  FileText,
  ArrowUpRight,
  ArrowDownLeft,
} from "lucide-react";
import {
  products,
  allocation,
  productCategory,
  type Product,
  cats,
  currencies,
  parse,
  validate,
  duplicate,
  amount,
  cents,
  csv,
  empty,
  move,
  period,
  sum,
  today,
  type Vault,
  type Entry,
} from "./domain";
import { CloudLogin, PrivacyNotice } from "./CloudLogin";
import type { CloudLedger } from "./cloud";
import {
  photo,
  photoBlob,
  purgeExports,
  checkBackupPhoto,
  native,
  resize,
  scan,
  download,
} from "./device";
import "@fontsource-variable/manrope";
import "./style.css";

const icons = [
  ShoppingBasket,
  Utensils,
  Car,
  ShoppingBag,
  Lightbulb,
  HeartPulse,
  Plane,
  Shapes,
];
const colors = [
  "#52dbad",
  "#ff9666",
  "#64adff",
  "#ae8afb",
  "#ffd560",
  "#ff85ac",
  "#49d5e4",
  "#acb4cd",
];
const pages = ["Home", "Receipts", "Scan", "Insights", "Budget"];
const nav = [House, ReceiptText, ScanLine, ChartNoAxesColumn, Wallet];
const label = (m: string) =>
  new Date(m + "-01T12:00").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
function Tile({ name }: { name: string }) {
  const i = cats.indexOf(name),
    Icon = icons[i];
  return (
    <span className="tile" style={{ background: colors[i] + "45" }}>
      <Icon size={21} />
    </span>
  );
}
function Select({
  value,
  options,
  onChange,
  title,
}: {
  value: string;
  options: string[];
  onChange: (s: string) => void;
  title: string;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  if (
    typeof HTMLDialogElement === "undefined" ||
    !HTMLDialogElement.prototype.showModal
  ) {
    return (
      <select
        aria-label={title}
        className="picker"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={title + " · " + value}
        value={value}
        className="picker"
        onClick={() => {
          sheet.current!.showModal();
          sheet
            .current!.querySelector<HTMLButtonElement>("[aria-pressed=true]")
            ?.focus();
        }}
      >
        {cats.includes(value) && <Tile name={value} />}
        <span>{value}</span>
        <ChevronDown size={18} />
      </button>
      <dialog
        className="options"
        ref={sheet}
        aria-label={title}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const choices = Array.from(
              event.currentTarget.querySelectorAll<HTMLButtonElement>(
                "[aria-pressed]",
              ),
            );
            const i = choices.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            choices[
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? choices.length - 1
                  : (i +
                      (event.key === "ArrowDown" ? 1 : -1) +
                      choices.length) %
                    choices.length
            ].focus();
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) sheet.current?.close();
        }}
      >
        <div className="between sticky">
          <h2>{title}</h2>
          <button
            type="button"
            aria-label="Dismiss choices"
            className="square"
            onClick={() => sheet.current?.close()}
          >
            <X />
          </button>
        </div>
        {options.map((o) => (
          <button
            type="button"
            key={o}
            aria-label={o}
            aria-pressed={o === value}
            onClick={() => {
              sheet.current?.close();
              onChange(o);
            }}
          >
            {cats.includes(o) ? (
              <Tile name={o} />
            ) : currencies.includes(o) ? (
              <span className="symbol" aria-hidden="true">
                {
                  {
                    GBP: "£",
                    USD: "$",
                    INR: "₹",
                    AUD: "A$",
                    CAD: "C$",
                    EUR: "€",
                  }[o]
                }
              </span>
            ) : (
              <Shapes />
            )}
            {o}
            {value === o && <Check size={20} />}
          </button>
        ))}
      </dialog>
    </>
  );
}

function Basket({
  entry,
  total,
  update,
}: {
  entry: Entry;
  total: number;
  update: (items: Product[]) => void;
}) {
  const items = entry.items ?? [];
  const [editing, setEditing] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [choice, setChoice] = useState("");
  const editor = useRef<HTMLInputElement>(null);
  const format = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: entry.currency,
    }).format(n / 100);
  const subtotal = items.reduce((n, i) => n + i.cents, 0);
  function open(index: number) {
    const item = items[index];
    setName(item?.name ?? "");
    setPrice(item ? (item.cents / 100).toFixed(2) : "");
    setChoice(item?.category ?? "");
    setEditing(index);
    requestAnimationFrame(() => editor.current?.focus());
  }
  function apply() {
    if (editing === null) return;
    if (!name.trim() || !cents(price))
      return alert(
        "Enter a product and a positive price with up to two decimals.",
      );
    const next = items.slice();
    next[editing] = {
      name: name.trim(),
      cents: cents(price),
      category: choice || productCategory(name),
    };
    update(next);
    setEditing(null);
  }
  return (
    <div className="basket">
      <div className="between">
        <h2>Products{items.length ? " · " + items.length : ""}</h2>
        {editing === null && items.length < 200 && (
          <button
            className="link"
            type="button"
            onClick={() => open(items.length)}
          >
            <Plus size={18} />
            Add product
          </button>
        )}
      </div>
      {editing !== null && (
        <div
          className="editor"
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
              e.preventDefault();
              apply();
            }
          }}
        >
          <label>
            Product name
            <input
              ref={editor}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
            />
          </label>
          <label>
            Line price
            <input
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <Select
            title="Product category"
            options={cats}
            value={choice || productCategory(name)}
            onChange={setChoice}
          />
          <div className="between">
            <button
              type="button"
              className="link"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>
            <button className="link" type="button" onClick={apply}>
              <Check size={18} />
              Apply product
            </button>
          </div>
        </div>
      )}
      {!items.length && (
        <p>
          {entry.text
            ? "No product prices recognised. Add lines manually or save the receipt total."
            : "Optional · Add individual prices to split spending."}
        </p>
      )}
      {cats.map((cat) => {
        const group = items
          .map((item, i) => ({ item, i }))
          .filter((r) => r.item.category === cat);
        if (!group.length) return null;
        return (
          <div key={cat} className="productGroup">
            <div className="groupTitle">
              <Tile name={cat} />
              <b>{cat}</b>
              <strong>
                {format(group.reduce((n, r) => n + r.item.cents, 0))}
              </strong>
            </div>
            {group.map(({ item, i }) => (
              <div key={i} className="line">
                <button
                  type="button"
                  disabled={editing !== null}
                  onClick={() => open(i)}
                >
                  <span>{item.name}</span>
                  <b>{format(item.cents)}</b>
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  disabled={editing !== null}
                  aria-label={"Remove " + item.name}
                  onClick={() => update(items.filter((_, k) => k !== i))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        );
      })}
      {!!items.length && (
        <p role="status">
          {total === subtotal
            ? "Prices match · Spending split by product."
            : "Products " +
              format(subtotal) +
              " · " +
              format(Math.abs(total - subtotal)) +
              (total > subtotal ? " below" : " above") +
              " receipt total. " +
              (total > subtotal
                ? "Remainder assigned to " + entry.category + "."
                : "Prices scaled proportionally in reports.")}
        </p>
      )}
    </div>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <FocusTrap
      focusTrapOptions={{
        escapeDeactivates: false,
        returnFocusOnDeactivate: false,
      }}
    >
      <div
        className="backdrop"
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
        }}
      >
        <section role="dialog" aria-modal="true" aria-label={title}>
          <div className="between sticky">
            <h2>{title}</h2>
            <button aria-label="Close" className="square" onClick={close}>
              <X />
            </button>
          </div>
          {children}
        </section>
      </div>
    </FocusTrap>
  );
}
const newId = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
function ForecastPanel({
  v,
  money,
}: {
  v: Vault;
  money: (n: number) => string;
}) {
  const asOf = today(),
    month = asOf.slice(0, 7);
  const plan = useMemo(() => insights(v, asOf), [v, asOf]);
  const { rows, band, total, budget, habit, repeats, review } = plan;
  const [chosen, setChosen] = useState("");
  const [percent, setPercent] = useState(10);
  const target =
    rows.find((r) => r.category === chosen) ??
    rows.find((r) => r.category === review?.category) ??
    rows.find((r) => ["Dining", "Shopping"].includes(r.category)) ??
    rows[0];
  const optional = repeats.find(
    (r) =>
      r.category === target?.category &&
      ["Dining", "Shopping"].includes(r.category) &&
      r.cost <= target.cents,
  );
  const saving = target ? Math.round((target.cents * percent) / 100) : 0;
  const dateLabel = (s: string) =>
    new Date(s + "T12:00").toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
    });
  const learned = rows.filter((r) => r.weight > 0).length;
  return (
    <>
      <article className="forecast">
        <div className="forecastHeading">
          <small>FORECAST · {label(move(month, 1))}</small>
          <ShieldCheck size={19} aria-label="On device" />
        </div>
        <h2>Expected spending</h2>
        {rows.length ? (
          <>
            <h3>{money(total)}</h3>
            {band && (
              <div className="band">
                Estimated range{" "}
                <b>
                  {money(band.low)} – {money(band.high)}
                </b>
              </div>
            )}
            <p>
              {learned
                ? `Hybrid model · ${plan.history} completed months. Learned trends improved past estimates in ${learned} ${learned === 1 ? "category" : "categories"}.`
                : plan.months
                  ? `Average of the last ${plan.months} completed ${plan.months === 1 ? "month" : "months"} in ${v.currency}.`
                  : "Early estimate based on this month so far."}
            </p>
            {rows.map((r) => (
              <div className="projection" key={r.category}>
                <div className="row">
                  <Tile name={r.category} />
                  <div>
                    <b>{r.category}</b>
                    <span className="signal">
                      {r.trend === "Early" ? "Limited history" : r.trend}
                      {r.weight > 0 ? " · Hybrid" : ""}
                    </span>
                  </div>
                  <strong>{money(r.cents)}</strong>
                </div>
                {r.band && (
                  <div className="limits">
                    {money(r.band.low)} – {money(r.band.high)}
                  </div>
                )}
              </div>
            ))}
            <details className="method">
              <summary>How Folio estimates</summary>
              <p>
                Folio learns on this device from saved {v.currency} receipts.
                Refunds reduce spending. Missing months count as zero in the
                three-month average. Categories with net credits are excluded.
              </p>
              <p>
                After six consecutive months with receipts, Folio fits a trend
                for each category. It blends that trend with the average only if
                it lowered errors by over 10% in tests on earlier months. Gaps
                restart the learning period.
              </p>
              <p>
                {band
                  ? "Ranges use the 80th percentile of absolute errors from " +
                    (plan.history - 3) +
                    " past forecasts, with a minimum margin of 5%. Actual spending can fall outside the range."
                  : "Ranges appear after six consecutive completed months. More receipts help distinguish trends from occasional purchases."}
              </p>
            </details>
          </>
        ) : (
          <p>
            Save purchases in {v.currency} to start forecasting. Estimates
            update when you add or correct a receipt.
          </p>
        )}
      </article>
      {budget && (
        <article className="pace">
          <small>{label(month)} · Budget pace</small>
          <h2>
            {budget.crossing === asOf
              ? "Already over budget"
              : budget.crossing
                ? "May exceed budget on " + dateLabel(budget.crossing)
                : budget.projected === null
                  ? "Waiting for purchases"
                  : "Within budget at this pace"}
          </h2>
          <p>
            {money(budget.spent)} spent against {money(budget.limit)}.
            {budget.projected !== null && (
              <>
                {" "}
                Projected month-end spending <b>
                  {money(budget.projected)}
                </b>.{" "}
                {budget.projected > budget.limit
                  ? money(budget.projected - budget.limit) + " over the limit."
                  : money(budget.limit - budget.projected) + " left."}
              </>
            )}
          </p>
          {budget.projected !== null && (
            <small>
              Based on daily spending so far, with more weight on recent full
              months early in the month.
            </small>
          )}
        </article>
      )}
      {(habit || repeats.length > 0) && (
        <article className="patterns">
          <h2>Shopping patterns</h2>
          {habit && (
            <p>
              In the last 90 days you recorded{" "}
              <b>
                {habit.visits} purchases at {habit.name}
              </b>
              , averaging {money(Math.round(habit.spent / habit.visits))} each.
            </p>
          )}
          {repeats.length > 0 && (
            <>
              <small>Likely repeat purchases</small>
              {repeats.map((r, i) => (
                <div className="repeat" key={i}>
                  <div>
                    <b>{r.name}</b>
                    <span className="signal">
                      {r.monthly
                        ? "Monthly"
                        : r.interval === 1
                          ? "About every day"
                          : "About every " + r.interval + " days"}
                    </span>
                  </div>
                  <div>
                    <b>{dateLabel(r.due)}</b>
                    <span className="signal">~ {money(r.cost)}</span>
                  </div>
                </div>
              ))}
              <small>
                Based on typical gaps and recorded prices. These estimates add
                no extra charges to the forecast.
              </small>
            </>
          )}
        </article>
      )}
      {target && (
        <article className="saving">
          <h2>Explore savings</h2>
          {review && (
            <p className="notice">
              Worth reviewing · {review.category} is already{" "}
              {money(review.extra)} above your usual {money(review.typical)} for
              a full month. Check for optional purchases or duplicate receipts.
            </p>
          )}
          <p>
            Try reducing a category next month. This leaves your budget and
            receipts unchanged.
          </p>
          <Select
            title="Savings category"
            value={target.category}
            options={rows.map((r) => r.category)}
            onChange={setChosen}
          />
          {optional && (
            <p>
              One fewer purchase {optional.merchant ? "at" : "of"}{" "}
              <b>{optional.name}</b> could save about {money(optional.cost)},
              based on your recent prices.
            </p>
          )}
          <div className="reductions">
            {[5, 10, 15, 20].map((p) => (
              <button
                type="button"
                key={p}
                aria-pressed={percent === p}
                onClick={() => setPercent(p)}
              >
                {p}%
              </button>
            ))}
          </div>
          <div className="outcome" aria-live="polite">
            <strong>Save {money(saving)}</strong>
            <p>
              Aim for {money(target.cents - saving)} in {target.category}. Your
              estimated total would be {money(total - saving)}.
            </p>
          </div>
        </article>
      )}
    </>
  );
}

function Folio({ initial, cloud }: { initial: Vault; cloud?: CloudLedger }) {
  const [v, setV] = useState(initial),
    [tab, setTab] = useState(0),
    [month, setMonth] = useState(today().slice(0, 7)),
    [modal, setModalState] = useState(""),
    [busy, setBusy] = useState(false),
    [info, setInfo] = useState(""),
    [progress, setProgress] = useState(0);
  const opener = useRef<HTMLElement | null>(null);
  function setModal(next: string) {
    if (next && !modal)
      opener.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    setModalState(next);
  }
  useLayoutEffect(() => {
    if (modal || busy || !opener.current) return;
    const target = opener.current;
    opener.current = null;
    if (target !== document.body && target.isConnected)
      target.focus({ preventScroll: true });
    if (document.activeElement === document.body)
      document
        .querySelector<HTMLElement>('nav button[aria-current="page"]')
        ?.focus({ preventScroll: true });
  }, [modal, busy]);
  const [scanNotice, setScanNotice] = useState("");
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("All categories"),
    [limit, setLimit] = useState(""),
    [draft, setDraft] = useState<Entry | null>(null),
    [price, setPrice] = useState(""),
    [zoom, setZoom] = useState(false);
  const cam = useRef<HTMLInputElement>(null),
    gallery = useRef<HTMLInputElement>(null),
    restore = useRef<HTMLInputElement>(null),
    job = useRef<AbortController | null>(null),
    lock = useRef(false),
    dirty = useRef(false);
  const money = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: v.currency,
    }).format(n / 100);
  const key = month + "/" + v.currency,
    budget = v.budgets[key] || 0,
    rows = period(v, month),
    net = sum(rows),
    diff = net - sum(period(v, move(month, -1)));
  const splits = new Map(rows.map((e) => [e, allocation(e)]));
  const groups = cats
    .map((name) => ({
      name,
      n: rows.reduce((n, e) => n + (splits.get(e)![name] ?? 0), 0),
      color: colors[cats.indexOf(name)],
    }))
    .filter((g) => rows.some((e) => g.name in splits.get(e)!))
    .sort((a, b) => b.n - a.n);
  const filtered = rows.filter(
    (e) =>
      (category === "All categories" || category in splits.get(e)!) &&
      [e.merchant, e.notes, ...(e.items ?? []).map((i) => i.name)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const edit = !!draft && v.entries.some((e) => e.id === draft.id);
  function go(t: number) {
    setQuery("");
    setCategory("All categories");
    setTab(t);
    window.scrollTo(0, 0);
  }
  function close() {
    if (lock.current) return;
    if (
      (modal === "Review" || modal === "Monthly budget") &&
      (dirty.current || document.querySelector(".basket .editor")) &&
      !confirm("Discard your unsaved changes?")
    )
      return;
    job.current?.abort();
    setModal("");
    setDraft(null);
  }
  const onRestored = useRef<(data: { dataUrl?: string }) => void>(() => {});
  onRestored.current = (data) => {
    if (!modal && !lock.current) void capture(photoBlob(data));
  };
  useEffect(() => {
    if (!native) return;
    void purgeExports();
    const restored = Device.addListener("appRestoredResult", (result) => {
      if (result.pluginId !== "Camera" || result.methodName !== "getPhoto")
        return;
      if (!result.success) {
        setInfo("Camera interrupted. Try again.");
        return;
      }
      onRestored.current(result.data);
    });
    return () => {
      void restored.then((handle) => handle.remove());
    };
  }, []);
  useEffect(() => {
    if (!native) return;
    const handler = Device.addListener("backButton", () => {
      const picker = document.querySelector<HTMLDialogElement>("dialog[open]");
      if (picker) picker.close();
      else if (modal) close();
      else if (tab) go(0);
      else Device.minimizeApp();
    });
    return () => {
      void handler.then((x) => x.remove());
    };
  });
  async function write(
    next: Vault,
    message: string,
    after?: () => void,
    replace = false,
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await requireAccess();
      setV(
        cloud
          ? await cloud.save(next, replace)
          : await (await import("./storage")).save(next),
      );
      setModal("");
      setDraft(null);
      setInfo(message);
      after?.();
    } catch (e) {
      alert(
        (cloud ? "Save unconfirmed. " : "Nothing saved. ") +
          (e as Error).message,
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    if (!info) return;
    const t = setTimeout(() => setInfo(""), 2600);
    return () => clearTimeout(t);
  }, [info]);
  async function review(entry?: Entry) {
    if (lock.current) return;
    if (entry && cloud?.hasPhoto(entry.id)) {
      const controller = new AbortController();
      job.current = controller;
      setModal("Loading photo");
      try {
        entry = await cloud.review(entry);
        if (controller.signal.aborted) return;
      } catch (error) {
        if (!controller.signal.aborted) {
          setModal("");
          alert((error as Error).message);
        }
        return;
      }
    }
    const e: Entry = entry || {
      id: newId(),
      merchant: "",
      category: "Other",
      notes: "",
      image: "",
      text: "",
      date: month === today().slice(0, 7) ? today() : month + "-01",
      currency: v.currency,
      kind: "purchase",
      cents: 0,
    };
    setDraft(
      e.items || !e.text ? e : { ...e, items: products(e.text, v.entries) },
    );
    setPrice(e.cents ? (e.cents / 100).toFixed(2) : "");
    setZoom(false);
    dirty.current = false;
    setModal("Review");
  }
  function patch(change: Partial<Entry>) {
    dirty.current = true;
    setDraft((d) => ({ ...d!, ...change }));
  }
  function submit() {
    if (!draft || lock.current) return;
    if (document.querySelector(".basket .editor"))
      return alert("Apply or cancel the product edit before saving.");
    const e = {
      ...draft,
      merchant: draft.merchant.trim(),
      cents: cents(price),
    };
    if (!e.merchant) return alert("Enter the merchant name.");
    if (!e.cents)
      return alert(
        "Enter a positive amount with up to 9 digits and 2 decimal places.",
      );
    if (
      v.entries.some((r) => duplicate(e, r)) &&
      !confirm("A similar receipt already exists. Save this one too?")
    )
      return;
    write(
      {
        ...v,
        currency: e.currency,
        entries: [e, ...v.entries.filter((r) => r.id !== e.id)],
      },
      "Receipt saved",
      () => {
        setMonth(e.date.slice(0, 7));
        go(tab === 1 ? 1 : 0);
      },
    );
  }
  async function capture(input: Blob | boolean | Promise<Blob>) {
    job.current?.abort();
    const controller = new AbortController();
    job.current = controller;
    const { signal } = controller;
    try {
      const file =
        typeof input === "boolean" ? await photo(input) : await input;
      if (signal.aborted) return;
      setProgress(0);
      setModal("Processing");
      const image = await resize(file);
      if (signal.aborted) return;
      const text = await scan(image, signal, setProgress).catch(() => "");
      if (signal.aborted) return;
      const fields = parse(text, v.currency);
      const warnings = [
        !text.trim()
          ? "No text recognized. Enter the details below."
          : "Verify the suggestions before saving.",
        !fields.cents ? "No reliable total found." : "",
        !fields.date
          ? "No valid date found. Using today."
          : "Check the date. Numeric dates use month/day/year or year/month/day.",
        "Check " + fields.currency + " and " + fields.category + ".",
        /refund|return credit/i.test(text)
          ? "Possible refund. Check the transaction type."
          : "",
      ];
      setScanNotice(warnings.filter(Boolean).join(" "));
      review({
        id: newId(),
        image,
        text,
        notes: "",
        kind: "purchase",
        ...fields,
        date: fields.date || today(),
      });
      dirty.current = true;
    } catch (e) {
      if (!signal.aborted) {
        setModal("Add receipt");
        if (!/cancel/i.test(String(e)))
          alert(
            "Could not open this image. Check permissions or select a JPEG or PNG under 20 MiB.",
          );
      }
    }
  }
  function choose(camera: boolean) {
    if (native) void capture(camera);
    else (camera ? cam : gallery).current?.click();
  }
  function openLimit() {
    dirty.current = false;
    setLimit(budget ? (budget / 100).toFixed(2) : "");
    setModal("Monthly budget");
  }
  function saveLimit(remove = false) {
    const budgets = { ...v.budgets };
    if (remove) delete budgets[key];
    else if (!cents(limit))
      return alert(
        "Enter a positive limit with up to 9 digits and 2 decimal places.",
      );
    else budgets[key] = cents(limit);
    write({ ...v, budgets }, remove ? "Budget removed" : "Budget saved");
  }
  async function loadBackup(f: File) {
    if (lock.current) return;
    job.current?.abort();
    const controller = new AbortController();
    job.current = controller;
    const { signal } = controller;
    setModal("Checking backup");
    try {
      const next = validate(JSON.parse(await f.text()));
      for (const entry of next.entries) {
        if (signal.aborted) return;
        if (entry.image) await checkBackupPhoto(entry.image);
      }
      if (signal.aborted) return;
      setModal("Settings");
      if (
        confirm(
          (cloud
            ? "Replace all cloud records and budgets with "
            : "Replace all local records with ") +
            next.entries.length +
            (next.entries.length === 1
              ? " receipt from this backup?"
              : " receipts from this backup?"),
        )
      ) {
        await write(
          next,
          "Backup restored",
          () => {
            setMonth(today().slice(0, 7));
            go(0);
          },
          true,
        );
      }
    } catch {
      if (signal.aborted) return;
      setModal("Settings");
      alert("Invalid Folio backup. Your current data is unchanged.");
    }
  }
  const add = () => setModal("Add receipt");
  const balance = (
    <div className="hero">
      <div
        className={money(net).length > 10 ? "heroMain longAmount" : "heroMain"}
      >
        <div>
          <strong>Net spending · {v.currency}</strong>
          <h1
            style={{
              fontSize:
                money(net).length > 10 ? "clamp(22px,5vw,32px)" : undefined,
            }}
          >
            {money(net)}
          </h1>
          <span>
            {rows.length} receipt{rows.length === 1 ? "" : "s"}
          </span>
        </div>
        <img alt="" src="/slip.svg" />
      </div>
      {budget ? (
        <button className="meter" onClick={openLimit}>
          <span className="between">
            <b>
              {money(Math.abs(budget - net))} {net > budget ? "over" : "left"}
            </b>
            <span>of {money(budget)}</span>
          </span>
          <span className="track">
            <i
              style={{
                width: Math.max(0, Math.min(100, (net / budget) * 100)) + "%",
                background: net > budget ? "#ffbd84" : "#68f2c1",
              }}
            />
          </span>
        </button>
      ) : (
        <button className="glass" onClick={openLimit}>
          <Plus size={17} />
          Set monthly budget
        </button>
      )}
    </div>
  );
  const breakdown = (
    <article>
      <h2>By category</h2>
      {groups.length ? (
        <>
          <div className="track">
            {groups.map(
              (g) =>
                g.n > 0 && (
                  <i key={g.name} style={{ background: g.color, flex: g.n }} />
                ),
            )}
          </div>
          {groups.map((g) => (
            <button
              className="row"
              key={g.name}
              onClick={() => {
                go(1);
                setCategory(g.name);
              }}
            >
              <Tile name={g.name} />
              <b>{g.name}</b>
              <strong>{money(g.n)}</strong>
              <ChevronRight />
            </button>
          ))}
        </>
      ) : (
        <p>Save a receipt to see how your spending breaks down.</p>
      )}
    </article>
  );
  function visibleAmount(e: Entry) {
    return tab === 1 && category !== "All categories"
      ? splits.get(e)![category]
      : amount(e);
  }
  function list(items: Entry[]) {
    return items.map((e) => (
      <button className="row" key={e.id} onClick={() => review(e)}>
        <Tile
          name={
            tab === 1 && category !== "All categories" ? category : e.category
          }
        />
        <span className="grow">
          <b>{e.merchant}</b>
          <small>
            {tab === 1 && category !== "All categories" ? category : e.category}{" "}
            {e.items?.length ? "· " + e.items.length + " products" : ""} ·{" "}
            {new Date(e.date + "T12:00").toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </small>
        </span>
        <strong className={e.kind === "refund" ? "green" : ""}>
          {money(visibleAmount(e))}
        </strong>
        <ChevronRight />
      </button>
    ));
  }
  const intro = (
    <article className="intro">
      <div className="badge">
        <ScanLine size={30} />
      </div>
      <h2>
        {v.entries.length
          ? "No receipts this month"
          : "Scan your first receipt"}
      </h2>
      <p>Take a photo or choose an image. Review the details before saving.</p>
      <button className="primary" onClick={add}>
        <Camera />
        Add receipt
      </button>
      <button className="link" onClick={() => review()}>
        Enter manually
      </button>
    </article>
  );
  return (
    <>
      <main inert={!!modal || busy} aria-hidden={modal ? true : undefined}>
        <header className="between">
          <div className="brand">
            <span>
              <ReceiptText size={24} />
            </span>
            Folio
          </div>
          <div className="tools">
            <Select
              title="Report currency"
              value={v.currency}
              options={currencies}
              onChange={(currency) =>
                write({ ...v, currency }, "Showing " + currency)
              }
            />
            <button
              className="square"
              aria-label="Settings"
              onClick={() => setModal("Settings")}
            >
              <Settings size={21} />
            </button>
          </div>
        </header>
        {tab !== 0 && <h1>{pages[tab]}</h1>}
        <div className="month">
          <button
            aria-label="Previous month"
            disabled={month === "1900-01"}
            onClick={() => setMonth(move(month, -1))}
          >
            <ChevronLeft />
          </button>
          <button
            title="Return to this month"
            onClick={() => setMonth(today().slice(0, 7))}
          >
            <CalendarDays size={18} />
            {label(month)}
          </button>
          <button
            aria-label="Next month"
            disabled={month === "2099-12"}
            onClick={() => setMonth(move(month, 1))}
          >
            <ChevronRight />
          </button>
        </div>
        {tab === 0 && (
          <div className="columns">
            <div>
              {balance}
              {!!rows.length && breakdown}
            </div>
            <div>
              {rows.length ? (
                <article>
                  <div className="between">
                    <h2>Recent receipts</h2>
                    <button className="link" onClick={() => go(1)}>
                      See all <ArrowRight size={16} />
                    </button>
                  </div>
                  {list(rows.slice(0, 5))}
                </article>
              ) : (
                intro
              )}
            </div>
          </div>
        )}
        {tab === 1 && (
          <article>
            <div className="filters">
              <label>
                <Search size={18} />
                <input
                  type="search"
                  aria-label="Search receipts"
                  placeholder="Search receipts"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <Select
                title="Filter category"
                options={["All categories", ...cats]}
                value={category}
                onChange={setCategory}
              />
            </div>
            <div className="between">
              <p>
                {filtered.length}{" "}
                {filtered.length === 1 ? "receipt" : "receipts"}
              </p>
              <b>{money(filtered.reduce((n, e) => n + visibleAmount(e), 0))}</b>
            </div>
            {list(filtered)}
            {!filtered.length &&
              (rows.length ? (
                <button className="link" onClick={() => go(1)}>
                  No matches · Clear filters
                </button>
              ) : (
                <button className="primary" onClick={add}>
                  Add receipt
                </button>
              ))}
          </article>
        )}
        {tab === 3 && (
          <div className="columns">
            <div>
              {balance}
              <article>
                <h2>Monthly summary</h2>
                <div className="row">
                  <ArrowUpRight />
                  Purchases
                  <strong>
                    {money(sum(rows.filter((e) => e.kind === "purchase")))}
                  </strong>
                </div>
                <div className="row">
                  <ArrowDownLeft />
                  Refunds
                  <strong>
                    {money(-sum(rows.filter((e) => e.kind === "refund")) || 0)}
                  </strong>
                </div>
                <p>
                  {diff === 0
                    ? "Same net spending as"
                    : money(Math.abs(diff)) +
                      (diff > 0 ? " more than" : " less than")}{" "}
                  {label(move(month, -1))}
                </p>
              </article>
            </div>
            <div>
              <ForecastPanel key={v.currency} v={v} money={money} />
              {breakdown}
            </div>
          </div>
        )}
        {tab === 4 && (
          <>
            {balance}
            <article>
              <h2>Monthly budget</h2>
              <p>
                {budget
                  ? "Your limit is " + money(budget)
                  : "Set a spending limit"}{" "}
                for {label(month)} in {v.currency}. Refunds reduce net spending.
              </p>
              <button className="primary" onClick={openLimit}>
                {budget ? "Edit budget" : "Set budget"}
              </button>
            </article>
          </>
        )}
        <footer>
          <ShieldCheck size={16} />
          {cloud ? "Cloud storage · online saves" : "Stored on this device"}
        </footer>
      </main>
      <nav inert={!!modal || busy} aria-hidden={modal ? true : undefined}>
        {pages.map((page, i) => {
          const Icon = nav[i];
          return (
            <button
              key={page}
              aria-label={page}
              aria-current={i === tab ? "page" : undefined}
              className={i === 2 ? "scan" : ""}
              onClick={() => (i === 2 ? add() : go(i))}
            >
              <span>
                <Icon size={i === 2 ? 28 : 22} />
              </span>
              {page}
            </button>
          );
        })}
      </nav>
      {info && (
        <div className="toast" role="status">
          <Check size={18} />
          {info}
        </div>
      )}
      {[cam, gallery].map((ref, i) => (
        <input
          key={i}
          hidden
          ref={ref}
          type="file"
          accept="image/*"
          capture={i ? undefined : "environment"}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) capture(f);
            e.target.value = "";
          }}
        />
      ))}
      <input
        hidden
        type="file"
        ref={restore}
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadBackup(f);
          e.target.value = "";
        }}
      />
      {modal && (
        <Modal
          key={modal}
          title={
            modal === "Review"
              ? edit
                ? "Edit receipt"
                : "Review receipt"
              : modal
          }
          close={close}
        >
          {modal === "Add receipt" && (
            <>
              <p>
                Keep the entire receipt in view. Use even light and a flat
                surface.
              </p>
              <button className="primary" onClick={() => choose(true)}>
                <Camera />
                Take a photo
              </button>
              <button className="secondary" onClick={() => choose(false)}>
                <Images />
                Choose image
              </button>
              <button className="secondary" onClick={() => review()}>
                <PenLine />
                Enter manually
              </button>
              <footer>
                <ShieldCheck size={18} />
                {cloud
                  ? "Scan on device · save to cloud"
                  : "Scanned privately on your device"}
              </footer>
            </>
          )}
          {modal === "Loading photo" && (
            <p role="status">Opening the original cloud photo…</p>
          )}
          {modal === "Checking backup" && (
            <>
              <p role="status">Validating receipts and photos…</p>
              <button className="secondary" onClick={close}>
                Cancel restore
              </button>
            </>
          )}
          {modal === "Processing" && (
            <div className="intro">
              <ScanLine size={48} />
              <p role="status">Reading receipt… {progress}%</p>
              <progress
                aria-label="Recognition progress"
                value={progress}
                max="100"
              />
              <button className="secondary" onClick={close}>
                Cancel scan
              </button>
            </div>
          )}
          {modal === "Monthly budget" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveLimit();
              }}
            >
              <label>
                {label(month)} · {v.currency}
                <input
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  value={limit}
                  onChange={(e) => {
                    dirty.current = true;
                    setLimit(e.target.value);
                  }}
                />
              </label>
              <button className="primary" disabled={busy}>
                Save budget
              </button>
              {!!budget && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    if (confirm("Remove this monthly limit?")) saveLimit(true);
                  }}
                >
                  Remove budget
                </button>
              )}
            </form>
          )}
          {modal === "Delete account" && cloud && (
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (lock.current) return;
                const password = String(
                  new FormData(event.currentTarget).get("password"),
                );
                if (
                  !confirm(
                    "Delete your account and all cloud records permanently?",
                  )
                )
                  return;
                lock.current = true;
                setBusy(true);
                try {
                  await requireAccess();
                  await cloud.deleteAccount(password);
                  root.render(<main>Account deleted</main>);
                  await purgeExports(true);
                  location.reload();
                } catch (e) {
                  alert((e as Error).message);
                } finally {
                  lock.current = false;
                  setBusy(false);
                }
              }}
            >
              <p>
                This permanently deletes your login, receipts, photos and
                budgets across devices. Save a backup first if needed.
                Previously exported files are unaffected.
              </p>
              <label>
                Current password
                <input
                  type="password"
                  name="password"
                  required
                  autoComplete="current-password"
                />
              </label>
              <button className="danger" disabled={busy}>
                Permanently delete account
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setModal("Settings")}
              >
                Cancel
              </button>
            </form>
          )}
          {modal === "Settings" && (
            <>
              <p>
                {cloud
                  ? "Receipts, photos and budgets live in your cloud account. Refresh to see changes from other devices."
                  : "Records live on this device. Back up before uninstalling or clearing storage."}{" "}
                Exports are unencrypted. Keep them private.
              </p>
              {cloud && (
                <>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={async () => {
                      if (lock.current) return;
                      lock.current = true;
                      setBusy(true);
                      try {
                        await requireAccess();
                        setV(await cloud.read());
                        setModal("");
                        setInfo("Cloud records refreshed");
                      } catch (e) {
                        alert((e as Error).message);
                      } finally {
                        lock.current = false;
                        setBusy(false);
                      }
                    }}
                  >
                    Refresh cloud records
                  </button>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => {
                      if (lock.current) return;
                      root.render(<main>Signing out…</main>);
                      void cloud
                        .logout()
                        .catch(() =>
                          alert(
                            "Signed out on this device. Could not confirm server sign-out.",
                          ),
                        )
                        .finally(() => location.reload());
                    }}
                  >
                    Sign out
                  </button>
                </>
              )}
              <div className="field">
                Report currency
                <Select
                  title="Choose currency"
                  options={currencies}
                  value={v.currency}
                  onChange={(currency) =>
                    write({ ...v, currency }, "Showing " + currency)
                  }
                />
              </div>
              <button
                className="secondary"
                onClick={() =>
                  download(csv(v), "csv").catch(() =>
                    alert("Export incomplete."),
                  )
                }
              >
                <FileText />
                Export all as CSV
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  if (lock.current) return;
                  lock.current = true;
                  setBusy(true);
                  try {
                    await requireAccess();
                    await download(
                      JSON.stringify(cloud ? await cloud.backup(v) : v),
                      "json",
                    );
                  } catch {
                    alert("Backup incomplete.");
                  } finally {
                    lock.current = false;
                    setBusy(false);
                  }
                }}
              >
                <Download />
                Back up with images
              </button>
              <button
                className="secondary"
                onClick={() => restore.current?.click()}
              >
                <Upload />
                Restore backup
              </button>
              <details>
                <summary>Open-source licenses</summary>
                <iframe
                  title="Software licenses"
                  style={{ width: "100%", border: 0, height: 240 }}
                  src="/notices.txt"
                />
              </details>
              <p>
                Restoring replaces all receipts and budgets.{" "}
                {cloud
                  ? "Keep your old app until you verify the import after signing back in."
                  : "Device backups may also retain copies."}
              </p>
              <button
                className="danger"
                onClick={() => {
                  if (
                    confirm(
                      cloud
                        ? "Permanently erase all cloud receipts, photos and budgets across devices?"
                        : "Permanently erase all receipts, photos, and budgets on this device?",
                    )
                  )
                    write(
                      empty(),
                      cloud ? "Cloud data cleared" : "Local data cleared",
                      () => {
                        void purgeExports(true);
                        setMonth(today().slice(0, 7));
                        go(0);
                      },
                    );
                }}
              >
                <Trash2 />
                {cloud ? "Erase cloud data" : "Erase local data"}
              </button>
              {cloud && (
                <>
                  <PrivacyNotice />
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() => setModal("Delete account")}
                  >
                    Delete account
                  </button>
                </>
              )}
            </>
          )}
          {modal === "Review" && draft && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              {draft.image && (
                <>
                  <button
                    className={"photo " + (zoom ? "zoom" : "")}
                    type="button"
                    aria-label="Toggle receipt size"
                    onClick={() => setZoom(!zoom)}
                  >
                    <img alt="Receipt" src={draft.image} />
                  </button>
                  {!edit && <p className="notice">{scanNotice}</p>}
                  {draft.text && (
                    <details>
                      <summary>Scanned text</summary>
                      <pre>{draft.text}</pre>
                    </details>
                  )}
                </>
              )}
              <div className="switch">
                {(["purchase", "refund"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    aria-pressed={draft.kind === kind}
                    onClick={() => patch({ kind })}
                  >
                    {kind}
                  </button>
                ))}
              </div>
              <div className="inputs">
                <label>
                  Amount
                  <input
                    required
                    inputMode="decimal"
                    placeholder="0.00"
                    value={price}
                    onChange={(e) => {
                      dirty.current = true;
                      setPrice(e.target.value);
                    }}
                  />
                </label>
                <div className="field">
                  Currency
                  <Select
                    title="Receipt currency"
                    options={currencies}
                    value={draft.currency}
                    onChange={(currency) => patch({ currency })}
                  />
                </div>
              </div>
              <Basket
                entry={draft}
                total={cents(price)}
                update={(items) => patch({ items })}
              />
              <label>
                Merchant
                <input
                  required
                  maxLength={100}
                  value={draft.merchant}
                  onChange={(e) => patch({ merchant: e.target.value })}
                />
              </label>
              <label>
                Date
                <input
                  required
                  type="date"
                  min="1900-01-01"
                  max="2099-12-31"
                  value={draft.date}
                  onChange={(e) => patch({ date: e.target.value })}
                />
              </label>
              <div className="field">
                Category
                <Select
                  title="Receipt category"
                  options={cats}
                  value={draft.category}
                  onChange={(category) => patch({ category })}
                />
              </div>

              <label>
                Notes (optional)
                <textarea
                  rows={2}
                  maxLength={500}
                  value={draft.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              </label>
              <button disabled={busy} className="primary">
                {edit ? "Save changes" : "Save receipt"}
              </button>
              {edit && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    if (confirm("Delete this receipt and its image?"))
                      write(
                        {
                          ...v,
                          entries: v.entries.filter((e) => e.id !== draft.id),
                        },
                        "Receipt deleted",
                      );
                  }}
                >
                  <Trash2 />
                  Delete receipt
                </button>
              )}
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
requireAccess(true)
  .then(async (cloud) => {
    if (cloud)
      root.render(
        <CloudLogin
          open={(client, initial) =>
            root.render(<Folio cloud={client} initial={initial} />)
          }
        />,
      );
    else
      root.render(<Folio initial={await (await import("./storage")).read()} />);
  })
  .catch(() =>
    root.render(
      <main role="alert">
        Could not open local storage. Check available space and reload Folio.
        <button className="primary" onClick={() => location.reload()}>
          Retry
        </button>
      </main>,
    ),
  );
