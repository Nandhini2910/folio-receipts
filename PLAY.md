# Folio Cloud 1.4 · Google Play handoff

## Release files

Use the Android App Bundle from the play variant, package app.folio.ledger.play.cloud, version code 7, minimum API 24 and target 36. The beta APK app.folio.ledger.beta.cloud uses a debug signing certificate for sideload testing. Neither the beta APK nor the offline release bundle is the Play upload.

1. Run npm ci, set the two public configuration values described in README and run npm run sync. Build with cd android && ./gradlew :app:bundlePlay :app:lintPlay. Inspect the final AAB with bundletool validate and dump manifest. Release checks should reject missing project configuration, unexpected permissions, debug builds and missing web assets.
2. Use an owner-controlled upload key. Keep it outside Git. For a first release use Android Studio’s Generate Signed Bundle or APK wizard, Android App Bundle, the play variant and your upload keystore. Alternatively sign a copy of the unsigned file using jarsigner -keystore /secure/path/upload.jks -signedjar Folio-signed.aab app-play.aab upload. Use your actual alias and enter passwords only at the prompt. Verify with jarsigner -verify -verbose -certs Folio-signed.aab. Enroll in Play App Signing. Never upload a debug certificate.
3. Verify the developer account, package ID and store listing name. Supply the developer’s public support email. Review the privacy notice with the actual operator, support contact and retention terms. Use the public privacy and deletion links below after testing them signed out. Check the Play Console target API and tester eligibility on submission day.
4. Complete Data safety, app access, financial features declaration as applicable, content rating, target audience and ads declarations. Disclose account identifiers, receipt photos, purchase history, notes, spending and budget data, server request metadata and any other data your providers collect. Verify purposes, optional fields, retention, service provider arrangements, encryption in transit and account deletion. Do not claim end-to-end encryption.
5. Use a separate reviewer test account with synthetic data and instructions for device unlock. Run Play internal testing and the pre-launch report, then meet any closed testing requirements shown in Play Console. Test a physical Android phone, camera, photo picker, keyboard, large fonts, rotation, screen lock, navigation, network interruption, quota errors, deletion and migration. Check accessibility and test the store-signed build before rollout.
6. Before public production, add abuse monitoring and stronger signup protection. Observe storage and bandwidth, establish recovery and backup procedures, and assess paid capacity separately. A shared free plan can pause and fill up. Username accounts do not provide email password recovery.

## Listing draft

**Folio Cloud**

Scan receipts, check item prices and track spending by category.

Review each receipt before saving. Edit items, categories and totals, set monthly budgets and see estimates based on past spending. Scan on your phone, sign in to access cloud records and export your own backup. Internet access and Android screen lock are required. Forecasts are estimates. Storage limits apply.

- [Privacy notice](https://folio-cloud-android.vigneshwaran-vicky18.chatgpt.site/#privacy)
- [Account deletion](https://folio-cloud-android.vigneshwaran-vicky18.chatgpt.site/#delete)
- [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Target API policy](https://support.google.com/googleplay/android-developer/answer/11926878)
- [Testing eligibility](https://support.google.com/googleplay/android-developer/answer/14151465)
