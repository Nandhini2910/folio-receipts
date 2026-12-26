import { Capacitor, registerPlugin } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { createWorker, OEM, PSM } from "tesseract.js";
export const native = Capacitor.isNativePlatform();
export async function photo(camera: boolean) {
  const result = await Camera.getPhoto({
    quality: 92,
    width: 2200,
    height: 2200,
    source: camera ? CameraSource.Camera : CameraSource.Photos,
    resultType: CameraResultType.DataUrl,
    correctOrientation: true,
    saveToGallery: false,
  });
  return photoBlob(result);
}
export async function photoBlob(result: { dataUrl?: string }) {
  if (!result?.dataUrl?.startsWith("data:image/jpeg;base64,"))
    throw Error("No receipt returned");
  return (await fetch(result.dataUrl)).blob();
}
export async function checkBackupPhoto(uri: string) {
  const img = new Image();
  img.src = uri;
  try {
    await img.decode();
    if (
      !img.naturalWidth ||
      !img.naturalHeight ||
      Math.max(img.naturalWidth, img.naturalHeight) > 2200
    )
      throw Error("Invalid receipt dimensions");
  } finally {
    img.removeAttribute("src");
  }
}
export async function resize(file: Blob) {
  if (file.size > 20 * 1024 * 1024)
    throw Error("Select an image under 20 MiB.");
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    const factor = Math.min(1, 2200 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * factor));
    c.height = Math.max(1, Math.round(img.height * factor));
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const jpeg = c.toDataURL("image/jpeg", 0.86);
    if (!jpeg.startsWith("data:image/jpeg;base64,"))
      throw Error("Image conversion failed");
    return jpeg;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function scan(
  image: string,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  const urls: string[] = [];
  async function asset(name: string) {
    const res = await fetch("/ocr/" + name, { signal });
    if (!res.ok) throw Error("Missing OCR file");
    return new Uint8Array(await res.arrayBuffer());
  }
  async function script(name: string) {
    const url = URL.createObjectURL(
      new Blob([await asset(name)], { type: "application/javascript" }),
    );
    if (done || signal.aborted) {
      URL.revokeObjectURL(url);
      throw Error("Scan cancelled");
    }
    urls.push(url);
    return url;
  }
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let timer = 0,
    done = false;
  let stop: () => void = () => {};
  try {
    const [workerPath, corePath, data] = await Promise.all([
      script("worker.min.js"),
      script("tesseract-core-lstm.wasm.js"),
      asset("eng.traineddata.bin"),
    ]);
    if (signal.aborted) return "";
    const interrupted = new Promise<never>((_, reject) => {
      stop = () => reject(Error("Recognition interrupted"));
      signal.addEventListener("abort", stop);
      timer = window.setTimeout(stop, 60000);
    });
    const work = async () => {
      // Fragments keep Tesseract filename suffixes out of the local Blob URL.
      const lang = URL.createObjectURL(new Blob([data]));
      urls.push(lang);
      worker = await createWorker("eng", OEM.LSTM_ONLY, {
        langPath: lang + "#",
        workerPath,
        workerBlobURL: false,
        corePath: corePath + "#core.js",
        cacheMethod: "none",
        errorHandler: () => stop(),
        logger: (m) => {
          if (!done && m.status === "recognizing text")
            progress(Math.round(m.progress * 100));
        },
      });
      if (done) {
        await worker.terminate();
        return "";
      }
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      return (await worker.recognize(image)).data.text.slice(0, 12000);
    };
    return await Promise.race([work(), interrupted]);
  } finally {
    done = true;
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
    await worker?.terminate();
    urls.forEach((url) => URL.revokeObjectURL(url));
  }
}
const exportFolder = "folio-exports";
const retentionMs = 10 * 60 * 1000;
async function removeExport(path: string) {
  await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(
    () => undefined,
  );
}
export async function purgeExports(all = false) {
  if (!native) return;
  try {
    const { files } = await Filesystem.readdir({
      path: exportFolder,
      directory: Directory.Cache,
    });
    for (const file of files) {
      const timestamp = /^Folio-(\d+)\.(csv|json)$/.exec(file.name)?.[1];
      if (!timestamp) continue;
      const remaining = Number(timestamp) + retentionMs - Date.now();
      const path = exportFolder + "/" + file.name;
      if (all || remaining <= 0) await removeExport(path);
      else
        window.setTimeout(
          () => void removeExport(path),
          Math.min(retentionMs, remaining),
        );
    }
  } catch {
    // The directory may not exist yet or the OS may have cleared its cache.
  }
}
export async function download(data: string, ext: "csv" | "json") {
  await requireAccess();
  const name = "Folio-" + Date.now() + "." + ext;
  if (native) {
    const path = exportFolder + "/" + name;
    const { uri } = await Filesystem.writeFile({
      path,
      recursive: true,
      directory: Directory.Cache,
      data,
      encoding: Encoding.UTF8,
    });
    let handedOff = false;
    try {
      await Share.share({ files: [uri], title: "Export Folio" });
      handedOff = true;
    } catch (error) {
      if (!/^share cancel(?:l)?ed$/i.test((error as Error).message))
        throw error;
    } finally {
      // A receiving Android activity can read the granted URI after the chooser returns.
      if (handedOff && Capacitor.getPlatform() === "android")
        window.setTimeout(() => void removeExport(path), retentionMs);
      else await removeExport(path);
    }
  } else {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([data], {
        type: ext === "csv" ? "text/csv" : "application/json",
      }),
    );
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }
}

const access = registerPlugin<{
  ready(): Promise<{ cloud?: boolean }>;
  check(): Promise<void>;
}>("LedgerAccess");
export async function requireAccess(boot = false) {
  if (Capacitor.getPlatform() === "android")
    return boot ? (await access.ready()).cloud === true : await access.check();
  return import.meta.env.MODE === "cloud";
}
