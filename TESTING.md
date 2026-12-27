# Test strategy and release evidence

## Public beta

Run npm run verify, npm run webkit and npm run cloud:test on both browser engines. Confirm that failed registration, stale writes and incorrect deletion passwords leave records intact. For a live test use two newly registered synthetic users only. Verify receipt and image isolation, delete one account, check the other ledger and remove both test accounts. Validate the Play AAB with bundletool and verify the configured app, permissions and API level.

## Hosted invitation tests

Use npm run cloud:test for valid, incorrect, expired and replayed invitation proofs, metadata cleanup and the existing ledger checks. Test the configured build on an isolated project with disposable invitations. Register, sign in, write one synthetic receipt and photo, verify another account cannot read either, reject stale and invalid writes, reopen, erase and sign out. Delete only the disposable test identities. Never place an activation code or service key in Git or a packaged asset.

## Cloud checks

Run npm run cloud:test and npm run cloud:test -- webkit. PGlite executes the migration against synthetic auth identities. Playwright simulates the Auth and PostgREST transport to exercise real UI flows, RPCs, RLS, retries, stale writes, photo transfer, account erase and sign-out. For a hosted deployment repeat with two synthetic accounts, verify anonymous access denial, owner isolation, token refresh, rollback, uploads, deletion and network loss on Android. Do not use personal data for qualification.

## What counts as a pass
A correct-looking screen can hide an incorrect charge. The primary oracle is a saved, reopened and exported ledger whose cents reconcile with independent examples in SPEC.md. A successful scan only produces a draft. A wrong or uncertain reading must be correctable without silently changing history. No critical privacy, financial or data loss defect is acceptable at release. Production approval also requires the device and performance gates below.

## Reproduce
Use a clean checkout with Node 24. npm ci must succeed without editing the lockfile. Use a Chromium executable at /usr/bin/chromium or set CHROMIUM to its full path. Use disposable browser profiles, synthetic records and the bundled test image generator. Never check in personal receipts. The scripts start their own local Vite preview and close it on completion.

|Command|What it checks|
|---|---|
|npm test|62 named tests including over 7,000 decimal round trips and 2,400 calendar round trips. Uses fake IndexedDB for competing writers.|
|npm run verify|Unit and integration tests, TypeScript, production bundle, Chromium workflow, accessibility checks and injected failures.|
|npx playwright install --with-deps webkit then npm run webkit|Replays the full workflow on WebKit against the existing production build.|
|npm run capture|Refreshes the seven Chromium reference images. Review image diffs before accepting any new baseline. Run node gallery.mjs to write a standalone screen guide alongside the checkout.|
|npm run sync|Copies the built web application and model to both shells. Wait for this to finish before Gradle.|
|From android, ./gradlew assembleDebug app:lintDebug|Compiles, packages and checks the debug project. Review warnings individually.|
|From project root, npm run check-apk|Verifies signature, application ID, minimum and target SDK, model presence, and equality of each production file in the APK and iOS web folder. Requires Android build tools and unzip.|
|npm audit --omit=dev|Checks production dependencies against currently known npm advisories. Supplement with native SDK review.|
|Xcode simulator build in README|Checks Swift packages, resources, native bridging and deployment settings on macOS.|

## Traceability and known gaps
|Contract|Automated coverage|Release evidence still required|
|---|---|---|
|F01–F03|Zero initial state, image upload, English OCR, label priority, local requests, cancellation, blank image, malformed file and reload.|Fresh install in airplane mode, native camera and gallery, HEIC, permission denial, low light, memory pressure and resume.|
|F04–F06|Correct merchant and amount, duplicate rejection, malformed amount, double submit, search combined with filter, edit and delete.|Manual correction with VoiceOver and TalkBack. Rapid navigation and background interruption.|
|F07–F09|Integer totals, refunds, rolling between months, USD and EUR separation, over-limit and adjusted budget, prior month navigation.|Verify time-zone changes on a device, exact limit, limit removal, large mixed-category histories and refund-only month.|
|F10–F11|CSV escaping, backup including photo, erase, invalid restore, valid restore, stale write detection and simulated quota failure.|Native share sheet handoff to multiple destinations, reinstall and restore, OS backup policy and network inspection.|
|F12|Axe WCAG A and AA rules on seven states, Escape, horizontal overflow at 320, 390, 430, 768 and 1280 px and at 200% root type on 320 px.|Keyboard and switch navigation, physical touch, large OS type, landscape, notch, system Back and color vision review. Automated scans do not certify accessibility.|

## Faults found during development
- Unstyled file inputs leaked through the hidden attribute. Added a hidden rule and reran axe.
- The OCR worker failed during language initialization. Use the named English language with explicitly bundled worker, core and language bytes. Check the resulting amount using real recognition.
- AAPT expanded the gzip asset and stripped its extension. Ship the same compressed bytes with a .bin extension and compare package contents. This defect was invisible in the browser suite.
- A modal left background actions discoverable. Use inert content and focus trapping. A large text header overflowed at 320 px. Allow wrapping and adapt the narrow dock.
- Test defects included relying on the first receipt after an edit and assuming 120 ms was enough for an invalid restore alert. Select the intended merchant and wait for the actual event.

