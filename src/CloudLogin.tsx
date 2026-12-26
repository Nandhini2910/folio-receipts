import { useState } from "react";
import { Cloud, ArrowRight } from "lucide-react";
import { CloudLedger } from "./cloud";
import type { Vault } from "./domain";
import { requireAccess } from "./device";

const project = import.meta.env.VITE_FOLIO_PROJECT;
const key = import.meta.env.VITE_FOLIO_PUBLISHABLE_KEY;
export function CloudLogin({
  open,
}: {
  open: (cloud: CloudLedger, v: Vault) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <main className="cloudLogin">
      <div className="hero">
        <Cloud size={34} />
        <h1>Folio Cloud</h1>
        <p>
          Scan on your phone. Save your receipts, photos and budgets to your
          private cloud account.
        </p>
      </div>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const fields = new FormData(event.currentTarget);
          setPending(true);
          setError("");
          try {
            await requireAccess();
            const client = new CloudLedger(
              project || String(fields.get("project")).trim(),
              key || String(fields.get("key")).trim(),
            );
            const data = await client.login(
              String(fields.get("email")).trim(),
              String(fields.get("password")),
            );
            open(client, data);
          } catch (e) {
            setError((e as Error).message);
            setPending(false);
          }
        }}
      >
        <h2>Sign in</h2>
        {!project && (
          <label>
            Supabase project reference
            <input
              name="project"
              required
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
        )}
        {!key && (
          <label>
            Publishable key
            <input
              name="key"
              placeholder="sb_publishable_…"
              required
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
        )}
        <label>
          Email
          <input type="email" name="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={pending}>
          {pending ? "Opening cloud ledger…" : "Sign in"} <ArrowRight />
        </button>
        <p>
          Internet required. Sign in again after restarting the app. To bring
          over existing receipts, use Restore backup in Settings.
        </p>
      </form>
    </main>
  );
}
