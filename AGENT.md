# Folio | Project handbook and work record

## 2026-12-27 · Public beta

Owner requested public accounts and Play readiness on the existing feature branch. Public self-service registration supersedes the invitation UI. Do not reuse a user's credentials or migrate another account. Use disposable accounts for hosted checks and avoid real receipt data. Keep the offline edition distinct. See [PLAY.md](PLAY.md).

The 1.4.0 public APK was checked against the signed local build. The unsigned Play bundle passed bundletool validation. Do not use the beta certificate for Play. Review the remaining operator, signing and device checks in PLAY.md.

The first 1.3.1 CI run timed out during product removal. The regression now waits for the product editor focus handoff and verifies both values before applying the new item.

## 2026-12-27 · Hosted Android 1.3.1

Keep the deployment on feature/folio-cloud. The configured build uses invitation onboarding, a username and password, and a separate application ID to avoid signing collisions. Always use a dedicated project. Do not deploy the registration trigger to a shared Auth database.

## 2026-12-26 · Cloud edition

Verification for 0cfbd27 passed on all three hosted runners. Deployment completed in the dedicated London project on 27 December. Keep the configurable test APK separate from a preconfigured build.

The owner requested a separate branch and hosted persistence. Work stays on feature/folio-cloud pending explicit merge. Android Cloud has a separate package and never opens the original IndexedDB. Apply only to an isolated project. See README for setup, migration and limits, and VERIFICATION for evidence. Earlier local-only requirements remain in effect for existing variants.

This is the starting point for anyone maintaining Folio. [AGENTS.md](AGENTS.md) directs coding agents here. Keep the record useful to the next maintainer by writing the decision, the evidence supporting it, the trade-off and what remains to be verified.

## Current state

Folio is a single-user Android and iOS receipt tracker. A shared React interface runs inside Capacitor. On-device TypeScript code performs validation, calculation and storage. A local English OCR worker suggests fields and the user approves each charge. The project has an Android debug build and a synchronized iOS project. Release qualification is open. See [verification](VERIFICATION.md) before quoting any test result.

|Read first|What it governs|
|---|---|
|[STEERING.md](STEERING.md)|Product priorities, engineering constraints and how to settle competing proposals|
|[SPEC.md](SPEC.md)|Requirements F01–F20, invariants, acceptance examples and quality targets|
|[ARCHITECTURE.md](ARCHITECTURE.md)|Implementation boundaries, data flows, failure handling and deployment|
|[DESIGN.md](DESIGN.md) and [reference](reference/)|Screen behavior, accessibility and visual examples|
|[DECISIONS.md](DECISIONS.md)|Alternatives considered, trade-offs and evidence that could change a decision|
|[TESTING.md](TESTING.md) and [VERIFICATION.md](VERIFICATION.md)|Regression protocol and actual evidence|
|[README.md](README.md)|Current project guide with complete specification and architecture|

## How to ship a change

1. Confirm the target is Nandhini2910/folio-receipts on main. Check status and fetch the latest head. Preserve other changes. Integrate upstream updates before publishing. Do not force-push or create a parallel development branch.
2. Identify affected requirement IDs and verify the observable behavior. For a defect, write a failing example first. For new behavior, update acceptance criteria and challenge the proposed design against a credible alternative.
3. Keep money and receipt parsing in src/domain.ts. Keep persistence and concurrency in src/storage.ts. Keep native bridges and worker management in src/device.ts. Review both mobile platforms when changing a shared module.
4. Update the relevant source documents and the README introduction or operating instructions. Run `npm run docs` to refresh the embedded spec and architecture. For every change, update the README change summary and append an entry below. Recheck the rendered diagrams, links and affected screenshots. Run `npm run docs:check`.
5. Run `npm test` and the affected checks in TESTING.md. For app changes use `npm run verify` and `npm run webkit`. Run `npm run sync` before native builds. Verify the packaged APK after any asset, model or packaging change. Never infer device behavior from browser tests alone.
6. Inspect the staged diff for secrets, private data, generated files and unexpected deletions. Publish the complete reviewed change to main. Confirm the remote head and file tree. Report unexecuted tests, remaining release gates and any publication blocker.

## Work record

