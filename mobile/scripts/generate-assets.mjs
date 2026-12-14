#!/usr/bin/env node
/**
 * Builds every app icon and splash image from the husky sources in assets/.
 *
 *   cd mobile && npm run assets
 *
 * Why not @capacitor/assets: it writes the adaptive-icon layers at the legacy
 * 48 dp size and scales them up with an <inset>, so launchers showed a blurry
 * husky, and its ear tips poked out of the circular safe zone. Here each layer
 * is drawn at its real size for every density.
 *
 * Inputs (keep these; they are the only sources):
 *   assets/icon-only.png        1024², opaque white square with the husky (iOS icon, Play icon)
 *   assets/icon-foreground.png  1024², the husky alone on transparency
 *
 * Outputs:
 *   android/app/src/main/res/mipmap-<d>/ic_launcher{,_round,_foreground}.png
 *   android/app/src/main/res/mipmap-anydpi-v26/ic_launcher{,_round}.xml
 *   android/app/src/main/res/drawable-<d>/splash_icon.png      Android 12+ splash icon
 *   android/app/src/main/res/drawable*\/splash.png              legacy launch background
 *   ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png
 *   ios/App/App/Assets.xcassets/Splash.imageset/*.png
 *   store/play-icon-512.png, store/feature-graphic-1024x500.png   (Play Console uploads)
 */
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const res = path.join(root, "android/app/src/main/res");
const iosAssets = path.join(root, "ios/App/App/Assets.xcassets");
const FOREGROUND = path.join(root, "assets/icon-foreground.png");
const ICON_ONLY = path.join(root, "assets/icon-only.png");

const LIGHT_BG = "#ffffff";
const DARK_BG = "#0b0c0e";

/** Android density buckets (ldpi is left to the system to scale from mdpi). */
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/** The husky cropped to its own outline, plus how far it reaches from its centre. */
async function loadMark() {
  const { data, info } = await sharp(FOREGROUND).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, minY = info.height, maxX = 0, maxY = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const box = { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  const cx = minX + box.width / 2;
  const cy = minY + box.height / 2;
  let radius = 0;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 40) radius = Math.max(radius, Math.hypot(x - cx, y - cy));
    }
  }
  const buffer = await sharp(FOREGROUND).extract(box).png().toBuffer();
  return { buffer, width: box.width, height: box.height, radius };
}

/**
 * The husky centred on a `size` canvas so that its furthest pixel sits
 * `reach` × size from the centre (a circle mask of that radius never clips it).
 */
async function markOnCanvas(mark, size, reach, background = { r: 0, g: 0, b: 0, alpha: 0 }) {
  const scale = (reach * size) / mark.radius;
  const w = Math.max(1, Math.round(mark.width * scale));
  const h = Math.max(1, Math.round(mark.height * scale));
  const resized = await sharp(mark.buffer).resize(w, h, { kernel: "lanczos3" }).png().toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: resized, left: Math.round((size - w) / 2), top: Math.round((size - h) / 2) }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

function roundedMask(size, radius) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
  );
}

async function write(file, buffer) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, buffer);
}

