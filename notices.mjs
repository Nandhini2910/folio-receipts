import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
const packages = JSON.parse(readFileSync("package-lock.json", "utf8")).packages;
const notices = [
  "Folio third-party software notices",
  "English OCR data derived from the Tesseract project under Apache-2.0.",
];
for (const [path, pkg] of Object.entries(packages)) {
  if (!path || pkg.dev || !existsSync(path)) continue;
  notices.push(path + " " + pkg.version + " " + pkg.license);
  const file = readdirSync(path).find((x) =>
    /^(license|ofl|licence)(\.(txt|md))?$/i.test(x),
  );
  if (file) notices.push(readFileSync(path + "/" + file, "utf8"));
}
writeFileSync("public/notices.txt", notices.join("\n\n"));