|Milestone|Implemented and why|Evidence and follow-up|
|---|---|---|
|1. Product baseline|Defined F01–F12, one category per receipt, separate currencies and explicit review. The central risk is a wrong charge silently entering the ledger.|The cross-month refund example in SPEC.md provides an independent oracle. Maintain it when changing spending rules.|
|2. Experience|Designed a violet dashboard, category rows with icons and amounts, a central capture action, editable details and private export controls. Empty installations show zero.|Seven synthetic captures cover the core flow. Large text caused overflow at 320 px. Header wrapping and an accessible compact dock addressed it.|
|3. Input and recognition|Added camera, gallery and manual paths. Sized JPEG previews limit stored data. Bundled Tesseract, WASM and English data avoid a recurring service bill.|A printed test read 18.25 despite competing total-like numbers. The Android packager unpacked .gz automatically, so the bundled model uses .bin. Retain the byte comparison in tests/package.mjs.|
|4. Ledger and insights|Added an atomic versioned local vault, validation, duplicate confirmation, edits, refunds, filters, monthly budgets and comparison. Integer cents prevent ordinary decimal rounding errors.|Tests cover date transitions, currency isolation, concurrent edits, storage failure and double submit. Measure the cost of rewriting image-heavy snapshots on hardware.|
|5. Portability and privacy|Added signed CSV amounts, spreadsheet escaping, JSON backup and validated restore. Configured Android backup exclusions and iOS camera descriptions and privacy manifest.|Plaintext exports depend on the destination. Check native sharing, restore after reinstall and OS retention on hardware.|
|6. Delivery|Added Android and iOS shells, branded launch assets, type checks, automated browser journeys, recovery tests, accessibility checks and APK inspection.|See VERIFICATION.md for the recorded build. Xcode compilation, device tests, performance and field accuracy remain open.|
|7. Maintenance|Added this handbook, the agent entry point, steering rules, architecture diagrams, README generation and drift checks. Preserved the GitHub repository's initial main commit as the publication base.|The public source tree excludes developer credentials, signing keys, generated bundles and user records. Recheck documentation and tests on each change.|

## Next work and recording format

Start with airplane-mode cold launch, native camera and backup round trips on physical Android and iPhone devices. Measure receipt accuracy on an independent labeled set before making performance claims. Review Android lint and store requirements before signing.

For each change record the date or release, requirement IDs, change and rationale, alternatives if material, commands and outcomes, blocked checks and next action. Keep decision summaries concise. Never include secrets or real receipt content in the log.

## Native regression preparation

F01–F03 and F11. Replaced the template unit test and incorrect sample application ID with checks for the installed Folio package, backup policy, model bytes and rendered WebView. The iOS validation path compiles a device release without signing and exercises first launch on a simulator. A successful simulator launch still requires physical camera and library checks. Confirm actual runner outcomes in VERIFICATION.md. The README now explains Android installation and why a network backend is unnecessary.

## 1.0.1 regression and customer readiness

F01–F12 were reviewed across three independent tracks covering domain logic, responsive UI and native integration. The initial added tests failed on payment lines, currency prefixes, duplicate whitespace and malformed JPEG backups. Follow-up coverage exposed transaction abort handling, unrelated dates and additional split-tender cases. The parser now ranks labeled charges and keeps ambiguous predictions under user review. Import decodes each embedded image before replacement. A failed save leaves the draft available for retry.

Keyboard checks exposed hidden focus and a lost return target. Short screens now use a non-sticky header and the opener regains focus after dismissal. Native camera results survive Android activity recreation without replacing edits. Share cancellation no longer reports a failed export. Grant a short cache retention period to Android receivers because the chooser can close before a recipient reads the file. Limit file sharing paths, disable bridge logging and enable zoom. The app remains local-only.

Run npm run verify, npm run webkit and npm run corpus. Tests include simulated Android and iOS bridges. Use verify.sh android on a prepared clean runner to check native packaging. Track the actual build and qualification state in VERIFICATION.md. Physical devices, field accuracy and signing are separate release gates.

### Android launch diagnostics

The hosted instrumented run reported keyDispatchingTimedOut after boot. The emulator now uses a smaller display, waits for launcher focus, installs the already verified packages and runs the same assertion directly through adb. Capture diagnostic logs on the fresh synthetic device. Do not treat compilation as evidence of launch.

### Release-candidate evidence

[Hosted job 160372609620](https://github.com/Nandhini2910/folio-receipts/actions/runs/51872448444/job/160372609620) passed the offline Android 15 launch assertion after launcher readiness and emulator configuration changes. Hosted web tests also passed. The test certificate matches the previous APK. The iOS job had no verified completion at recording time. Continue checking the native workflow and device-only gates before distribution.

## 2026-12-26 · 1.1 preview, F01–F16

Owner requested a feature branch and explicit approval before merge. Work is isolated on feature/secure-itemised-folio. Android checks the system credential, with a separate test package to protect existing installations. Reviewed products, proportional discounts and fallback amounts feed the monthly breakdown and next-month estimate. Updated pickers, fixtures, regression coverage and docs. See VERIFICATION.md for measured results and pending device checks. Preserve a pre-upgrade backup for old clients.

### 1.1 verification follow-up

The 49 tests, Chromium, WebKit, corpus, native sync, Android compilation, lint and package checks passed. Hosted Android 15 confirmed offline unlock and relock on revision d34028b. See VERIFICATION.md for evidence and open hardware checks. No merge authorised.

## 2026-12-26 · 1.2 offline learning, F15–F20

Owner requested the existing feature/secure-itemised-folio branch with no merge. Added per-category ridge regression with chronological model checks, empirical ranges, repeat purchase analysis, budget pace and interactive savings. Keep saved receipts as the only learning state. The previous preview signing key is unavailable, so aiPreview installs separately. Preserve the original app and transfer data via JSON. See VERIFICATION.md for results and remaining gates.

### 1.2 verification follow-up

Revision 567b475 passed the web and Android jobs, including the packaged offline model check on API 35. All 62 tests, the 100-image synthetic corpus, both browser suites and Android artifact checks passed. A regression test now covers expired events displacing upcoming purchases. Keep physical-device qualification and real-world accuracy separate from the synthetic evidence.