async function android(mark) {
  // Adaptive icon: 108 dp layers. The launcher mask keeps at least the centre
  // 66 dp circle (radius 0.306 of the layer); 0.285 leaves the ears some air.
  for (const [bucket, d] of Object.entries(DENSITIES)) {
    const layer = Math.round(108 * d);
    await write(path.join(res, `mipmap-${bucket}/ic_launcher_foreground.png`), await markOnCanvas(mark, layer, 0.285));

    // Legacy icons (Android 7.x only): a white rounded square and a white circle.
    const legacy = Math.round(48 * d);
    const tile = await markOnCanvas(mark, legacy, 0.36, LIGHT_BG);
    const square = await sharp(tile).composite([{ input: roundedMask(legacy, legacy * 0.18), blend: "dest-in" }]).png().toBuffer();
    const round = await sharp(tile).composite([{ input: roundedMask(legacy, legacy / 2), blend: "dest-in" }]).png().toBuffer();
    await write(path.join(res, `mipmap-${bucket}/ic_launcher.png`), square);
    await write(path.join(res, `mipmap-${bucket}/ic_launcher_round.png`), round);
    await rm(path.join(res, `mipmap-${bucket}/ic_launcher_background.png`), { force: true });

    // Android 12+ splash (and the compat splash below 12): a 288 dp icon with
    // no background of its own, which shows inside a 192 dp circle.
    await write(path.join(res, `drawable-${bucket}/splash_icon.png`), await markOnCanvas(mark, Math.round(288 * d), 0.3));
  }
  await rm(path.join(res, "mipmap-ldpi"), { recursive: true, force: true });

  const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<!-- Generated by scripts/generate-assets.mjs -->
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
  await write(path.join(res, "mipmap-anydpi-v26/ic_launcher.xml"), Buffer.from(adaptive));
  await write(path.join(res, "mipmap-anydpi-v26/ic_launcher_round.xml"), Buffer.from(adaptive));

  // Legacy full-screen launch backgrounds (the theme's android:background).
  for (const dir of await readdir(res)) {
    if (!dir.startsWith("drawable")) continue;
    const file = path.join(res, dir, "splash.png");
    const meta = await sharp(file).metadata().catch(() => null);
    if (!meta) continue;
    const bg = dir.includes("night") ? DARK_BG : LIGHT_BG;
    const short = Math.min(meta.width, meta.height);
    const icon = await markOnCanvas(mark, Math.round(short * 0.5), 0.3);
    const out = await sharp({ create: { width: meta.width, height: meta.height, channels: 4, background: bg } })
      .composite([{ input: icon, gravity: "center" }])
      .flatten({ background: bg })
      .png({ compressionLevel: 9 })
      .toBuffer();
    await write(file, out);
  }
}

async function ios(mark) {
  // App Store icon: 1024², opaque (no alpha channel).
  await write(
    path.join(iosAssets, "AppIcon.appiconset/AppIcon-512@2x.png"),
    await sharp(ICON_ONLY).resize(1024, 1024).flatten({ background: LIGHT_BG }).removeAlpha().png().toBuffer(),
  );
  // Launch storyboard image: 2732² at every scale, husky ~22% of the side.
  for (const [scale, size] of [["1x", 2732], ["2x", 2732], ["3x", 2732]]) {
    for (const [suffix, bg] of [["", LIGHT_BG], ["-dark", DARK_BG]]) {
      const icon = await markOnCanvas(mark, Math.round(size * 0.22), 0.5);
      const out = await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
        .composite([{ input: icon, gravity: "center" }])
        .flatten({ background: bg })
        .png({ compressionLevel: 9 })
        .toBuffer();
      await write(path.join(iosAssets, `Splash.imageset/Default@${scale}~universal~anyany${suffix}.png`), out);
    }
  }
}

async function store(mark) {
  const dir = path.join(root, "store");
  await write(
    path.join(dir, "play-icon-512.png"),
    await sharp(ICON_ONLY).resize(512, 512, { kernel: "lanczos3" }).flatten({ background: LIGHT_BG }).png().toBuffer(),
  );
  // Feature graphic: 1024×500, no transparency. Husky left, name right.
  const husky = await markOnCanvas(mark, 420, 0.48);
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500">
  <style>
    .n { font: 600 76px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; fill: #111318; letter-spacing: -1px; }
    .b { fill: #2563eb; }
    .t { font: 400 34px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; fill: #4b5563; }
  </style>
  <text x="470" y="235" class="n">Repairs <tspan class="b">helper</tspan></text>
  <text x="474" y="300" class="t">Repair tickets, invoices and stock</text>
  <text x="474" y="345" class="t">for phone and computer shops</text>
</svg>`);
  await write(
    path.join(dir, "feature-graphic-1024x500.png"),
    await sharp({ create: { width: 1024, height: 500, channels: 3, background: "#f3f6fb" } })
      .composite([{ input: husky, left: 40, top: 40 }, { input: text, left: 0, top: 0 }])
      .removeAlpha()
      .png()
      .toBuffer(),
  );
}

const mark = await loadMark();
await android(mark);
await ios(mark);
await store(mark);
console.log("Icons and splash images written.");
