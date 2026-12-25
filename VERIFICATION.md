# Verification record · Folio 1.0 development build

Application commit 657df6c2e25a67f266c15eb2a326f859b8d16b7e. Documentation may be committed afterward. Linux x86-64, Node 24, Java 21, Android SDK 35. Browser tests ran against the production web bundle. The last Android-only changes were followed by Gradle, lint, signature and package checks.

|Check|Result|
|---|---|
|TypeScript and Vite production build|Passed. Vite ignored two use-client module directives in Lucide.|
|Domain and persistence|16 passed, 0 skipped.|
|Chromium and Playwright WebKit|Both full journeys passed. The local synthetic receipt returned GREEN MARKET and 18.25. No off-origin requests observed in the instrumented page.|
|Responsive and accessibility|No axe violations under tested WCAG rules on seven states per engine. Four primary screens checked for page overflow at five widths.|
|Chromium fault injection|Passed corrupt image, empty OCR, discard, invalid precision, failed save with retry, double submit, maximum amount and 200% root text width tests.|
|Native synchronization|Android and Swift Package Manager project generated. Both Apple property lists parsed successfully.|
|Android debug build|Gradle assembleDebug passed. Signature v2 verified. Application ID app.folio.ledger, minimum API 24 and target API 35.|
|APK parity|17 of 17 production files matched byte for byte across dist, debug APK and iOS web assets.|
|Android lint|0 errors, 15 warnings reported. These include dependency versions, generated resources, splash densities and a backup configuration advisory. The manifest disables backup and specifies rules for Android 12 and later. Review before distribution.|
|Production npm dependency audit|0 known vulnerabilities returned during development. This does not cover all native dependencies.|
|Xcode build, device launch, field accuracy, battery, traffic capture and performance targets|Pending. Linux does not provide Xcode. No physical devices or labeled field set were available.|

APK SHA-256

    511fe752efdd5e4968866c98e7fe8ba0bd87451c282645f3959e5f7f5f7e38ca

The debug APK contains a development signature. Use synthetic or non-sensitive test data. Follow TESTING.md before a store release.
