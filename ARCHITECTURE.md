# Application architecture

## Public accounts 1.4

The configured app normalizes usernames to internal aliases under folio.invalid. A server-only RPC reserves a random, short-lived registration proof subject to a global limit of 120 attempts per hour. The edge function uses the admin API to provision each new identity. An Auth trigger consumes the proof once and removes it from metadata. Public clients cannot reserve a proof. Deletion checks the bearer token with Auth, reauthenticates the current account with its password and compares both IDs before deleting through the admin API. Ledger and photo foreign keys cascade. No client-supplied ID selects the account.

The database caps growing metadata and photo writes. These safeguards reduce storage pressure but do not replace bot mitigation, usage monitoring or capacity planning. Photo retention, user exports and automatic system logs must be disclosed before distribution.

## Android Cloud edition (1.3)

The native LedgerAccess.ready response selects Cloud for app.folio.ledger.beta.cloud and app.folio.ledger.play.cloud after the device credential succeeds. Only local builds dynamically load storage.ts. CloudLogin and CloudLedger use HTTPS Auth and PostgREST with a publishable key and a memory-only session. No shared admin credential, analytics, offline queue or persistent session. Fetch bypasses the HTTP cache. Review and exports fetch binary JPEG records separately via base64. Authenticated, invoker-only RPCs run with a fixed search path and row policies on both private tables. The server selects the owner from auth.uid(). An insert race or stale revision fails with HTTP 409. A single transaction replaces metadata, preserves referenced photos and deletes removed photos. This avoids sending every JPEG on each edit. Server checks cover structure, references and image boundaries. The client validates the full v1 contract. The project operator can access records. There is no end-to-end encryption.

The remaining sections describe the original local edition except where shared logic is indicated.

Folio runs on one device. Capacitor packages the same production web bundle in an Android WebView and an iOS WKWebView. Each installation owns its own ledger. The browser preview has separate origin-scoped storage. No remote service participates in scanning, editing or reporting.

## Runtime boundaries

```mermaid
flowchart TD
    Android["Android · Capacitor"] --> UI["React app · main.tsx"]
    iOS["iOS · Capacitor"] --> UI
    Browser["Browser preview"] --> UI
    UI --> Device["Device adapters · device.ts"]
    Device --> Camera["Camera or image picker"]
    Device --> OCR["Tesseract worker · English WASM"]
    OCR -->|Recognized text| Domain["Local domain logic · domain.ts"]
    Domain -->|Suggested fields| Review["Editable draft"]
    UI -->|Manual input| Review
    Review -->|Explicit save| Validate["Validation and duplicate check"]
    Validate --> Storage["storage.ts · revision check"]
    Storage --> DB[("IndexedDB · folio / ledger")]
    DB -->|Committed records| Reports["Month and currency calculations"]
    Reports --> UI
    Device --> Share["User-selected export destination"]
```

The arrows describe logical data flow. React coordinates the worker result, parser, review and save. All draft data stays in memory until an explicit save. The UI uses the last committed snapshot to compute reports.

## Components and ownership

|Component|Responsibility|Contract|
|---|---|---|
|[main.tsx](src/main.tsx) and [style.css](src/style.css)|Navigation, month and currency, forms, dialog focus, errors and reports|Only successful writes update the visible ledger. Closing a dirty form asks before discarding.|
|[device.ts](src/device.ts)|Camera and library bridge, image sizing, worker, sharing and browser downloads|Accept one image, return a JPEG preview and OCR text. Terminate the worker and revoke temporary URLs.|
|[domain.ts](src/domain.ts)|Parsing, monetary arithmetic, month selection, duplicate detection, CSV and schema validation|Pure transformations over typed entries and a versioned vault. No device I/O.|
|[storage.ts](src/storage.ts)|IndexedDB setup, read and atomic save|Reject stale revisions. Never replace unreadable data with an empty ledger automatically.|
|[assets.mjs](assets.mjs) and [notices.mjs](notices.mjs)|Stage the worker, engine, language data and third-party notices|Use installed packages from the lockfile. The .bin language asset retains its gzip bytes through Android packaging.|
|[Android](android/) and [iOS](ios/)|Native lifecycle, permissions, assets and plugins|Keep app ID app.folio.ledger and the origin stable across upgrades. Validate permission descriptions and signing independently.|

## Scan and save sequence

```mermaid
sequenceDiagram
    actor Shopper
    participant UI as Review UI
    participant Worker as Local OCR
    participant Rules as Domain logic
    participant Store as IndexedDB adapter
    Shopper->>UI: Select a photo
    UI->>Worker: Resized JPEG
    Worker-->>UI: Text or failure
    UI->>Rules: Parse text and selected currency
    Rules-->>UI: Editable suggestions
    Shopper->>UI: Correct fields and save
    UI->>Rules: Validate amount and check duplicates
    opt Possible duplicate
        UI->>Shopper: Ask before saving again
        Shopper-->>UI: Confirm or cancel
    end
    UI->>Store: Save validated vault
    alt Expected revision
        Store-->>UI: Transaction complete
        UI-->>Shopper: Updated month and totals
    else Stale revision or storage failure
        Store-->>UI: Reject write
        UI-->>Shopper: Error with draft retained
    end
```

