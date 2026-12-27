# Folio design review

## Public registration · 1.4

The old invitation cannot be shared. Self-service registration now provisions separate Supabase accounts with a server-only authorization step. Limits protect the free tier and must be reviewed before wider distribution. The beta and Play build have separate IDs so test signing cannot block Play installs. Do not reuse the debug key for Play.

## Hosted access on 27 December 2026

Use invitation-only accounts with a private username alias to avoid relying on outbound SMTP. This avoids collecting a personal email and limits use of the free database. Losing a password requires administrator assistance. The setup function holds the service key only in the Supabase runtime.

## 2026-12-26 · Isolated Android Cloud variant

A separate application ID protects the previous local installation and avoids signing-key conflicts. PostgreSQL stores compressed JPEG bytes separately from versioned metadata for atomic changes without orphaned files. The trade-off is smaller free capacity than object storage and a metadata snapshot per write. Session-only tokens mean frequent sign-in. A public client key conveys no ledger access alone. Keep sign-ups closed to protect the free quota.

Version 1.0 · Decision record for the first installable build

|Question and competing options|Decision and reason|Evidence and reason to revisit|
|---|---|---|
|Should a local computer host a Python OCR service or should the phone run inference?|Use a worker on the phone. Hosting introduces an always-on computer, routing and authentication, and it breaks capture away from home. The mobile worker costs memory and battery.|Chromium and WebKit both recognize a printed fixture without outside requests. Check latency, heat and peak memory on real devices before release.|
|Should the app use platform OCR or bundled Tesseract?|A shared model permits repeatable tests, a consistent English language pack and offline first use without a download. Native OCR might beat it on skewed photos.|Measure both on the same 100 consented receipts if accuracy or speed misses the spec. Keep model and parser evaluations separate.|
|Should a likely total save automatically?|Require review. A five-second correction is cheap compared with unnoticed spending errors. Avoid choosing the largest number when there is no credible label.|Receipt fixture has three competing dollar values, a larger tender and change. Add cases for split payments, blurry fonts, leading minus signs, tips and account balances.|
|Should each receipt be itemized automatically?|Count the final amount once in one category. Item lines cannot reliably identify weighted goods, category splits, tax and coupons across stores. This limits mixed baskets.|Use manual split entries when needed. Add line-level allocation only with a reconciliation rule against the paid total.|
|Should the first screen show sample transactions or a tutorial?|Use a real zero balance and a prominent capture action. Sample charges can be mistaken for actual spending. Accept the cost of an empty view and explain the next step.|Check empty and populated reference screens independently. No seed records ship.|
|Should reports convert currencies?|Keep currency-specific ledgers. Exchange rates depend on date and provider. No network is necessary and a currency switch cannot change original amounts.|Cross-currency integration test isolates EUR from USD. Consider optional manually entered historical rates only with a provenance field.|
|Should a refund modify the original purchase?|Keep a separate dated record. Changing the original loses history and changes prior period budgets.|April and May example in the spec is a regression test. Negative net values remain visible.|
|Should the interface use a pie chart?|Use ordered numeric rows and a single segmented bar for positive categories. A pie cannot represent negative net spend. Pair category colors with shapes and text.|Automated labels and contrast checks supplement manual VoiceOver and TalkBack testing.|
|Should reports and editing share one route?|Use a modal to protect the report context and keep a single review form for new and saved entries. Focus trapping alone left background controls discoverable, so mark background content inert.|Keyboard Escape and duplicate entry actions are tested. Confirm system Back and screen reader return focus on real hardware.|
|Should storage use a dedicated server or native database?|Use atomic local IndexedDB snapshots. No account, data service, or synchronization conflict protocol is required. Rewriting the entire snapshot costs time and memory as history grows.|Simulated quota errors retain the draft and stale revisions are rejected. Benchmark image-heavy histories. Migrate photos to a separate store with indexed metadata if targets fail.|
|Can a browser pass stand in for testing the installed package?|Require binary inspection and native testing. The Android asset packager changed an OCR filename even though the browser could read it.|The package test compares all built web files byte for byte, checks SDK levels and verifies the APK signature. Physical-device checks remain separate.|
|Can one UI serve iOS and Android?|Share typed components and isolate camera, photo selection, file sharing and hardware Back in platform code. This cuts rule drift at the cost of WebView-specific risks.|Two browser engines exercise the same user journeys. Require native launch and camera checks on both platforms.|
|Should a portable backup be encrypted inside the app?|A portable JSON file avoids forgotten keys and permits recovery with ordinary tools, at the cost of plaintext exposure. Warn before export. Do not market this as encrypted storage.|Require a separate design review for password recovery and authenticated encryption before handling higher sensitivity documents.|

## 1.1 decisions

Use Android system credential confirmation to preserve offline operation without keeping an app password. The shared device credential grants one owner role. Separate users would require a new identity model. Preserve the normal application ID for upgrades and provide a separate preview variant for safe parallel testing.

Keep product prices independent from paid amounts. Allocate any shortfall to the receipt category and spread reductions proportionally so category sums reconcile exactly. A visible notice allows correction. Use local keyword rules and prior corrections to label items. A short rolling average is explainable even with sparse records. It cannot anticipate seasonal changes or unrecorded spending.

## 1.2 offline learning

A small regression can fit short histories on a phone and can be checked chronologically against the earlier mean. A remote model would require connectivity and disclosure of spending data. Keep the mean for sparse or unstable categories and leave predictions out of backup files. Use an empirical range because a handful of observations cannot support a calibrated coverage guarantee. Restrict unsolicited anomaly flags to Dining and Shopping. Other savings scenarios require user judgement.
