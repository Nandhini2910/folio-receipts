# Folio verification record

## Public beta · 1.4.0 · 27 December 2026

[GitHub run 52089484882](https://github.com/Nandhini2910/folio-receipts/actions/runs/52089484882) passed on 82627bb. Chromium and WebKit regressions passed. The API 36 emulator ran offline instrumentation and unlocked the installed Cloud beta to check the sign-in and registration controls with test configuration. The separate iOS local edition compiled and launched in the simulator.

The public Android download returned 9,981,512 bytes without sign-in. Its SHA-256 matched the beta APK (f5e9b5b70e0d7ddd0eaf6e8fe50ba0b80eba0c9a7f41d722f3cccfcefdf59996). The unsigned Play AAB passed bundletool validation. Its manifest targets API 36 and version code 7. A universal test APK generated from the bundle passed signature checks using a test key. Android Play lint reported 0 errors and 14 warnings covering dependencies, resources and rendering. All 62 local unit tests passed.

A third disposable account exercised the production frontend via Chromium and a test HTTP relay. Registration, simulated scan, item entry, cloud save, reload, sign-in, insights, photo retrieval and account deletion passed. Camera and screen lock were simulated. The separate website deletion form also removed a fourth synthetic account using Chromium with local site assets and a relay to the live service. Supabase advisors reported no performance or health issues. Leaked-password screening is disabled on the free project.

Two temporary accounts registered without an invite against the live service. Invalid input, a duplicate username, anonymous deletion, another account’s password and stale writes were rejected. The second account could not read the first ledger or photo. Both accounts saved synthetic data. Deleting the first account preserved the second ledger, and the deleted login failed. Both test accounts were removed.

Local Chromium exercised signup, confirmation mismatch, password reauthentication, erase and logout with simulated Auth and real SQL in PGlite. Production dependency audit reported zero known vulnerabilities at review time. These checks do not certify a production launch, physical device compatibility or a Play review.

Local Android Gradle assembly, release lint, unit tests, v2 signature verification, zip alignment and 18 bundled asset comparisons passed. The initial CI product test timed out looking for a newly added item. The test now synchronizes with initial editor focus before filling both fields.

## Hosted Android 1.3.1 · 27 December 2026

A dedicated London project was deployed and checked with four synthetic accounts. Live HTTP tests verified activation, reuse denial, sign-in, unauthenticated denial, two-account ledger and photo isolation, image readback, stale writes, rollback after invalid image input, retention, erase and logout. Confirmed that the final registration trigger removes the spent proof on both insert and update. Removed test accounts and checked zero remaining ledgers and photos.

Chromium also exercised activation, sign-in, manual save, reload, erase and logout against the live backend via a test HTTP relay and simulated Android bridge. The relay used the built frontend, and HTTPS preflights were checked separately. No physical Android device was used. Local unit tests (62), Chromium UI, bridge, recovery, layout, acceptance, learning and cloud suites passed. Supabase health and performance advisors reported no issues. Leaked-password screening remains disabled on Free. The deployment uses no outbound account email or automatic password recovery.

## Android Cloud 1.3

[GitHub run 52026053672](https://github.com/Nandhini2910/folio-receipts/actions/runs/52026053672) passed for 0cfbd27 on web, Android and iOS. The Android 15 emulator unlocked the installed Cloud APK and reached sign-in. The separate offline variant passed forecast instrumentation. The iOS local build compiled and launched in the simulator. Local Gradle tests, lint (0 errors, 15 warnings), v2 signature verification, alignment, and 18 bundled asset comparisons passed. An additional local database exercise used 200 synthetic binary payloads to check retention, stale photo reads, removal and replacement. No hosted project, real login, user data transfer or physical-phone test is covered by these results.

The 62 existing unit tests and the Chromium and WebKit regression suites passed. All 100 synthetic OCR totals, merchants, dates and currencies matched. The cloud suite passed in Chromium and WebKit with the shipping SQL on local PostgreSQL via PGlite and simulated HTTP authentication. Coverage includes isolation, rollback, revision conflicts, sign-in, token renewal, a failed save and retry, restore, image retrieval, full export, erase and logout. This does not measure recognition on real or damaged receipts.

Local PostgreSQL and browser checks are distinct from hosted Supabase or physical Android acceptance. The old release evidence below applies to local builds only.

26 December 2026 • [Revision 567b475](https://github.com/Nandhini2910/folio-receipts/commit/567b475a59b41f2ac1794629fb8319beee00c095) • [Hosted checks](https://github.com/Nandhini2910/folio-receipts/actions/runs/51932633021)

|Scope|Result|
|---|---|
|Unit and storage|62 tests passed. Includes 150 generated histories, sparse ledgers, leaking future dates, reimbursements, mixed baskets, irregular purchase intervals, a leap year and model fallback.|
|Browser|npm run verify and npm run webkit passed, as did the hosted web job. The fixed-date fixture imports eight months of history and checks learning, shopping patterns, category alerts, budget crossing, savings changes, a 320 px viewport with text at 200%, accessibility, offline execution and erasure. A failed early check exposed an overdue café visit taking priority over the next product. The final run excludes expired dates.|
|Recognition and persistence|npm run corpus matched all 100 synthetic totals, dates, merchants and currencies. Host p95 was 2,298 ms. A 6,333,145-byte snapshot with 200 entries saved in 63 ms and reopened. Synthetic results do not measure real purchase or forecast accuracy.|
|Android package|Clean hosted build passed, including the asset unit test, Android test compilation, debug, AI preview, release APK, AAB and lint. Local lint reported zero errors and 15 warnings about dependencies and resources. The signed non-debuggable AI preview passed zip alignment and v2 signature verification. All 17 bundled web assets matched the tested build and synced iOS web files.|
|Offline Android 15|[Hosted emulator job](https://github.com/Nandhini2910/folio-receipts/actions/runs/51932633021/job/160564907862) passed in airplane mode. The installed debug build gated the ledger on system credentials, loaded a new eight-month synthetic snapshot, rendered a hybrid forecast with range and savings controls, then relocked after a lifecycle pause.|
|Demo and limitations|The optional evaluation ledger restored in Chromium on the simulated date 26 December 2026. The January estimate was £296.26, with a £276.76–£315.76 range and a possible December budget crossing on the 27th. The ledger contains no personal purchases. Physical Android camera, sharing, accessibility and long-term forecast accuracy remain unverified. This preview is signed for evaluation only.|

AI preview SHA-256 `502705af8b493253fef311447c693a248af47fbdc5c84adebfdf656b8c1c87de`.

## Historical baseline · Folio 1.1.0, Android build 3

[Branch test run at d34028b](https://github.com/Nandhini2910/folio-receipts/actions/runs/51874807389) · 26 December 2026 · Test distribution only

|Check|Result|
|---|---|
|Unit and storage|49 passing tests, including old records, malformed items, discounts, mixed categories, calendar gaps, refunds and corrections.|
|Browser and bridge|npm run verify and npm run webkit passed. GitHub web job passed. A mixed receipt was scanned, recategorised, saved and reopened. Tests checked product search, totals, forecast and JSON backup. Android permission denial for read, save and export was simulated. An additional 320 px check at 200% type found no horizontal overflow in the editor, list or picker.|
|Synthetic recognition|A complete npm run corpus returned 100 of 100 expected totals, merchant names, dates and currencies. Host p95 was 1,991 ms. A 6,333,145-byte snapshot with 200 entries saved in 32 ms and reopened. Earlier interrupted runs were discarded. A separate six-image basket with three fonts, with and without pound signs, yielded 36 matching prices and categories and six totals of £13.65. These are generated images. Real-world accuracy is unmeasured.|
|Android packages|Debug unit test, instrumentation compilation, preview, debug, unsigned release APK, release AAB and release lint passed. Lint reported 0 errors and 13 warnings, including lock background overdraw. Verification found identical copies of 17 bundled files across all Android packages and the synced iOS web directory. The preview has its own app ID, APK v2 test signature and verified zip alignment.|
|Android emulator|[Android job](https://github.com/Nandhini2910/folio-receipts/actions/runs/51874807389/job/160380158129) passed in airplane mode on API 35. The debug app verified the lock cover, secure window flag, system credential confirmation, rendered controls, relock on pause, language data and backup exclusion.|
|Outstanding|Verify the side-by-side preview on physical Android hardware with camera, picker, sharing and accessibility services. Browser and iOS do not implement Android device authentication. Track iOS compilation separately in the linked run. Production signing and store approval remain open.|

Preview APK SHA-256 `6956e5263aa4e63d2b7f208a99d95d37d67b2fc630b68b92e7945df623b1092e`.

## Historical baseline · Folio 1.0.1, Android build 2

**Status — evaluation build.** Real purchase accuracy, physical devices and distribution signing remain open. The Android evaluation APK uses the release variant and the existing Android debug certificate. Keep private financial data off test devices.

|Scope|Evidence|
|---|---|
|Domain, parsing and persistence|43 tests passed including competing totals, partial payments, ambiguous dates, currency labels, malformed JPEG envelopes, duplicate spacing, stale writers and transaction aborts.|
|Chromium and WebKit|Receipt journeys, review, edit, cancellation, refunds, cross-year and currency moves, search, budgets, CSV, backup and restore passed. Automated axe checks cover seven states.|
|Layout and keyboard|Both engines passed checks for widths from 320 to 1280, landscape and type scaling through 200%. Chromium also checked forward and reverse focus traversal.|
|Native bridge simulation|Both platform mocks passed permission denial, canceled picker, actual JPEG OCR, export handoff and error handling. Android mock covered restored camera results and Back. These simulations do not exercise vendor hardware.|
|OCR experiment|100 synthetic printed receipts, 100 correct totals, zero missing or wrong totals. Merchant, date and currency matched all 100 fixtures. Chromium host p95 OCR time 7,576 ms. This is a single generated layout family with varying fonts, rotations and values. It does not establish real-world accuracy.|
|Storage experiment|A 6,333,145 byte vault with 200 entries and a repeated synthetic image saved in 86 ms on the Linux host. Reopened and checked every photo and the net sum. This is not a device performance claim.|
|Android local build|Debug unit test passed. Instrumentation APK compiled. Debug and unsigned release APK, release AAB and both lint tasks built. Release lint reported 0 errors and 14 warnings on dependencies and resources.|
|Package inspection|17 production assets matched across the debug package, release package, AAB and synchronized iOS web directory. Verified the installed plugin class list separately from shared configuration. Signature and zip alignment of the Android evaluation package passed.|
|Production npm audit|Zero known vulnerabilities reported during this pass. Native SDKs need separate review.|
|Hosted checks|[Revision 992b529](https://github.com/Nandhini2910/folio-receipts/actions/runs/51872448444) passed both web and Android jobs. The Android 15 emulator launched the packaged WebView in airplane mode, found the ledger and scan controls, and checked the backup flag and packaged language data. This test does not capture a live photo. iOS qualification remains open pending verified Xcode and simulator results.|

## Evaluation APK

Folio-Android.apk SHA-256

    565c389214a76ea1a70a4bc0c9116708b8a086e0f7a1ab0fc1b7268292fb14cd

## Before store release

Complete the physical Android and iPhone checks in [TESTING.md](TESTING.md), including cold launch in airplane mode, native permissions, camera, real sharing destinations, accessibility, upgrade, storage pressure and egress inspection. Benchmark at least 100 independently labeled, consented receipts. Sign with owner-controlled distribution credentials and verify store eligibility. No signing keys belong in this repository.
