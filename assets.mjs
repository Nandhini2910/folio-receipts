import "./notices.mjs";
import { mkdirSync, copyFileSync } from "node:fs";
// AAPT expands .gz automatically. Keep compressed bytes under a stable name.
mkdirSync("public/ocr", { recursive: true });
for (const path of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
])
  copyFileSync(
    "node_modules/" + path,
    "public/ocr/" + path.split("/").pop().replace(".gz", ".bin"),
  );
