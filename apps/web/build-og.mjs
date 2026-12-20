import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const outPng = path.resolve("public/og-cover.png");
const tmpHtml = path.resolve(".tmp-og.html");

// Also copy the 1.2 KB SDK bundle into public/sdk/passport.js so cookiepassport.org/sdk/passport.js works live
const sdkSrc = path.resolve("../../packages/sdk/dist/index.global.js");
if (fs.existsSync(sdkSrc)) {
  fs.mkdirSync(path.resolve("public/sdk"), { recursive: true });
  fs.copyFileSync(sdkSrc, path.resolve("public/sdk/passport.js"));
}

if (!fs.existsSync(CHROME)) {
  console.log("Chrome not found; skipping OG PNG render.");
  process.exit(0);
}

const stars = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 - 90) * (Math.PI / 180);
  const cx = 64 + Math.cos(a) * 51;
  const cy = 64 + Math.sin(a) * 51;
  return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.4" fill="#F4C430"/>`;
}).join("");

fs.writeFileSync(
  tmpHtml,
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; }
    body {
      margin: 0; width: 1200px; height: 630px; overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0b3278; color: #ffffff; padding: 64px 74px;
      display: flex; flex-direction: column; justify-content: space-between;
    }
    .top { display: flex; align-items: center; gap: 20px; }
    .brand { font-size: 26px; font-weight: 800; letter-spacing: -0.02em; }
    .sub { font-size: 16px; color: #fce79a; font-weight: 600; }
    h1 { margin: 0; font-size: 62px; line-height: 1.06; letter-spacing: -0.03em; max-width: 920px; }
    p { margin: 18px 0 0; font-size: 23px; color: #d6e3fb; max-width: 860px; line-height: 1.4; }
    .foot { display: flex; justify-content: space-between; align-items: center; font-size: 18px; font-weight: 700; color: #f4c430; }
  </style></head><body>
    <div class="top">
      <svg viewBox="0 0 128 128" width="76" height="76">
        <rect x="2" y="2" width="124" height="124" rx="28" fill="#08245B" stroke="#F4C430" stroke-width="3"/>
        ${stars}
        <path d="M64 31a33 33 0 1 0 31.8 41.5 11.6 11.6 0 0 1-12.5-12.5 11.6 11.6 0 0 1-10.9-14.8A11.6 11.6 0 0 1 64 31Z" fill="#FFFFFF"/>
        <circle cx="51" cy="57" r="4.3" fill="#0B3278"/><circle cx="62" cy="76" r="4.3" fill="#0B3278"/>
        <circle cx="47" cy="74" r="3.6" fill="#0B3278"/><circle cx="76" cy="73" r="4.0" fill="#0B3278"/>
        <line x1="35" y1="93" x2="93" y2="35" stroke="#F4C430" stroke-width="9" stroke-linecap="round"/>
      </svg>
      <div><div class="brand">Cookie Passport</div><div class="sub">EU Cookie-Free Standard</div></div>
    </div>
    <div>
      <h1>Browse Cookie-Free. Set your 3 EU rules once.</h1>
      <p>Honest GDPR consent via official CMP APIs &amp; 1.2 KB open SDK — zero fake clicks, plain-language Cookie Buddy guidance.</p>
    </div>
    <div class="foot">
      <span>cookiepassport.eu · cookiepassport.org</span>
      <span>0 cookies · Open Standard</span>
    </div>
  </body></html>`
);

try {
  execFileSync(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      "--window-size=1200,630",
      "--force-device-scale-factor=1",
      `--screenshot=${outPng}`,
      `file://${tmpHtml}`
    ],
    { stdio: "pipe" }
  );
  console.log("Generated Open Graph cover:", outPng);
} finally {
  fs.rmSync(tmpHtml, { force: true });
}

// Generate lightweight edge asset map for Cloudflare Worker deployment via `cf deploy`
const pubDir = path.resolve("public");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};
const entries = {};
function walk(dir, prefix = "") {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = `${prefix}/${name}`;
    if (fs.statSync(full).isDirectory()) {
      walk(full, rel);
    } else {
      const ext = path.extname(name);
      const isBinary = ext === ".png";
      entries[rel] = {
        contentType: MIME[ext] || "application/octet-stream",
        encoding: isBinary ? "base64" : "utf8",
        body: fs.readFileSync(full, isBinary ? "base64" : "utf8")
      };
    }
  }
}
walk(pubDir);
fs.writeFileSync(
  path.resolve("generated-assets.mjs"),
  `export const STATIC_ASSETS = ${JSON.stringify(entries)};\n`,
  "utf8"
);
console.log("Generated edge asset bundle with", Object.keys(entries).length, "files.");