Manual entry starts directly at review. Native capture uses the Camera plugin. The web path uses image inputs. The image adapter checks the input size, scales the longest side to at most 2,200 pixels and encodes JPEG at quality 0.86. OCR runs with a 60-second interruption timer after loading its assets. Cancellation suppresses late results. Unreadable text leaves editable fields. Treat dates, currency, merchant and total as suggestions.

## Data lifecycle

- Database version 1 opens the folio database, ledger object store, key 1. The stored envelope contains a revision and the vault. Revision is local concurrency metadata and is excluded from backup files.
- The vault stores its schema version, report currency, entries and budget map. Images and extracted text live with entries. A manual record may have empty image and text fields.
- The app validates a proposed snapshot, reads the current revision in the same read-write transaction and commits only on a match. It waits for transaction completion before displaying success. This design makes whole-ledger backup straightforward but increases memory and write cost as images accumulate.
- Reports filter by civil month and ISO currency, then sum signed cents. Category amounts, remaining budget and comparison with the preceding calendar month derive from the same records. They are recalculated after edits and never stored as independent balances.
- CSV is a reporting format. Versioned JSON is the complete transfer format. On import, validation and user confirmation precede replacement. User-selected export destinations may keep copies. No server can recover an erased vault.

## Build and release path

Install dependencies from package-lock.json. Run npm run sync to stage local assets, check types, bundle with Vite and refresh both native projects. Build Android with Gradle and iOS with Xcode and Swift Package Manager. Run npm run check-apk after building Android to compare every production asset in the APK and iOS project with dist. The comparison covers file contents. Hardware tests must also verify execution, permissions and OS behavior.

Review [testing](TESTING.md), [verification](VERIFICATION.md) and [trade-offs](DECISIONS.md) before release. Separate private signing material from source. No background analytics, server keys or hosted OCR endpoint are required.

## Release 1.0.1 hardening

- The Camera bridge returns a size-constrained JPEG data URL for both camera and photo library. Android can deliver the result after recreating the app. Handle it only while idle so a restored image cannot overwrite a live form. The 20 MiB limit is checked on the blob reaching Folio, after native conversion or before browser decoding. Release builds and debug builds disable Capacitor bridge logging.
- Charge selection considers adjacent values, a standalone price on the next line and the currency of the chosen charge. It ignores unrelated dates, reversals and payment metadata where detectable. Ambiguous amounts stay editable. Some receipt layouts still require manual correction.
- A restore checks every embedded JPEG before prompting for replacement. Canceling during validation invalidates the pending result. Failed persistence settles both the request and the IndexedDB transaction before returning control to the user.
- Native exports use a dedicated cache folder. Failed or canceled exports request immediate cleanup. Successful Android shares retain a readable copy for ten minutes so a receiving app can open it. Cleanup runs on a timer and again at launch for expired files. Timers can be suspended and OS cache cleanup is best effort. Successful iOS shares request immediate cleanup. Erasing the ledger also requests removal of cached exports. Copies outside Folio remain under the recipient's control.
- The compact layout respects landscape cutouts and adapts to large type and a short viewport. Dismissing a dialog restores keyboard focus to its opener when available. Both native shells permit zoom.

## Android session and item reporting

MainActivity covers the WebView before first draw and hides it on pause. The LedgerAccess bridge holds initial read permission until Android returns a successful credential result for the pending request. Writes and exports recheck live authorization. The native window uses FLAG_SECURE. Session state stays in memory and a paused draft stays mounted. The lock protects ordinary interactive access. It does not protect exported files, compromised devices or other people with the same device credential.

The v1 entry extension stores reviewed items alongside the original OCR text. Old entries are unchanged until reviewed and saved. Reports derive signed category shares in domain.ts and keep the actual charge authoritative. Forecasts use those same shares. A user can restore a prior v1 backup into this build. For downgrade restore the untouched pre-upgrade copy in the previous installation. The preview build uses independent app storage so testing cannot overwrite the original ledger.

## 1.2 offline forecasting

[learning.ts](src/learning.ts) reads the current snapshot when Insights opens. It uses the same signed cent allocations as the ledger. No service, model download, background training, separate profile or database migration is needed. A restore, edit, deletion or currency change refreshes the inputs. Photos and OCR text are never model features.

The reference estimate remains the three-month mean in domain.ts. For each category, fit a ridge regression of net cents on month index over up to 12 consecutive completed months, with an unpenalised intercept and slope penalty of one. The open month is skipped, so the prediction is two steps past the last training observation. Cap the fitted value at 1.5 times the historical peak and floor it at zero. Starting with three training months, compare earlier two-step forecasts against actuals. If the model passes F17, weight it by relative absolute error reduction, capped at 85% and by available history. Gaps interrupt training.

Estimate uncertainty by replaying the complete rule on earlier prefixes of length two or more. For each category and the summed forecast, use the 80th percentile of absolute errors with a 5% minimum margin. Require three historical errors and clamp lower bounds at zero. These are descriptive ranges with no guaranteed coverage. Trend labels compare the latest three completed months and require a monotone change above 10% to show rising or falling.

The most frequent 90-day merchant requires three purchases. Repeats use the median gap between the last three to six distinct purchase dates, tolerate 25% or one day of variation and discard stale patterns. Calendar repeats preserve the day where possible. Item costs are typical recorded line prices before receipt-level adjustments. Budget pace blends the previous three available months within the last quarter with current daily spend, moving to this month’s pace by day 14 when records exist. Dining or Shopping at least 25% above its three-month median triggers a review suggestion. Predictions and savings controls do not alter stored balances.
