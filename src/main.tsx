import {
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
import { save, read } from "./storage";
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
  return (
    <select
      aria-label={title}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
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
function Folio({ initial }: { initial: Vault }) {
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
  const groups = cats
    .map((name) => ({
      name,
      n: sum(rows.filter((e) => e.category === name)),
      color: colors[cats.indexOf(name)],
    }))
    .filter((g) => rows.some((e) => e.category === g.name))
    .sort((a, b) => b.n - a.n);
  const filtered = rows.filter(
    (e) =>
      (category === "All categories" || e.category === category) &&
      (e.merchant + " " + e.notes)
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
      dirty.current &&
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
      if (modal) close();
      else if (tab) go(0);
      else Device.minimizeApp();
    });
    return () => {
      void handler.then((x) => x.remove());
    };
  });
  async function write(next: Vault, message: string, after?: () => void) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setV(await save(next));
      setModal("");
      setDraft(null);
      setInfo(message);
      after?.();
    } catch (e) {
      alert("Nothing saved. " + (e as Error).message);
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
  function review(entry?: Entry) {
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
    setDraft(e);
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
          "Replace all local records with " +
            next.entries.length +
            " receipts from this backup?",
        )
      ) {
        await write(next, "Backup restored", () => {
          setMonth(today().slice(0, 7));
          go(0);
        });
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
  function list(items: Entry[]) {
    return items.map((e) => (
      <button className="row" key={e.id} onClick={() => review(e)}>
        <Tile name={e.category} />
        <span className="grow">
          <b>{e.merchant}</b>
          <small>
            {e.category} ·{" "}
            {new Date(e.date + "T12:00").toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </small>
        </span>
        <strong className={e.kind === "refund" ? "green" : ""}>
          {money(amount(e))}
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
              <p>{filtered.length} receipts</p>
              <b>{money(sum(filtered))}</b>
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
            {breakdown}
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
          Stored on this device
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
                Scanned privately on your device
              </footer>
            </>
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
          {modal === "Settings" && (
            <>
              <p>
                Records live on this device. Back up before uninstalling or
                clearing storage. Exports are unencrypted. Keep them private.
              </p>
              <label>
                Report currency
                <Select
                  title="Choose currency"
                  options={currencies}
                  value={v.currency}
                  onChange={(currency) =>
                    write({ ...v, currency }, "Showing " + currency)
                  }
                />
              </label>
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
                onClick={() =>
                  download(JSON.stringify(v), "json").catch(() =>
                    alert("Backup incomplete."),
                  )
                }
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
                Restoring replaces all receipts and budgets. Device backups may
                also retain copies.
              </p>
              <button
                className="danger"
                onClick={() => {
                  if (
                    confirm(
                      "Permanently erase all receipts, photos, and budgets on this device?",
                    )
                  )
                    write(empty(), "Local data cleared", () => {
                      void purgeExports(true);
                      setMonth(today().slice(0, 7));
                      go(0);
                    });
                }}
              >
                <Trash2 />
                Erase local data
              </button>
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
                <label>
                  Currency
                  <Select
                    title="Receipt currency"
                    options={currencies}
                    value={draft.currency}
                    onChange={(currency) => patch({ currency })}
                  />
                </label>
              </div>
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
              <label>
                Category
                <Select
                  title="Receipt category"
                  options={cats}
                  value={draft.category}
                  onChange={(category) => patch({ category })}
                />
              </label>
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
read()
  .then((initial) => root.render(<Folio initial={initial} />))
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
