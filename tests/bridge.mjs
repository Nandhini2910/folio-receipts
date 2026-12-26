// Simulates only the native bridge boundary. The production UI, OCR and database run unchanged.
// This does not exercise real OS permissions, camera hardware or share destinations.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

function installBridge(platform) {
  if (platform === "android") window.androidBridge = {};
  else window.webkit = { messageHandlers: { bridge: {} } };
  const listeners = new Map();
  let nextId = 0;
  function jpeg() {
    const canvas = document.createElement("canvas");
    canvas.width = 650;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 650, 300);
    ctx.fillStyle = "black";
    ctx.font = "bold 42px monospace";
    ctx.fillText("GREEN MARKET", 60, 80);
    ctx.fillText("TOTAL 18.25", 60, 145);
    return { dataUrl: canvas.toDataURL("image/jpeg"), format: "jpeg" };
  }
  const mock = (window.bridgeTest = {
    camera: "ok",
    share: "ok",
    writes: [],
    shares: [],
    deleted: [],
    cameras: [],
    listen(name) {
      return [...listeners.values()].some((item) => item.name === name);
    },
    emit(name, payload) {
      for (const entry of [...listeners.values()])
        if (entry.name === name) entry.callback(payload);
    },
    recover() {
      mock.emit("appRestoredResult", {
        pluginId: "Camera",
        methodName: "getPhoto",
        success: true,
        data: jpeg(),
      });
    },
  });
  const methods = (...names) =>
    names.map((name) => ({ name, rtype: "promise" }));
  window.Capacitor = {
    PluginHeaders: [
      { name: "LedgerAccess", methods: methods("ready", "check") },
      {
        name: "App",
        methods: [
          { name: "addListener" },
          { name: "removeListener" },
          ...methods("minimizeApp"),
        ],
      },
      { name: "Camera", methods: methods("getPhoto") },
      {
        name: "Filesystem",
        methods: methods("writeFile", "deleteFile", "readdir", "mkdir"),
      },
      { name: "Share", methods: methods("share") },
    ],
    nativeCallback(plugin, method, options, callback) {
      if (method === "removeListener")
        return listeners.delete(options.callbackId);
      const id = String(++nextId);
      listeners.set(id, { name: options.eventName, callback });
      return id;
    },
    async nativePromise(plugin, method, options) {
      switch (plugin + "." + method) {
        case "LedgerAccess.ready":
          if (sessionStorage.getItem("deny")) throw Error("locked");
          return { cloud: sessionStorage.getItem("edition") === "cloud" };
        case "LedgerAccess.check":
          if (mock.locked) throw Error("locked");
          return {};
        case "Camera.getPhoto":
          mock.cameras.push(options);
          if (mock.camera === "denied") throw Error("Camera permission denied");
          if (mock.camera === "cancel")
            throw Error("User cancelled photos app");
          return jpeg();
        case "Filesystem.writeFile":
          mock.writes.push(options);
          return { uri: "file:///cache/" + options.path };
        case "Filesystem.readdir":
          return {
            files: [{ name: "Folio-1000.json" }, { name: "unrelated.csv" }],
          };
        case "Filesystem.mkdir":
          return {};
        case "Filesystem.deleteFile":
          mock.deleted.push(options.path);
          return {};
        case "Share.share":
          mock.shares.push(options.files);
          if (mock.share === "cancel") throw Error("Share canceled");
          if (mock.share === "failure") throw Error("Error sharing item");
          return { activityType: "mock" };
        default:
          throw Error("Unexpected mock method " + method);
      }
    },
  };
}

