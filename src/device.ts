import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { createWorker, OEM, PSM } from "tesseract.js";
export const native = Capacitor.isNativePlatform();
export async function photo(camera: boolean) {
  const result = await Camera.getPhoto({
    quality: 92,
    width: 2200,
    source: camera ? CameraSource.Camera : CameraSource.Photos,
    resultType: CameraResultType.Uri,
    correctOrientation: true,
    saveToGallery: false,
  });
  return (await fetch(result.webPath!)).blob();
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
    c.width = img.width * factor;
    c.height = img.height * factor;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.86);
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
export async function download(data: string, ext: "csv" | "json") {
  const name = "Folio-" + Date.now() + "." + ext;
  if (native) {
    const { uri } = await Filesystem.writeFile({
      path: name,
      directory: Directory.Cache,
      data,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({ files: [uri], title: "Export Folio" });
    } finally {
      await Filesystem.deleteFile({ path: name, directory: Directory.Cache });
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
