import { execFileSync } from "node:child_process";
import { readFileSync, globSync, statSync } from "node:fs";
import assert from "node:assert/strict";
const artifact = "android/app/build/outputs/bundle/play/app-play.aab";
const read = (path) =>
  execFileSync("unzip", ["-p", artifact, "base/assets/public/" + path], {
    maxBuffer: 12000000,
  });
const files = globSync("dist/**/*").filter((x) => statSync(x).isFile());
assert(files.length > 0);
for (const path of files)
  assert(read(path.slice(5)).equals(readFileSync(path)), path);
const js = files
  .filter((x) => x.endsWith(".js") && x.startsWith("dist/assets/"))
  .map((x) => read(x.slice(5)).toString())
  .join("");
for (const marker of [
  "Create an account",
  "Permanently delete account",
  "/functions/v1/folio-account",
  "sb_publishable_",
])
  assert(js.includes(marker), marker);
assert(
  /sb_publishable_[a-zA-Z0-9_-]{8,}/.test(js),
  "Configure the public client key before building Play",
);
assert(!js.includes("sb_secret_") && !js.includes("SUPABASE_SERVICE_ROLE_KEY"));
const manifest = readFileSync(
  "android/app/build/intermediates/merged_manifest/play/processPlayMainManifest/AndroidManifest.xml",
  "utf8",
);
assert(manifest.includes('package="app.folio.ledger.play.cloud"'));
assert(manifest.includes('android:targetSdkVersion="36"'));
assert(!manifest.includes('android:debuggable="true"'));
assert(manifest.includes('android:allowBackup="false"'));
assert(
  !/READ_MEDIA_IMAGES|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE/.test(
    manifest,
  ),
);
console.log(
  "PASS Play cloud package, target, permissions, web assets and account flows",
);