const server = await preview({ preview: { host: "127.0.0.1", port: 4369 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const platform of ["android", "ios"]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    page.setDefaultTimeout(20000);
    const dialogs = [],
      errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("dialog", async (d) => {
      dialogs.push(d.message());
      await d.accept();
    });
    await page.addInitScript(installBridge, platform);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const cameraState = (mode) =>
      page.evaluate((value) => (window.bridgeTest.camera = value), mode);
    const shareState = (mode) =>
      page.evaluate((value) => (window.bridgeTest.share = value), mode);
    const verifyReading = async () => {
      const amount = page.getByLabel("Amount", { exact: true });
      await amount.waitFor({ timeout: 75000 });
      assert.equal(await amount.inputValue(), "18.25");
      assert.equal(
        await page.getByLabel("Merchant", { exact: true }).inputValue(),
        "GREEN MARKET",
      );
    };
    await page.goto(url);
    await click("Scan");
    await cameraState("denied");
    await Promise.all([page.waitForEvent("dialog"), click("Take a photo")]);
    assert.match(dialogs.pop(), /permission|camera|image/i);
    await cameraState("cancel");
    await click("Choose image");
    await cameraState("ok");
    await click("Take a photo");
    await verifyReading();
    const cameras = await page.evaluate(() => window.bridgeTest.cameras);
    assert.deepEqual(
      cameras.map((c) => c.source),
      ["CAMERA", "PHOTOS", "CAMERA"],
    );
    assert(
      cameras.every(
        (c) =>
          c.resultType === "dataUrl" &&
          !c.saveToGallery &&
          c.correctOrientation,
      ),
    );
    assert.deepEqual(dialogs, []);
    if (platform === "android") {
      await page.evaluate(() => (window.bridgeTest.locked = true));
      await Promise.all([page.waitForEvent("dialog"), click("Save receipt")]);
      assert.match(dialogs.pop(), /locked/);
      await page.evaluate(() => (window.bridgeTest.locked = false));
    }
    await click("Save receipt");
    await page.getByText("Receipt saved").waitFor();
    if (platform === "android") {
      await page.reload();
      await page.waitForFunction(() =>
        window.bridgeTest.listen("appRestoredResult"),
      );
      await page.evaluate(() => window.bridgeTest.recover());
      await verifyReading();
      // A late duplicate result must not replace an editable draft.
      await page
        .getByLabel("Merchant", { exact: true })
        .fill("Manual correction");
      await page.evaluate(() => window.bridgeTest.recover());
      await page.waitForFunction(() => window.bridgeTest.listen("backButton"));
      assert.equal(
        await page.getByLabel("Merchant", { exact: true }).inputValue(),
        "Manual correction",
      );
      await Promise.all([
        page.waitForEvent("dialog"),
        page.evaluate(() => window.bridgeTest.emit("backButton", {})),
      ]);
      assert.match(dialogs.pop(), /discard/i);
      await page.getByRole("dialog").waitFor({ state: "hidden" });
    }
    await page.getByText("1 receipt", { exact: true }).waitFor();
    await click("Settings");
    if (platform === "android") {
      await page.evaluate(() => (window.bridgeTest.locked = true));
      await Promise.all([
        page.waitForEvent("dialog"),
        click("Back up with images"),
      ]);
      assert.ok(dialogs.pop());
      assert.equal(
        await page.evaluate(() => window.bridgeTest.writes.length),
        0,
      );
      await page.evaluate(() => (window.bridgeTest.locked = false));
    }
    await click("Back up with images");
    await page.waitForFunction(() => window.bridgeTest.shares.length === 1);
    await shareState("cancel");
    await click("Export all as CSV");
    await page.waitForFunction(() => window.bridgeTest.shares.length === 2);
    await shareState("failure");
    await Promise.all([
      page.waitForEvent("dialog"),
      click("Export all as CSV"),
    ]);
    assert.equal(
      dialogs.length,
      1,
      "Only genuine export errors should trigger an alert",
    );
    assert.match(dialogs.pop(), /export|share|failed/i);
    const { writes, shares, deleted } = await page.evaluate(() => ({
      deleted: window.bridgeTest.deleted,
      writes: window.bridgeTest.writes,
      shares: window.bridgeTest.shares,
    }));
    assert.equal(writes.length, 3);
    for (const [i, file] of writes.entries()) {
      assert.equal(file.directory, "CACHE");
      assert.match(file.path, /^folio-exports\/Folio-[\w-]+\.(json|csv)$/);
      assert.deepEqual(shares[i], ["file:///cache/" + file.path]);
    }
    // Android readers can open a shared file after the chooser returns.
    // Only the successful Android handoff gets deferred deletion.
    assert.deepEqual(deleted, [
      "folio-exports/Folio-1000.json",
      ...writes.slice(platform === "android" ? 1 : 0).map((file) => file.path),
    ]);
    const vault = JSON.parse(writes[0].data);
    assert.equal(vault.entries.length, 1);
    assert.equal(vault.entries[0].cents, 1825);
    assert.match(vault.entries[0].image, /^data:image\/jpeg;base64,/);
    assert.match(writes[1].data, /USD,18\.25/);
    assert.deepEqual(errors, []);
    if (platform === "android") {
      await page.evaluate(() => sessionStorage.setItem("edition", "cloud"));
      await page.reload();
      await page.getByLabel("Password").waitFor();
      assert.equal(await page.locator("nav").count(), 0);
      await page.evaluate(() => sessionStorage.setItem("deny", "1"));
      await page.reload();
      await page.getByRole("alert").waitFor();
      assert.equal(await page.locator("nav").count(), 0);
    }
    await page.close();
    console.log(
      "PASS " +
        platform +
        " mock bridge: permission denial, cancellation, OCR, CSV, photo backup, cache cleanup and sharing errors" +
        (platform === "android" ? ", activity recovery and hardware Back" : ""),
    );
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