## Native qualification protocol
1. Install a clean build on minimum and current supported OS releases, including a memory-constrained Android and a small iPhone. Disable connectivity before first launch. Deny the camera, complete a manual entry, grant camera and repeat with camera and library. Compare local OCR to the receipt. Cancel and retake during processing. Force app suspension while the picker is open.
2. Create the four SPEC.md example records. Check dashboard, budget, receipts, insights and CSV. Correct the date across a month boundary, delete the receipt, restore a saved backup and compare all fields and images. Run with the device in two time zones. Verify a damaged restore cannot remove a valid ledger.
3. Fill storage, attempt a save and verify the prior ledger after restart. Upgrade a populated installation using the same signing key. Confirm photo visibility, delete all records, then verify reboot leaves an empty ledger. Inspect logs, OS task previews, cache retention and network traffic for leakage.
4. Independently label a minimum of 100 consented English receipts across currencies, receipt formats and lighting conditions. Keep a holdout set. Measure exact totals, false positive charges, missing totals, dates and merchant accuracy by subgroup. Time 30 cold and warm scans per device. Record median and p95 latency, peak memory, launch and save times at 0, 50 and 200 photos. Apply SPEC.md targets. Do not count the synthetic fixture as field accuracy.
5. Record commit, build hash, device, OS, steps, expected output, actual output and redacted evidence. Block release on data loss, unauthorized egress, incorrect arithmetic or an unusable core flow. Reproduce each defect with a failing test, fix it and rerun the entire affected matrix. Require a second person to approve store privacy and signing settings.

## Status
This is a development build. See VERIFICATION.md for the executed checks. No production sign-off or real-world accuracy estimate is implied.

Run ./verify.sh web, ./verify.sh android or ./verify.sh ios to execute the clean-install gates on a prepared runner. The GitHub workflow runs on relevant pushes to main and supports manual runs.

## 1.0.1 regression matrix

|Track|Executable evidence|Failure conditions|
|---|---|---|
|Logic and persistence|tests/domain.test.ts|Unexpected monetary rounding, duplicate misses, mixed currencies, wrong charge priority, invalid imports, stale writes or aborts escaping recovery|
|Customer workflows|tests/ui.mjs and tests/acceptance.mjs in Chromium and WebKit|Mismatched totals, wrong destination after moving a receipt, incorrect prior-month comparison, broken filter reset, lost data after cancel, unavailable manual fallback|
|Responsive UI and transitions|tests/layout.mjs in both engines|Horizontal scroll, clipped controls, small buttons, misplaced dock and focus loss through opening, switching and closing dialogs. Includes 320×350, landscape, 200% scaling and reduced motion. Chromium also traverses review controls in both directions.|
|Storage and interruption|tests/resilience.mjs|Blank or corrupt photos, invalid input, quota failure, retry and rapid duplicate submission|
|Native boundary simulation|tests/bridge.mjs|Permissions, picker cancellation, activity recovery, hardware Back, native data URL recognition, CSV and JSON sharing, share failure and cancellation, cache cleanup|
|Synthetic recognition|npm run corpus|100 canvas receipts through the actual OCR and parser, with six currencies, varying fonts and small rotations. Also commits and reloads 200 entries with a repeated synthetic photo. Record wrong and missing totals separately.|
|Packaging|npm run check-apk -- --release|Compare web assets across debug APK, unsigned release APK, AAB and synchronized iOS project. Verify debug signature, app metadata and synchronized privacy configuration.|
|Hosted native checks|.github/workflows/native.yml|Clean Android build and offline emulator launch, unsigned iPhone compilation, simulator start, browser suites. Review each job result and inspect the simulator capture before approval.|

For an independent clean pass run npm ci first. The browser tests use temporary isolated databases, injected faults and synthetic records. Never infer field accuracy from the generated sample or hardware behavior from a mock. The physical-device matrix above remains mandatory.

## 1.1 acceptance checks

Run npm run verify, npm run webkit, npm run corpus and npm run sync. Test old backups and malformed items, SKU and currency markers, mismatched totals, refunds, correction persistence, keyboard selection and category drill-down. Simulated Android denial must prevent reads, writes and sharing. On a disposable Android emulator verify the native lock, unlock with the configured test PIN, load offline and relock after pause. On hardware check cancellation, wrong credential, screen lock removal, app switching, camera return, picker and share return, restored camera results, and accessibility with TalkBack. Check the preview alongside the existing install. Do not use personal data in debug or preview builds.

## 1.2 forecasting

Both npm run verify and npm run webkit run tests/learning.mjs. The fixed-date browser test imports eight months of synthetic purchases, reloads, checks the model and forecast, budget crossing and repeat dates, changes the savings scenario, verifies 320 px layout at 200% text, checks accessibility and rejects external requests. Currency changes and erase must remove stale results. Run node tests/learning.mjs --capture for the example. The hosted disposable Android emulator also inserts a new synthetic snapshot with IndexedDB add, reloads the packaged app and checks the hybrid forecast, range and savings controls before testing relock.
