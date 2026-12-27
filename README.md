# Folio

## Folio Cloud 1.4 · Android public beta

[Android beta](https://folio-cloud-android.vigneshwaran-vicky18.chatgpt.site/) · [Play release checklist](PLAY.md) · [Test evidence](VERIFICATION.md)

Share the [beta download page](https://folio-cloud-android.vigneshwaran-vicky18.chatgpt.site/) with testers. Keep your own password and old invitation private. The beta uses a test certificate and is distributed outside Google Play. Use sample data.

Tap **Create an account**. Choose a username and a unique password of at least 12 characters. Each person has a separate cloud ledger. No invitation or email is required. Keep credentials in a password manager because there is no email reset. Existing Folio Cloud users can sign in with the same account. Do not re-import records already in Cloud. The beta installs separately from earlier versions. Unlock Android first and sign in again after a cold start.

OCR and forecasts run on the phone. Cloud reads and saves require internet. Settings → Refresh cloud records pulls updates. Settings → Erase cloud data preserves your login. Settings → Delete account requires your password and permanently removes the login and ledger. Each account can store up to 24 MiB of data subject to shared capacity.

**Transfer safely.** In the old app, use Settings → Back up with images. Keep that app installed. In Cloud, sign in to an empty account, choose Settings → Restore backup, select the private JSON and confirm replacement. Sign out, sign back in and compare totals, items, photos and budgets. Only then consider removing the old installation and temporary export. Gallery originals, selected exports and camera or OS temporary files can still take space. Uninstalling Cloud does not close the account or erase its records. Erase cloud data clears the ledger for all devices.

**Deployment.** Apply [the SQL migrations](supabase/migrations) in order to an isolated Supabase project. Keep folio_private unexposed. The registration trigger affects every Auth user in this project. Deploy [folio-account](supabase/functions/folio-account/index.ts) with gateway JWT verification disabled for this function only. It handles public registration and verifies the caller’s session and password before self-deletion. Never include the service key or a signing key in an app.

Set VITE_FOLIO_PROJECT and VITE_FOLIO_PUBLISHABLE_KEY in ignored .env.local before npm run sync. Build with JDK 21 and Android SDK 36 using cd android && ./gradlew :app:assembleCloud :app:bundlePlay. The original release variant is local-only. Use the Play variant for distribution and read [PLAY.md](PLAY.md) before signing.

**Limits.** No automatic paid upgrades are required by the code. Free projects have database and traffic quotas and can pause after inactivity. Photos count against database capacity. Keep private independent backups. Large restores need enough RAM and a single request within the host limits. The preview is for testing. The hosted API was tested with synthetic records. Physical phone qualification and production signing remain open.

## Local editions and their original requirements

**1.2.0 Android AI preview** · [Offline forecast verified on Android 15](VERIFICATION.md) · Physical device qualification and production signing pending

[Agent handbook](AGENT.md) · [Project steering](STEERING.md) · [Architecture](ARCHITECTURE.md) · [Verification report](VERIFICATION.md)

A personal receipt scanner and spending tracker. The Android and iOS apps use Capacitor 7, React and TypeScript with a local IndexedDB backend. OCR runs in a worker using bundled Tesseract.js, WASM and English language data. No hosted APIs, subscriptions or keys are needed to use the installed app.

[Product specification](SPEC.md) · [Design reference](DESIGN.md) · [Test strategy and evidence](TESTING.md) · [Decisions](DECISIONS.md)

<img src="reference/home.png" width="245" alt="Monthly home dashboard"> <img src="reference/capture.png" width="245" alt="Scan options"> <img src="reference/review.png" width="245" alt="Review before saving">

## Android setup and offline operation

For evaluation, install a verified Folio debug APK from this project on Android 7 or newer with a current System WebView. Tap the file in Downloads, allow that source temporarily if prompted, then tap Install and revoke the permission. Open Scan and choose a camera or library image. Back up before changing builds or uninstalling. A different signing certificate requires reinstalling. Never use a debug build for sensitive financial records.

The phone is the backend. It runs the bundled English LSTM model and stores your ledger locally. No computer, cloud account, server, API key or internet connection is required after installation. Online synchronization is outside this version. A hosted free tier would add quotas, identity management, access controls and a second copy of private receipts. Transfer between devices with a private JSON backup instead.

## Testing Folio AI Preview on Android

Install the signed preview APK alongside Folio and Folio Preview. The separate app ID app.folio.ledger.preview.ai starts with empty local storage. Keep the original installed. Use synthetic data for evaluation. If transferring a test ledger, export **Back up with images** from the old build, then **Restore backup** inside Folio AI Preview. Restore replaces data only in the destination app. Keep an untouched original because older builds reject new item fields.

Enable an Android PIN, pattern or password. Tap **Unlock Folio** and use the system prompt. Folio locks on pause, including trips to the camera, gallery or share sheet. Unlock again to continue. Anyone able to confirm this Android profile's credential has full ledger access. Browser and iOS builds do not include this gate. Local data and backups have no additional app encryption.

## Try it
Open Scan, choose a photo or use the camera. Include the entire printed receipt and use even light. Verify every field, especially whether it is a refund and whether the date and total are correct. Save, then open the row to correct or delete it. The header selector changes the reported currency. Tap the month name to return to this month. Set a budget for the displayed month or use Settings to back up all currencies.

Review **Products** below the amount. Tap a line to edit its name, price or category, then **Apply product**. Add missed lines or remove false matches. Check any difference against the photo. Excess charges go to the receipt category, and discounts reduce shares proportionally. Only **Save receipt** commits changes. Search by product under **Receipts**. Tapping a category shows each receipt’s share. Open **Insights** for next month’s estimate. The estimate uses the selected currency and the actual current date even when browsing past months.

## Offline forecasts

<img src="reference/forecast.png" width="310" alt="Synthetic forecast with a learned grocery trend and steady dining estimate">

- The first estimate uses spending so far. Up to three recent full months then supply an average. With six consecutive completed months of receipts, Folio tests a trend model against the average for each category. A Hybrid label means the trend improved past estimates and now contributes to that category.
- Open **How Folio estimates** for details. The ranges reflect past errors. Missing receipts, holidays and unusual bills can move actual spending well outside them.
- Set this month’s budget to see a projected month-end total and a possible crossing date. Shopping patterns highlight frequent stores and repeat purchases. A review notice flags unusually high spending without deciding what you need.
- In **Explore savings**, choose a category and a percentage to see the effect on next month’s plan. Scenarios never change saved receipts or budgets. All learning runs on this device with no paid service or network access.

The ledger is local to one app installation or browser origin. No sync occurs between devices. Use Back up with images, store the plaintext file privately, then Restore backup on the destination. Restore replaces the entire ledger. CSV is for reporting. Uninstalling, clearing storage, device loss and browser eviction can destroy unexported records. This is not a secure archive. Native sharing and OS backups can leave copies outside the app.

## Build
Use Node 24 and npm with the committed lockfile. Installation and native builds download dependencies. Only the installed application is designed for disconnected use. Serve the browser preview over HTTP. Camera access in mobile browsers may require HTTPS.

```sh
npm ci
npm run dev
```

Run `npm run sync` after any web change to build, type-check, copy local OCR assets and refresh both native shells. The generated dist and native web directories are ignored. Run `node icons.mjs` to regenerate launcher and splash assets after changing public/icon.svg.

### Android
Use JDK 21, Android SDK platform 35, build-tools 35.0.0 and platform-tools. Set ANDROID_HOME and JAVA_HOME. SDK installation requires Google's terms. The wrapper resolves Gradle.

```sh
npm run sync
cd android
./gradlew :app:assembleDebug :app:assembleRelease :app:bundleRelease
cd ..
npm run check-apk -- --release
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

The debug key belongs to the build machine. Switching keys requires a backup before uninstalling. Debug builds are for evaluation. For distribution configure a private signing key outside Git, verify current Play target SDK requirements and use Android Studio's signed bundle workflow.

For a separate evaluation installation run `cd android && ./gradlew :app:assembleAiPreview` after sync. From the repository root verify it with `npm run check-apk -- android/app/build/outputs/apk/aiPreview/app-aiPreview.apk --ai-preview`. This non-debuggable variant uses the build machine’s test signing key.

### iOS
On a Mac with current Xcode and Swift Package Manager run `npm run sync` and `npx cap open ios`. Let Xcode resolve packages. Choose the App scheme and simulator or select a signing team and unique bundle ID for hardware. To check compilation without device signing run

```sh
xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

Inspect camera and library usage descriptions, privacy manifest and archive validation before signing. No iOS binary is included. Public distribution may require paid developer accounts.

## Code map
- src/domain.ts defines spending, parsing, validation, date rules and CSV.
- src/storage.ts owns transactional persistence and revision checks.
- src/device.ts handles native capture, image compression, worker lifecycle and export.
- src/main.tsx and src/style.css implement the app and layout.
- assets.mjs and notices.mjs package the local model and third-party notices.
- tests contains domain, browser, fault injection and APK parity checks.

Run `npm test` for fast checks. See TESTING.md for the full suite and outstanding release gates.

## Maintaining this project

The browser regression checks initial product editor focus, both input values, and item creation and removal.

Version 1.2 adds local regression, comparison against previous months, uncertainty ranges, recurring purchases, budget pace and savings scenarios. Version 1.1 adds Android screen-lock confirmation, grouped item review, reconciled category spending, offline forecasts and accessible pickers. The feature branch remains separate until owner approval. Version 1.0.1 improves receipt parsing, backup safety, camera recovery, export privacy, keyboard focus and narrow layouts. Android 15 emulator startup in airplane mode and hosted browser regressions passed on revision 992b529. iOS and physical-device qualification remain open. Added comprehensive domain, browser, native bridge and packaging checks. See [release evidence](VERIFICATION.md) for pass results and remaining device checks. Update this summary and [the work record](AGENT.md) with each change. Edit the canonical [architecture](ARCHITECTURE.md) and [specification](SPEC.md) as needed, then run `npm run docs` and `npm run docs:check`. The test command checks both embedded documents and local documentation links. The introductory guide above this section is maintained by hand.

<!-- GENERATED: edit ARCHITECTURE.md and SPEC.md, then run npm run docs -->

## Application architecture

### Public accounts 1.4

The configured app normalizes usernames to internal aliases under folio.invalid. A server-only RPC reserves a random, short-lived registration proof subject to a global limit of 120 attempts per hour. The edge function uses the admin API to provision each new identity. An Auth trigger consumes the proof once and removes it from metadata. Public clients cannot reserve a proof. Deletion checks the bearer token with Auth, reauthenticates the current account with its password and compares both IDs before deleting through the admin API. Ledger and photo foreign keys cascade. No client-supplied ID selects the account.

The database caps growing metadata and photo writes. These safeguards reduce storage pressure but do not replace bot mitigation, usage monitoring or capacity planning. Photo retention, user exports and automatic system logs must be disclosed before distribution.

### Android Cloud edition (1.3)

The native LedgerAccess.ready response selects Cloud for app.folio.ledger.beta.cloud and app.folio.ledger.play.cloud after the device credential succeeds. Only local builds dynamically load storage.ts. CloudLogin and CloudLedger use HTTPS Auth and PostgREST with a publishable key and a memory-only session. No shared admin credential, analytics, offline queue or persistent session. Fetch bypasses the HTTP cache. Review and exports fetch binary JPEG records separately via base64. Authenticated, invoker-only RPCs run with a fixed search path and row policies on both private tables. The server selects the owner from auth.uid(). An insert race or stale revision fails with HTTP 409. A single transaction replaces metadata, preserves referenced photos and deletes removed photos. This avoids sending every JPEG on each edit. Server checks cover structure, references and image boundaries. The client validates the full v1 contract. The project operator can access records. There is no end-to-end encryption.

The remaining sections describe the original local edition except where shared logic is indicated.

Folio runs on one device. Capacitor packages the same production web bundle in an Android WebView and an iOS WKWebView. Each installation owns its own ledger. The browser preview has separate origin-scoped storage. No remote service participates in scanning, editing or reporting.

### Runtime boundaries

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

### Components and ownership

|Component|Responsibility|Contract|
|---|---|---|
|[main.tsx](src/main.tsx) and [style.css](src/style.css)|Navigation, month and currency, forms, dialog focus, errors and reports|Only successful writes update the visible ledger. Closing a dirty form asks before discarding.|
|[device.ts](src/device.ts)|Camera and library bridge, image sizing, worker, sharing and browser downloads|Accept one image, return a JPEG preview and OCR text. Terminate the worker and revoke temporary URLs.|
|[domain.ts](src/domain.ts)|Parsing, monetary arithmetic, month selection, duplicate detection, CSV and schema validation|Pure transformations over typed entries and a versioned vault. No device I/O.|
|[storage.ts](src/storage.ts)|IndexedDB setup, read and atomic save|Reject stale revisions. Never replace unreadable data with an empty ledger automatically.|
|[assets.mjs](assets.mjs) and [notices.mjs](notices.mjs)|Stage the worker, engine, language data and third-party notices|Use installed packages from the lockfile. The .bin language asset retains its gzip bytes through Android packaging.|
|[Android](android/) and [iOS](ios/)|Native lifecycle, permissions, assets and plugins|Keep app ID app.folio.ledger and the origin stable across upgrades. Validate permission descriptions and signing independently.|

### Scan and save sequence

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

### Data lifecycle

- Database version 1 opens the folio database, ledger object store, key 1. The stored envelope contains a revision and the vault. Revision is local concurrency metadata and is excluded from backup files.
- The vault stores its schema version, report currency, entries and budget map. Images and extracted text live with entries. A manual record may have empty image and text fields.
- The app validates a proposed snapshot, reads the current revision in the same read-write transaction and commits only on a match. It waits for transaction completion before displaying success. This design makes whole-ledger backup straightforward but increases memory and write cost as images accumulate.
- Reports filter by civil month and ISO currency, then sum signed cents. Category amounts, remaining budget and comparison with the preceding calendar month derive from the same records. They are recalculated after edits and never stored as independent balances.
- CSV is a reporting format. Versioned JSON is the complete transfer format. On import, validation and user confirmation precede replacement. User-selected export destinations may keep copies. No server can recover an erased vault.

### Build and release path

Install dependencies from package-lock.json. Run npm run sync to stage local assets, check types, bundle with Vite and refresh both native projects. Build Android with Gradle and iOS with Xcode and Swift Package Manager. Run npm run check-apk after building Android to compare every production asset in the APK and iOS project with dist. The comparison covers file contents. Hardware tests must also verify execution, permissions and OS behavior.

Review [testing](TESTING.md), [verification](VERIFICATION.md) and [trade-offs](DECISIONS.md) before release. Separate private signing material from source. No background analytics, server keys or hosted OCR endpoint are required.

### Release 1.0.1 hardening

- The Camera bridge returns a size-constrained JPEG data URL for both camera and photo library. Android can deliver the result after recreating the app. Handle it only while idle so a restored image cannot overwrite a live form. The 20 MiB limit is checked on the blob reaching Folio, after native conversion or before browser decoding. Release builds and debug builds disable Capacitor bridge logging.
- Charge selection considers adjacent values, a standalone price on the next line and the currency of the chosen charge. It ignores unrelated dates, reversals and payment metadata where detectable. Ambiguous amounts stay editable. Some receipt layouts still require manual correction.
- A restore checks every embedded JPEG before prompting for replacement. Canceling during validation invalidates the pending result. Failed persistence settles both the request and the IndexedDB transaction before returning control to the user.
- Native exports use a dedicated cache folder. Failed or canceled exports request immediate cleanup. Successful Android shares retain a readable copy for ten minutes so a receiving app can open it. Cleanup runs on a timer and again at launch for expired files. Timers can be suspended and OS cache cleanup is best effort. Successful iOS shares request immediate cleanup. Erasing the ledger also requests removal of cached exports. Copies outside Folio remain under the recipient's control.
- The compact layout respects landscape cutouts and adapts to large type and a short viewport. Dismissing a dialog restores keyboard focus to its opener when available. Both native shells permit zoom.

### Android session and item reporting

MainActivity covers the WebView before first draw and hides it on pause. The LedgerAccess bridge holds initial read permission until Android returns a successful credential result for the pending request. Writes and exports recheck live authorization. The native window uses FLAG_SECURE. Session state stays in memory and a paused draft stays mounted. The lock protects ordinary interactive access. It does not protect exported files, compromised devices or other people with the same device credential.

The v1 entry extension stores reviewed items alongside the original OCR text. Old entries are unchanged until reviewed and saved. Reports derive signed category shares in domain.ts and keep the actual charge authoritative. Forecasts use those same shares. A user can restore a prior v1 backup into this build. For downgrade restore the untouched pre-upgrade copy in the previous installation. The preview build uses independent app storage so testing cannot overwrite the original ledger.

### 1.2 offline forecasting

[learning.ts](src/learning.ts) reads the current snapshot when Insights opens. It uses the same signed cent allocations as the ledger. No service, model download, background training, separate profile or database migration is needed. A restore, edit, deletion or currency change refreshes the inputs. Photos and OCR text are never model features.

The reference estimate remains the three-month mean in domain.ts. For each category, fit a ridge regression of net cents on month index over up to 12 consecutive completed months, with an unpenalised intercept and slope penalty of one. The open month is skipped, so the prediction is two steps past the last training observation. Cap the fitted value at 1.5 times the historical peak and floor it at zero. Starting with three training months, compare earlier two-step forecasts against actuals. If the model passes F17, weight it by relative absolute error reduction, capped at 85% and by available history. Gaps interrupt training.

Estimate uncertainty by replaying the complete rule on earlier prefixes of length two or more. For each category and the summed forecast, use the 80th percentile of absolute errors with a 5% minimum margin. Require three historical errors and clamp lower bounds at zero. These are descriptive ranges with no guaranteed coverage. Trend labels compare the latest three completed months and require a monotone change above 10% to show rising or falling.

The most frequent 90-day merchant requires three purchases. Repeats use the median gap between the last three to six distinct purchase dates, tolerate 25% or one day of variation and discard stale patterns. Calendar repeats preserve the day where possible. Item costs are typical recorded line prices before receipt-level adjustments. Budget pace blends the previous three available months within the last quarter with current daily spend, moving to this month’s pace by day 14 when records exist. Dining or Shopping at least 25% above its three-month median triggers a review suggestion. Predictions and savings controls do not alter stored balances.

## Folio • Product and engineering specification

### Hosted onboarding 1.4

F23. Every user can register without an invitation. Keep usernames case insensitive, 3–32 Latin letters, digits or underscores, with passwords of at least 12 characters and up to 72 UTF-8 bytes. Require matching password confirmation. Never share records across accounts. Existing cloud accounts remain valid.

F24. Self-deletion requires an active session and current password, a clear explanation of the consequences and explicit confirmation. The server takes the user ID from the authenticated session. Deletion cascades to photos and ledger rows. A public web path must work without the app.

F25. Refuse oversized saves atomically with a visible message. Limit growing records to 24 MiB per account and guard capacity at 400 MiB database size. Recheck the host limits before distribution.

### Cloud extension 1.3 · Android

F21. Require device unlock and a confirmed cloud account. Use server-only persistence for the ledger, products, budgets, report currency, OCR text and saved photos. No silent fallback to local writes. Close the session on sign-out. Do not claim an interrupted save succeeded. Guard against stale writes across devices and isolate all rows by account.

F22. Keep the existing JSON format. Check photos and obtain confirmation before replacing cloud records. Preserve the original installation. On reconnect verify totals and original photos by signing in again. Permit manual refresh, full export and account-scoped erase. Network access is required for sign-in, refreshing, loading original photos and saving. The local baseline below continues to govern offline builds and shared business rules.
Version 1.2 | Baseline for Android and iOS | Personal expense tracking

### 1. Product contract
Folio answers “What did I pay, where did it go, and how much is left this month?” A shopper can photograph a receipt without connectivity, correct the suggested charge and find it later. Someone tracking cash can log the same information without a photo. A budget-conscious user can reconcile one calendar month against the original images and export a portable copy. Each installation belongs to one person. No hosted sign-in, tracking, advertising, model endpoint, server lease, purchase or subscription. The device supplies storage and compute. Developer accounts, hardware and store distribution have separate costs.

This file governs business rules and acceptance. DESIGN.md governs interaction and appearance. Changes affecting money, privacy or stored data require updating these contracts, adding regression coverage and documenting compatibility before release. README covers reproducible builds. Verification records must distinguish targets from measured results.

#### Boundaries
- First release targets Android 7+ and iOS 14+ with current WebView, English interface and printed English receipts. Test current and oldest supported OS before distribution. Browser build is a same-origin test and desktop companion with independent storage.
- One receipt represents one transaction with a fallback category and optional item categories. Total includes tax, tip and discounts already printed. Do not add tax twice. Mixed purchases support editable product lines. No inventory, bank links, automatic exchange rates, shared accounts, cloud recovery, PDF ingestion, handwriting guarantee or tax advice.
- Support USD, EUR, GBP, INR, CAD and AUD in hundredths. Default USD, explicitly visible and changeable. Reports and budgets must never sum different currencies. No automatic conversion or relabeling historical records.
- Priorities P0 protect money and data, P1 complete the daily experience. Both block general release. Where a field cannot be inferred, a human resolves it.

### 2. Journeys and acceptance criteria
|ID|Requirement and test oracle|
|---|---|
|F01 P0|After Android unlock, a new installation opens current local month with zero spend, no fictional purchases, a visible scan control and guidance. Relaunch keeps saved records and selected currency.|
|F02 P0|Scan opens camera, image picker and manual choices. Request camera access only on action. Dismissal writes nothing. Denial or unreadable file leaves a usable alternative. Provide directions for flat, evenly lit, fully visible paper.|
|F03 P0|For a supported image, correct orientation via platform decode, constrain dimensions, store compressed preview, run bundled English OCR off main thread. Show progress and allow cancellation. No external requests. Empty output or recognition failure permits manual completion.|
|F04 P0|Review shows image, editable merchant, amount, purchase date, currency, purchase/refund, category and optional notes. Expose extracted text when present. Identify fallback values and warn about estimates. Save only on explicit confirmation. Back discards unsaved work after confirmation for edits.|
|F05 P0|Reject blank merchant, invalid dates, zero, negative input, excessive precision and out-of-range amounts. Show actionable errors. Double tap yields one commit. Match normalized merchant, amount, type, date and currency to flag likely duplicates. Allow intentional repeat only after confirmation.|
|F06 P0|Ledger lists newest purchase dates first, scopes to active month and currency and supports case-insensitive merchant, product or notes search combined with category filter. Open any row to inspect or edit. Changing date or currency moves the entry. Confirm deletion and remove image with record.|
|F07 P0|Overview shows net spend, monthly budget status, category mix and recent records. Navigate December to January and back. Entries dated on month boundaries must stay on their local civil dates regardless of time zone.|
|F08 P1|Insights gives category amounts, transaction count, purchase and refund totals and prior month comparison. Charts have numeric equivalents. Refunds reduce net amounts even across months using refund date.|
|F09 P1|Set, change or remove a positive budget for one month and currency. Equality leaves zero. Overspending states excess clearly. Negative net may increase remaining funds. No rollover.|
|F10 P1|Export all transactions to UTF-8 CSV with currency and signed decimal amount. Quote cells and prevent spreadsheet formula execution. Full versioned JSON backup includes images, preferences and budgets. Restore validates before explicit replacement. Invalid files leave prior data intact.|
|F11 P0|Privacy controls explain local persistence, backup sensitivity and deletion. Explicit confirmation for clearing the vault. No background sync. Storage errors must not announce success.|
|F12 P1|Touch, keyboard and assistive technology users can complete core flows. Scrolling forms keep controls reachable with keyboard and safe areas. Test large text, contrast, focus and reduced motion.|
|F13 P0|Android blocks ledger reads on launch until system confirmation. Cancel, unavailable credential or denial leaves the native lock visible. Pause hides private content and revokes permission for new writes and exports. Unlock preserves review drafts.|
|F14 P0|Extract named product lines ending in positive decimal prices, ignoring tender, totals and taxes. Suggest categories locally, prefer the latest saved matching name, and use Other for unknowns. Show grouped editable prices, group sums and a reconciliation notice. Permit manual add, correction, deletion and saving with no products.|
|F15 P1|Insights estimates next calendar month by category for the selected currency. Start with average net category spend for the last three complete months or since the first recorded month if later. Include intervening empty months as zero. Round to cents, omit nonpositive forecasts and sum displayed amounts. If there are no recent complete months with entries, label current spending as provisional. Never create transactions from predictions.|
|F16 P1|Category and currency selectors show a touch sheet with a visible selection and keyboard support. Escape and Android Back close the sheet before the parent form. Older engines retain a native selector.|
|F17 P1|Fit a local trend per category after six consecutive completed months with receipts and at least four positive category months. Require more than 10% improvement over the average on earlier forecasts to blend the model. Exclude future dates and other currencies. Recompute from saved receipts after changes.|
|F18 P1|Display rising, falling, steady or variable trends after three consecutive completed months. Show the estimated range for the total and each forecast category when six months are available. Explain uncertainty and the model in ordinary language.|
|F19 P1|Show common merchants, likely recurring dates and typical line costs. Require three separate purchase days for recurrence. Ignore returns for frequency. Never add repeat estimates a second time to the total.|
|F20 P1|Estimate the first day net spending may exceed this month’s limit. Flag unusually high Dining or Shopping spending for review. Support 5%, 10%, 15% and 20% savings scenarios with recalculated category and total amounts. Do not write scenario data to the ledger.|

### 3. Domain rules and examples
Input is an unsigned string with optional decimal point or comma and up to two fractional digits. Manual input omits thousands separators. Store 1 through 99,999,999,999 cents. Use integer arithmetic for sums. A purchase contributes positive cents and a refund contributes negative cents. Group by YYYY-MM of a validated YYYY-MM-DD local date. Default missing date to device today. A missing category becomes Other. Use fixed categories Groceries, Dining, Transport, Shopping, Bills, Health, Travel, Other. Category suggestions are editable heuristics.

For April USD purchases 18.25 and 6.75, a 5.00 refund and a EUR 9 purchase, April USD net is 20.00. A USD 19 limit yields 1 over. Moving the refund to May yields April 25 and May −5. Removing the USD limit must leave EUR untouched. Category bar lengths represent positive net categories relative to positive net total, with negative values reported numerically. No division by zero.

#### Mixed basket reconciliation
Products 1.20 Groceries and 2.40 Health make 3.60. If the receipt says 3.75, allocate the remaining 0.15 to the receipt category. For a paid total of 3.30 the shares become 1.10 and 2.20. Round cumulative proportional amounts to the nearest cent before differencing. Never change original line prices. Reverse signs for refunds. Category drill-down shows the allocated share, while the full ledger, budget and receipt CSV count the actual charge once. The difference can reflect OCR errors, tax, discounts or missing products. Verify it before saving.

#### Recognition pipeline
1. Accept one decodable image. Reject files above 20 MiB before processing. Use platform photo conversion where available. Do not persist original EXIF. Keep a resized JPEG for verification. Treat OCR text as untrusted plain text.
2. Load bundled Tesseract worker, WASM and English data locally. Prefer a printed grand total, total due or amount paid over subtotal, change, tender, tax and line items. Normalize common US and European currency punctuation. Never silently infer a charge from a random large number. Leave amount blank when no suitable label exists.
3. Suggest merchant from early alphabetic lines, parse ISO or US numeric dates and explicit currency markers. Dollar sign alone is ambiguous. Preserve selected dollar currency where possible. Ambiguous dates, tips added by hand, split tender, discounts and blurred totals need review. No invented confidence percentages.
4. No write during processing. Cancellation invalidates pending results. Recognition errors carry forward a usable image if available. A correction changes structured values while retaining the source for comparison.

### 4. Architecture and persistence
Capacitor packages the same typed React UI and local domain backend into two native shells. IndexedDB is the transactional database inside the app origin. A dedicated worker runs OCR. The backend exposes local functions with no public listener or credentials. This avoids LAN setup and recurring compute charges. Preserve bundle identifier, origin and database name on upgrade.

|Entity|Fields and invariants|
|---|---|
|Vault v1|version 1, currency, budgets keyed YYYY-MM/CURRENCY, entries array. Unique IDs. One atomic snapshot per mutation.|
|Entry|id, merchant 1–100 trimmed characters, date, cents, currency, kind purchase or refund, category, notes up to 500 characters, image JPEG data URL or empty, text up to 12000 characters. Optional items array of at most 200 lines, each with a nonblank name up to 100 characters, positive integer cents and category.|
|Budget|positive integer cents under the same ceiling. Missing key disables tracking.|
|Draft|memory only. Capture cancellation, process termination or discarded edits cannot alter a committed record.|

Read on boot. Validate imported schema, types, dates, enumerations, limits, unique IDs and image envelope. Reject unknown versions. Persist inside one read-write transaction and publish state after commit. Prevent stale writers from overwriting newer snapshots. On failure show error and retain last committed data. Migrations must read old version fixtures, write atomically and reject unsupported newer formats. Keep original backup before downgrade. Snapshot storage trades simplicity for write cost. Benchmark image-heavy collections before growing beyond personal use. Move images to a separate object store in a future migration if targets fail.

#### Privacy and abuse cases
Android requires the device credential to open Folio and resume a paused session. Anyone who can authenticate on that Android profile can access its entire ledger. Browser and iOS builds rely on the device sandbox and OS lock. The app does not separately encrypt IndexedDB. OS backups and user-selected export destinations may copy data. Disable Android app backup. Do not log amounts, paths, images or OCR content. Bundle fonts, icons, worker and model. Treat imported markup as text. Reject malformed files before commit. A backup is plaintext. Advise private storage and periodic backup before uninstall, device changes or clearing browser data. Deletion removes app records and cannot retract exported copies or guarantee physical erasure. No remote analytics or crash reporting.

### 5. Delivery and quality plan
1. Baseline product rules and design, then implement domain tests, persistence, UI and platform bridges. Review each change against F01–F20. Keep a locked dependency tree and inspect third-party licenses and advisories.
2. CI gate for each change runs clean install, type check, domain tests and production bundle. Browser integration exercises real OCR with a generated fixture, correction, reload, search, budgets, export, restore and deletion. Add failure cases for malformed backup, duplicate and quota errors. Use synthetic data only.
3. Native gate runs clean Android debug and release builds and iOS simulator and signed device builds. Verify cold launch in airplane mode before any connected launch, permissions denied then re-enabled, HEIC imports, landscape, interruption, camera memory recovery, hardware Back, file sharing, storage pressure and upgrade persistence. Verify VoiceOver and TalkBack on 320–430 CSS px widths at 200% text. Test latest OS and minimum versions. Confirm no app egress with traffic inspection.
4. Targets on representative midrange phones are usable home in 2 seconds, save under 500 ms for 200 receipts, OCR under 12 seconds at p95. Evaluate at least 100 consented printed receipts across target currencies with manually checked ground truth. Target 90% exact total on clear supported prints. Record missing and wrong predictions separately. No accuracy claim until measured.
5. Release owner signs off test evidence, store privacy disclosures, icon, screenshots, version bump and signing. Block release for data loss, privacy leaks, incorrect arithmetic, broken capture or critical accessibility defects. Stage rollout, collect voluntary redacted reports, halt on regression, reproduce with synthetic receipts and ship a compatible fix. Never rollback by deleting user storage.
