import sharp from "sharp";
import { globSync, writeFileSync } from "node:fs";
const path = "public/icon.svg";
for (const file of globSync([
  "android/app/src/main/res/mipmap-*/*.png",
  "android/app/src/main/res/drawable*/splash.png",
  "ios/App/App/Assets.xcassets/*/*.png",
])) {
  const { width, height } = await sharp(file).metadata();
  const splash = file.includes("splash");
  const size = splash ? Math.round(Math.min(width, height) * 0.18) : width;
  const icon = await sharp(path, { density: 180 })
    .resize(size)
    .removeAlpha()
    .png()
    .toBuffer();
  if (file.startsWith("android") && !splash && !file.includes("foreground")) {
    const r = file.includes("round") ? size / 2 : size * 0.22;
    const mask = Buffer.from(
      `<svg width="${size}" height="${size}"><rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="${r}" fill="white"/></svg>`,
    );
    writeFileSync(
      file,
      await sharp(icon)
        .ensureAlpha()
        .composite([{ input: mask, blend: "dest-in" }])
        .png()
        .toBuffer(),
    );
    continue;
  }
  writeFileSync(
    file,
    splash
      ? await sharp({
          create: { width, height, channels: 3, background: "#603be2" },
        })
          .composite([{ input: icon }])
          .png()
          .toBuffer()
      : icon,
  );
}
