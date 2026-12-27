import fs from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const apk =
  process.argv.slice(2).find((x) => !x.startsWith("--")) ||
  "android/app/build/outputs/apk/debug/app-debug.apk";
const sdk = process.env.ANDROID_HOME;
if (!sdk) throw Error("Set ANDROID_HOME");
const tools =
  sdk + "/build-tools/" + (process.env.BUILD_TOOLS || "35.0.0") + "/";
execFileSync(tools + "apksigner", ["verify", "--verbose", apk], {
  stdio: "inherit",
});
const metadata = execFileSync(tools + "aapt", ["dump", "badging", apk], {
  encoding: "utf8",
});
const packageName = process.argv.includes("--cloud")
  ? "app.folio.ledger.hosted.cloud"
  : process.argv.includes("--ai-preview")
    ? "app.folio.ledger.preview.ai"
    : process.argv.includes("--preview")
      ? "app.folio.ledger.preview"
      : "app.folio.ledger";
assert(metadata.includes("package: name='" + packageName + "'"));
assert(metadata.includes("sdkVersion:'24'"));
assert(metadata.includes("targetSdkVersion:'35'"));
const files = fs.globSync("dist/**/*").filter((x) => fs.statSync(x).isFile());
for (const path of files) {
  const file = path.slice(5);
  const expected = fs.readFileSync(path);
  assert(
    expected.equals(
      execFileSync("unzip", ["-p", apk, "assets/public/" + file], {
        maxBuffer: 12000000,
      }),
    ),
    file,
  );
  assert(expected.equals(fs.readFileSync("ios/App/App/public/" + file)), file);
}
assert(files.includes("dist/ocr/eng.traineddata.bin"));
console.log(
  files.length + " production assets identical in Android APK and iOS project",
);
const config = JSON.parse(
  execFileSync("unzip", ["-p", apk, "assets/capacitor.config.json"], {
    encoding: "utf8",
  }),
);
assert.equal(config.loggingBehavior, "none");
assert.equal(config.zoomEnabled, true);
const { packageClassList, ...iosConfig } = JSON.parse(
  fs.readFileSync("ios/App/App/capacitor.config.json", "utf8"),
);
assert.deepEqual(config, iosConfig);
assert.deepEqual(packageClassList.sort(), [
  "AppPlugin",
  "CAPCameraPlugin",
  "FilesystemPlugin",
  "SharePlugin",
]);
if (process.argv.includes("--release")) {
  for (const [artifact, prefix] of [
    ["apk/release/app-release-unsigned.apk", ""],
    ["bundle/release/app-release.aab", "base/"],
  ]) {
    for (const path of files) {
      const contents = execFileSync(
        "unzip",
        [
          "-p",
          "android/app/build/outputs/" + artifact,
          prefix + "assets/public/" + path.slice(5),
        ],
        { maxBuffer: 12000000 },
      );
      assert(contents.equals(fs.readFileSync(path)), artifact + " " + path);
    }
    console.log("Verified " + files.length + " bundled files in " + artifact);
  }
}
