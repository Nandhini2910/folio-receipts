# Folio • Product and engineering specification

## Hosted onboarding 1.4

F23. Every user can register without an invitation. Keep usernames case insensitive, 3–32 Latin letters, digits or underscores, with passwords of at least 12 characters and up to 72 UTF-8 bytes. Require matching password confirmation. Never share records across accounts. Existing cloud accounts remain valid.

F24. Self-deletion requires an active session and current password, a clear explanation of the consequences and explicit confirmation. The server takes the user ID from the authenticated session. Deletion cascades to photos and ledger rows. A public web path must work without the app.

F25. Refuse oversized saves atomically with a visible message. Limit growing records to 24 MiB per account and guard capacity at 400 MiB database size. Recheck the host limits before distribution.

## Cloud extension 1.3 · Android

F21. Require device unlock and a confirmed cloud account. Use server-only persistence for the ledger, products, budgets, report currency, OCR text and saved photos. No silent fallback to local writes. Close the session on sign-out. Do not claim an interrupted save succeeded. Guard against stale writes across devices and isolate all rows by account.

F22. Keep the existing JSON format. Check photos and obtain confirmation before replacing cloud records. Preserve the original installation. On reconnect verify totals and original photos by signing in again. Permit manual refresh, full export and account-scoped erase. Network access is required for sign-in, refreshing, loading original photos and saving. The local baseline below continues to govern offline builds and shared business rules.
Version 1.2 | Baseline for Android and iOS | Personal expense tracking

## 1. Product contract
Folio answers “What did I pay, where did it go, and how much is left this month?” A shopper can photograph a receipt without connectivity, correct the suggested charge and find it later. Someone tracking cash can log the same information without a photo. A budget-conscious user can reconcile one calendar month against the original images and export a portable copy. Each installation belongs to one person. No hosted sign-in, tracking, advertising, model endpoint, server lease, purchase or subscription. The device supplies storage and compute. Developer accounts, hardware and store distribution have separate costs.

This file governs business rules and acceptance. DESIGN.md governs interaction and appearance. Changes affecting money, privacy or stored data require updating these contracts, adding regression coverage and documenting compatibility before release. README covers reproducible builds. Verification records must distinguish targets from measured results.

### Boundaries
- First release targets Android 7+ and iOS 14+ with current WebView, English interface and printed English receipts. Test current and oldest supported OS before distribution. Browser build is a same-origin test and desktop companion with independent storage.
- One receipt represents one transaction with a fallback category and optional item categories. Total includes tax, tip and discounts already printed. Do not add tax twice. Mixed purchases support editable product lines. No inventory, bank links, automatic exchange rates, shared accounts, cloud recovery, PDF ingestion, handwriting guarantee or tax advice.
- Support USD, EUR, GBP, INR, CAD and AUD in hundredths. Default USD, explicitly visible and changeable. Reports and budgets must never sum different currencies. No automatic conversion or relabeling historical records.
- Priorities P0 protect money and data, P1 complete the daily experience. Both block general release. Where a field cannot be inferred, a human resolves it.

## 2. Journeys and acceptance criteria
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

## 3. Domain rules and examples
Input is an unsigned string with optional decimal point or comma and up to two fractional digits. Manual input omits thousands separators. Store 1 through 99,999,999,999 cents. Use integer arithmetic for sums. A purchase contributes positive cents and a refund contributes negative cents. Group by YYYY-MM of a validated YYYY-MM-DD local date. Default missing date to device today. A missing category becomes Other. Use fixed categories Groceries, Dining, Transport, Shopping, Bills, Health, Travel, Other. Category suggestions are editable heuristics.

For April USD purchases 18.25 and 6.75, a 5.00 refund and a EUR 9 purchase, April USD net is 20.00. A USD 19 limit yields 1 over. Moving the refund to May yields April 25 and May −5. Removing the USD limit must leave EUR untouched. Category bar lengths represent positive net categories relative to positive net total, with negative values reported numerically. No division by zero.

### Mixed basket reconciliation
Products 1.20 Groceries and 2.40 Health make 3.60. If the receipt says 3.75, allocate the remaining 0.15 to the receipt category. For a paid total of 3.30 the shares become 1.10 and 2.20. Round cumulative proportional amounts to the nearest cent before differencing. Never change original line prices. Reverse signs for refunds. Category drill-down shows the allocated share, while the full ledger, budget and receipt CSV count the actual charge once. The difference can reflect OCR errors, tax, discounts or missing products. Verify it before saving.

