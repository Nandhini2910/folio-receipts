# Folio | Product and engineering steering

Cloud exception · The owner requested server persistence on a separate branch. The Android Cloud variant requires an account and connectivity. Preserve the offline variant and avoid automatic migration, destructive replacement or paid upgrades.

## Product promise

A person can record a receipt, correct the charge and understand monthly spending without an account, paid model, network connection or hosted backend. Optimize the path from paper to a trusted ledger. A receipt is sensitive personal information.

## Priorities when requirements compete

1. Protect saved records, financial correctness and privacy. Never lose a confirmed entry to simplify a screen.
2. Preserve offline capture, human review and manual recovery. An uncertain suggestion can remain empty.
3. Keep the experience accessible, quick and consistent on iOS and Android. Include text equivalents for visual indicators.
4. Prefer small, testable changes and explain significant trade-offs in DECISIONS.md. Avoid adding maintenance costs without measured benefit.

## Boundaries

- The installed app must function without paid APIs, remote models, analytics or runtime downloads. Bundle fonts, OCR and icons. Build and store distribution have separate requirements.
- Store money as integer minor units. Report a single currency and calendar month at a time. Preserve original receipt values and civil dates. Never silently convert or combine currencies.
- Require explicit save after review. Treat every OCR result and imported file as untrusted. Validate before writing and show success only after commit.
- Keep the native bundle ID, WebView origin and database name stable across upgrades. A schema change needs migration tests and a recovery plan.
- Keep real receipts, personal information, local backups, signing keys and environment files outside version control. Use synthetic fixtures.
- Keep main as the working and publishing branch. Fetch before editing and compare after publishing. Respect server protections. Never overwrite unrelated remote work.

## Change checklist

|When changing|Required evidence|
|---|---|
|Recognition or capture|Correct and misleading totals, missing text, cancellation, manual fallback, local assets and airplane-mode checks|
|Money or storage|Exact cents, cross-month refunds, multiple currencies, stale writers, failed saves and backup compatibility|
|Interface|Empty, populated, long text, 320 px, keyboard, accessibility and updated synthetic references|
|Native packaging|Both shells synchronized, APK contents checked, platform build and permission behavior documented|
|Documentation or process|README refreshed from the canonical files, AGENT.md work record updated, local links and drift check passing|

Every change keeps [README.md](README.md), [AGENT.md](AGENT.md) and relevant source documents current in the same main update. Run `npm run docs` followed by `npm run docs:check`. Resolve disagreements between behavior and documentation with a reproducible test. Keep release targets distinct from measured results.
