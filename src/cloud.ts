import { empty, validate, type Vault, type Entry } from "./domain";

const conflict =
  "Cloud records changed. Reopen Folio to load the latest version before editing.";
const jpeg = "data:image/jpeg;base64,";
type Session = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

// Never persist auth state, drafts or ledger contents. A cold start requires sign-in.
export class CloudLedger {
  private base: string;
  private revision = 0;
  private photos = new Set<string>();
  private token?: Session;
  private expiry = 0;
  private refreshing?: Promise<void>;
  constructor(
    project: string,
    private key: string,
  ) {
    if (
      !/^[a-z0-9]{20}$/.test(project) ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
    )
      throw Error("Check the Supabase project reference and publishable key.");
    this.base = "https://" + project + ".supabase.co";
  }
  private async request(path: string, body: unknown, token?: string) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 60000);
    try {
      const response = await fetch(this.base + path, {
        method: "POST",
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: abort.signal,
        headers: {
          apikey: this.key,
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
      });
      if (path === "/functions/v1/folio-account" && !response.ok) {
        if (response.status === 409)
          throw Error("Username unavailable. Choose another or sign in.");
        if (response.status === 403)
          throw Error("Incorrect password. Account not deleted.");
        if (response.status === 400)
          throw Error("Check the account details and try again.");
        if (response.status === 429)
          throw Error("Too many requests. Please try again later.");
      }
      if (response.status === 413)
        throw Error(
          "Storage limit reached. Export a backup before removing older receipts.",
        );
      if (response.status === 409) throw Error(conflict);
      if (response.status === 401 && token)
        throw Error("Session expired. Sign in again.");
      if (response.status === 429)
        throw Error("Too many requests. Wait a moment and try again.");
      if (!response.ok)
        throw Error(
          path.includes("grant_type=password")
            ? "Check your sign-in details and try again."
            : path.includes("grant_type=refresh")
              ? "Session expired. Sign in again."
              : "Cloud request failed (" +
                response.status +
                "). Check access and storage limits.",
        );
      return response.status === 204 ? null : await response.json();
    } catch (error) {
      if (error instanceof TypeError || abort.signal.aborted)
        throw Error(
          "Cannot reach Folio Cloud. Check your connection and try again.",
        );
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  private async authenticate(type: string, credentials: object) {
    const token: Session = await this.request(
      "/auth/v1/token?grant_type=" + type,
      credentials,
    );
    if (!token?.access_token || !token.refresh_token)
      throw Error("Sign in again.");
    this.token = token;
    this.expiry = Date.now() + (token.expires_in - 60) * 1000;
  }
  private async rpc(name: string, args: object = {}) {
    if (!this.token) throw Error("Sign in again.");
    if (Date.now() >= this.expiry) {
      this.refreshing ??= this.authenticate("refresh_token", {
        refresh_token: this.token.refresh_token,
      }).finally(() => {
        this.refreshing = undefined;
      });
      await this.refreshing;
    }
    return this.request(
      "/rest/v1/rpc/folio_" + name,
      args,
      this.token.access_token,
    );
  }
  async register(username: string, password: string) {
    if (!/^[a-z0-9_]{3,32}$/.test(username))
      throw Error("Choose 3–32 letters, digits or underscores.");
    if (
      password.trim().length < 12 ||
      new TextEncoder().encode(password).length > 72
    )
      throw Error("Use at least 12 characters and at most 72 UTF-8 bytes.");
    const result = await this.request("/functions/v1/folio-account", {
      action: "register",
      username,
      password,
    });
    if (result?.ok !== true)
      throw Error("Could not confirm registration. Try signing in.");
  }
  async deleteAccount(password: string) {
    if (!this.token) throw Error("Sign in again.");
    if (Date.now() >= this.expiry) await this.rpc("read");
    const result = await this.request(
      "/functions/v1/folio-account",
      { action: "delete", password, confirm: "DELETE" },
      this.token.access_token,
    );
    if (result?.ok !== true)
      throw Error("Could not confirm deletion. Try signing in again.");
    this.token = undefined;
    this.photos.clear();
    this.revision = 0;
  }
  async login(email: string, password: string) {
    await this.authenticate("password", { email, password });
    return this.read();
  }
  async logout() {
    const token = this.token;
    this.token = undefined;
    if (token)
      await this.request("/auth/v1/logout?scope=local", {}, token.access_token);
  }
  async read(): Promise<Vault> {
    const row = await this.rpc("read");
    if (row === null) {
      this.revision = 0;
      this.photos.clear();
      return empty();
    }
    const data = validate(row.data);
    if (
      !Number.isSafeInteger(row.revision) ||
      row.revision < 1 ||
      !Array.isArray(row.photos)
    )
      throw Error("Invalid cloud ledger.");
    this.photos = new Set(row.photos);
    this.revision = row.revision;
    return data;
  }
  hasPhoto(id: string) {
    return this.photos.has(id);
  }
  async review(entry: Entry): Promise<Entry> {
    if (!this.photos.has(entry.id)) return entry;
    const image = await this.rpc("photo", {
      receipt_id: entry.id,
      expected: this.revision,
    });
    if (!image) throw Error(conflict);
    const result = { ...entry, image: jpeg + image };
    validate({ ...empty(), entries: [result] });
    return result;
  }
  async backup(v: Vault) {
    const entries: Entry[] = [];
    for (const entry of v.entries) entries.push(await this.review(entry));
    return validate({ ...v, entries });
  }
  async save(v: Vault, replace = false): Promise<Vault> {
    validate(v);
    const retained: string[] = [];
    const uploads: Record<string, string> = Object.create(null);
    const entries = v.entries.map((entry) => {
      if (!replace && this.hasPhoto(entry.id)) retained.push(entry.id);
      else if (entry.image) uploads[entry.id] = entry.image.slice(jpeg.length);
      return { ...entry, image: "" };
    });
    const snapshot = { ...v, entries };
    const expected = this.revision;
    const rev = await this.rpc("save", {
      expected,
      snapshot,
      uploads,
      retained,
    });
    if (rev !== expected + 1)
      throw Error("Could not verify the cloud save. Reload before editing.");
    this.revision = rev;
    this.photos = new Set([...retained, ...Object.keys(uploads)]);
    return snapshot;
  }
}
