import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const dist = path.resolve("dist");
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, "icons"), { recursive: true });

await esbuild.build({
  entryPoints: {
    background: "src/background.ts",
    onboarding: "src/onboarding.ts",
    popup: "src/popup.ts"
  },
  bundle: true,
  minify: false,
  format: "esm",
  outdir: dist,
  target: ["chrome120", "firefox121", "safari17"]
});

await esbuild.build({
  entryPoints: {
    "content-isolated": "src/content-isolated.ts",
    "content-main": "src/content-main.ts"
  },
  bundle: true,
  minify: false,
  format: "iife",
  outdir: dist,
  target: ["chrome120", "firefox121", "safari17"]
});

for (const file of ["manifest.json", "gpc-rules.json"]) {
  fs.copyFileSync(path.resolve(file), path.join(dist, file));
}
for (const file of ["onboarding.html", "popup.html"]) {
  fs.copyFileSync(path.resolve("src", file), path.join(dist, file));
}
fs.copyFileSync(path.resolve("src/styles/ui.css"), path.join(dist, "ui.css"));
fs.cpSync(path.resolve("_locales"), path.join(dist, "_locales"), { recursive: true });

// Render crisp Cookie-Only EU Favicon PNGs (no dark outer box/border!) via Chrome Headless
function renderIconViaChrome(size, outFile) {
  const tmpHtml = path.join(dist, `_icon_${size}.html`);
  // Pure bitten EU-Cobalt cookie + crisp white chips + bright EU-Gold diagonal slash on 100% transparent background
  fs.writeFileSync(
    tmpHtml,
    `<!doctype html><html><body style="margin:0;width:${size}px;height:${size}px;overflow:hidden;background:transparent;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="${size}" height="${size}">
        <path d="M64 10a54 54 0 1 0 52 68 19 19 0 0 1-20.5-20.5A19 19 0 0 1 77.6 33.2 19 19 0 0 1 64 10Z" fill="#0B3278"/>
        <circle cx="43" cy="52" r="7.2" fill="#FFFFFF"/>
        <circle cx="61" cy="84" r="7.2" fill="#FFFFFF"/>
        <circle cx="37" cy="81" r="6.0" fill="#FFFFFF"/>
        <circle cx="85" cy="79" r="6.8" fill="#FFFFFF"/>
        <line x1="18" y1="110" x2="110" y2="18" stroke="#F4C430" stroke-width="14" stroke-linecap="round"/>
      </svg>
    </body></html>`
  );
  try {
    execFileSync(
      CHROME,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--default-background-color=00000000",
        `--window-size=${size},${size}`,
        "--force-device-scale-factor=1",
        `--screenshot=${outFile}`,
        `file://${tmpHtml}`
      ],
      { stdio: "pipe" }
    );
  } finally {
    fs.rmSync(tmpHtml, { force: true });
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
function generateFallbackIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  const rOuter = size * 0.46;
  const rRingOut = size * 0.31;
  const rRingIn = size * 0.21;
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - cx, y - cy);
      const px = rowStart + 1 + x * 4;
      if (d <= rOuter) {
        const gold = d <= rRingOut && d >= rRingIn;
        raw[px] = gold ? 244 : 11;
        raw[px + 1] = gold ? 196 : 50;
        raw[px + 2] = gold ? 48 : 120;
        raw[px + 3] = 255;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

const hasChrome = fs.existsSync(CHROME);
for (const size of [16, 48, 128]) {
  const outFile = path.join(dist, "icons", `icon-${size}.png`);
  if (hasChrome) {
    renderIconViaChrome(size, outFile);
  } else {
    fs.writeFileSync(outFile, generateFallbackIconPng(size));
  }
}

// Build Safari Web Extension variant (iOS / iPadOS / macOS 17+) with nativeMessaging enabled
const distSafari = path.resolve("dist-safari");
fs.rmSync(distSafari, { recursive: true, force: true });
fs.cpSync(dist, distSafari, { recursive: true });

const safariManifest = JSON.parse(fs.readFileSync(path.join(distSafari, "manifest.json"), "utf8"));
safariManifest.permissions = Array.from(
  new Set([...(safariManifest.permissions || []), "nativeMessaging"])
);
safariManifest.background = {
  service_worker: "background.js",
  type: "module",
  persistent: false
};
fs.writeFileSync(
  path.join(distSafari, "manifest.json"),
  JSON.stringify(safariManifest, null, 2) + "\n"
);

console.log("Built EU Consent Passport MV3 extension into", dist, "and Safari bundle into", distSafari);
