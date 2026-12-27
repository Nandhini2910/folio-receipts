import { useState } from "react";
import { Cloud, ArrowRight } from "lucide-react";
import { CloudLedger } from "./cloud";
import type { Vault } from "./domain";
import { requireAccess } from "./device";

export function PrivacyNotice() {
  return (
    <details className="privacy">
      <summary>Privacy and storage</summary>
      <p>
        Folio Cloud uses Supabase in London for sign-in and storage. Your
        username, account ID, receipts, item prices, notes, scanned text,
        budgets and photos are stored online. Use a username that does not
        reveal your identity. The account uses an internal alias. There is no
        email reset.
      </p>
      <p>
        Recognition and forecasts run on your phone. Data travels over HTTPS.
        The service operator can access hosted data. Folio has no advertising or
        analytics. Supabase processes request and security logs, including IP
        addresses.
      </p>
      <p>
        Keep up to 24 MiB of ledger data per account while service capacity is
        available. Records remain until you erase them. Use Settings → Delete
        account to remove the login, receipts and photos. Copies you exported or
        kept in your gallery remain on your device. Service logs and backup
        copies may persist under the provider’s retention settings.
      </p>
    </details>
  );
}
const project = import.meta.env.VITE_FOLIO_PROJECT;
const key = import.meta.env.VITE_FOLIO_PUBLISHABLE_KEY;
export function CloudLogin({
  open,
}: {
  open: (cloud: CloudLedger, v: Vault) => void;
}) {
  const [creating, setCreating] = useState(false);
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
            const username = String(fields.get("username"))
              .trim()
              .toLowerCase();
            const password = String(fields.get("password"));
            if (creating) {
              if (password !== fields.get("confirmation"))
                throw Error("The passwords do not match.");
              await client.register(username, password);
              setCreating(false);
            }
            const data = await client.login(
              project
                ? username + "@folio.invalid"
                : String(fields.get("email")).trim(),
              password,
            );
            open(client, data);
          } catch (e) {
            setError((e as Error).message);
            setPending(false);
          }
        }}
      >
        <h2>{creating ? "Create account" : "Sign in"}</h2>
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
        {project ? (
          <>
            <label>
              Username
              <input
                name="username"
                pattern="[a-zA-Z0-9_]{3,32}"
                title="3 to 32 letters, numbers or underscores"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
            </label>
          </>
        ) : (
          <label>
            Email
            <input type="email" name="email" autoComplete="username" required />
          </label>
        )}
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={creating ? "new-password" : "current-password"}
            required
          />
        </label>
        {creating && (
          <label>
            Confirm password
            <input
              type="password"
              name="confirmation"
              required
              autoComplete="new-password"
            />
          </label>
        )}
        {creating && (
          <p>
            Choose a username with 3–32 letters, digits or underscores and a
            password with at least 12 characters. Save both securely. There is
            no email reset.
          </p>
        )}
        <PrivacyNotice />
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={pending}>
          {pending
            ? "Opening cloud ledger…"
            : creating
              ? "Create account"
              : "Sign in"}{" "}
          <ArrowRight />
        </button>
        {project && (
          <button
            type="button"
            className="secondary"
            disabled={pending}
            onClick={() => {
              setError("");
              setCreating(!creating);
            }}
          >
            {creating ? "Back to sign in" : "Create an account"}
          </button>
        )}
        <p>
          Internet required. Sign in again after restarting the app. To bring
          over existing receipts, use Restore backup in Settings.
        </p>
      </form>
    </main>
  );
}
