#!/usr/bin/env bash
# Clean CI gate. Install Playwright browsers and native build tools before running.
set -euo pipefail
npm ci
npm run verify
npm run webkit
npx cap sync
case "${1:-web}" in
  android)
    (cd android && ./gradlew :app:assembleDebug :app:assembleDebugAndroidTest :app:testDebugUnitTest :app:assembleRelease :app:bundleRelease :app:lintDebug :app:lintRelease)
    npm run check-apk -- --release
    ;;
  ios)
    xcodebuild -project ios/App/App.xcodeproj -scheme App -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
    ;;
  web) ;;
  *) echo 'Choose web, android or ios' >&2; exit 2 ;;
esac