### Recognition pipeline
1. Accept one decodable image. Reject files above 20 MiB before processing. Use platform photo conversion where available. Do not persist original EXIF. Keep a resized JPEG for verification. Treat OCR text as untrusted plain text.
2. Load bundled Tesseract worker, WASM and English data locally. Prefer a printed grand total, total due or amount paid over subtotal, change, tender, tax and line items. Normalize common US and European currency punctuation. Never silently infer a charge from a random large number. Leave amount blank when no suitable label exists.
3. Suggest merchant from early alphabetic lines, parse ISO or US numeric dates and explicit currency markers. Dollar sign alone is ambiguous. Preserve selected dollar currency where possible. Ambiguous dates, tips added by hand, split tender, discounts and blurred totals need review. No invented confidence percentages.
4. No write during processing. Cancellation invalidates pending results. Recognition errors carry forward a usable image if available. A correction changes structured values while retaining the source for comparison.

## 4. Architecture and persistence
Capacitor packages the same typed React UI and local domain backend into two native shells. IndexedDB is the transactional database inside the app origin. A dedicated worker runs OCR. The backend exposes local functions with no public listener or credentials. This avoids LAN setup and recurring compute charges. Preserve bundle identifier, origin and database name on upgrade.

|Entity|Fields and invariants|
|---|---|
|Vault v1|version 1, currency, budgets keyed YYYY-MM/CURRENCY, entries array. Unique IDs. One atomic snapshot per mutation.|
|Entry|id, merchant 1–100 trimmed characters, date, cents, currency, kind purchase or refund, category, notes up to 500 characters, image JPEG data URL or empty, text up to 12000 characters. Optional items array of at most 200 lines, each with a nonblank name up to 100 characters, positive integer cents and category.|
|Budget|positive integer cents under the same ceiling. Missing key disables tracking.|
|Draft|memory only. Capture cancellation, process termination or discarded edits cannot alter a committed record.|

Read on boot. Validate imported schema, types, dates, enumerations, limits, unique IDs and image envelope. Reject unknown versions. Persist inside one read-write transaction and publish state after commit. Prevent stale writers from overwriting newer snapshots. On failure show error and retain last committed data. Migrations must read old version fixtures, write atomically and reject unsupported newer formats. Keep original backup before downgrade. Snapshot storage trades simplicity for write cost. Benchmark image-heavy collections before growing beyond personal use. Move images to a separate object store in a future migration if targets fail.

### Privacy and abuse cases
Android requires the device credential to open Folio and resume a paused session. Anyone who can authenticate on that Android profile can access its entire ledger. Browser and iOS builds rely on the device sandbox and OS lock. The app does not separately encrypt IndexedDB. OS backups and user-selected export destinations may copy data. Disable Android app backup. Do not log amounts, paths, images or OCR content. Bundle fonts, icons, worker and model. Treat imported markup as text. Reject malformed files before commit. A backup is plaintext. Advise private storage and periodic backup before uninstall, device changes or clearing browser data. Deletion removes app records and cannot retract exported copies or guarantee physical erasure. No remote analytics or crash reporting.

## 5. Delivery and quality plan
1. Baseline product rules and design, then implement domain tests, persistence, UI and platform bridges. Review each change against F01–F20. Keep a locked dependency tree and inspect third-party licenses and advisories.
2. CI gate for each change runs clean install, type check, domain tests and production bundle. Browser integration exercises real OCR with a generated fixture, correction, reload, search, budgets, export, restore and deletion. Add failure cases for malformed backup, duplicate and quota errors. Use synthetic data only.
3. Native gate runs clean Android debug and release builds and iOS simulator and signed device builds. Verify cold launch in airplane mode before any connected launch, permissions denied then re-enabled, HEIC imports, landscape, interruption, camera memory recovery, hardware Back, file sharing, storage pressure and upgrade persistence. Verify VoiceOver and TalkBack on 320–430 CSS px widths at 200% text. Test latest OS and minimum versions. Confirm no app egress with traffic inspection.
4. Targets on representative midrange phones are usable home in 2 seconds, save under 500 ms for 200 receipts, OCR under 12 seconds at p95. Evaluate at least 100 consented printed receipts across target currencies with manually checked ground truth. Target 90% exact total on clear supported prints. Record missing and wrong predictions separately. No accuracy claim until measured.
5. Release owner signs off test evidence, store privacy disclosures, icon, screenshots, version bump and signing. Block release for data loss, privacy leaks, incorrect arithmetic, broken capture or critical accessibility defects. Stage rollout, collect voluntary redacted reports, halt on regression, reproduce with synthetic receipts and ship a compatible fix. Never rollback by deleting user storage.
