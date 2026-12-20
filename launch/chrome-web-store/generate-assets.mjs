import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const outDir = path.resolve("launch/chrome-web-store/assets");
const tmpDir = path.resolve("launch/chrome-web-store/.tmp-render");
fs.rmSync(tmpDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

function cookieFreeSeal(size) {
  const stars = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 - 90) * (Math.PI / 180);
    const cx = 64 + Math.cos(a) * 51;
    const cy = 64 + Math.sin(a) * 51;
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3.4" fill="#F4C430"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="${size}" height="${size}">
    <rect x="2" y="2" width="124" height="124" rx="28" fill="#0B3278"/>
    ${stars}
    <path d="M64 31a33 33 0 1 0 31.8 41.5 11.6 11.6 0 0 1-12.5-12.5 11.6 11.6 0 0 1-10.9-14.8A11.6 11.6 0 0 1 64 31Z" fill="#FFFFFF"/>
    <circle cx="51" cy="57" r="4.3" fill="#0B3278"/>
    <circle cx="62" cy="76" r="4.3" fill="#0B3278"/>
    <circle cx="47" cy="74" r="3.6" fill="#0B3278"/>
    <circle cx="76" cy="73" r="4.0" fill="#0B3278"/>
    <line x1="35" y1="93" x2="93" y2="35" stroke="#F4C430" stroke-width="9" stroke-linecap="round"/>
  </svg>`;
}

function renderHtmlToPng(name, html, width, height) {
  const htmlPath = path.join(tmpDir, `${name}.html`);
  const pngPath = path.join(outDir, `${name}.png`);
  fs.writeFileSync(htmlPath, html, "utf8");
  execFileSync(
    CHROME,
    [
      "--headless=new",
      "--disable-gpu",
      "--hide-scrollbars",
      `--window-size=${width},${height}`,
      "--force-device-scale-factor=1",
      `--screenshot=${pngPath}`,
      `file://${htmlPath}`
    ],
    { stdio: "pipe" }
  );
  console.log("Generated", pngPath, `(${width}x${height})`);
}

const BASE = `
  * { box-sizing: border-box; }
  body {
    margin: 0; width: 1280px; height: 800px; overflow: hidden;
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #0b1932; background: #f3f5fa; -webkit-font-smoothing: antialiased;
  }
  .canvas {
    width: 1280px; height: 800px; display: flex; flex-direction: column;
  }
  .eu-band {
    background: #0b3278; color: #ffffff; padding: 34px 56px 32px;
    border-bottom: 4px solid #f4c430;
    display: flex; align-items: center; justify-content: space-between; gap: 24px;
  }
  .eu-left { display: flex; align-items: center; gap: 20px; }
  h1 { margin: 0; font-size: 34px; letter-spacing: -0.025em; line-height: 1.12; }
  .sub { margin: 6px 0 0; font-size: 16px; color: #d6e3fb; }
  .stamp {
    background: #f4c430; color: #0b3278; padding: 8px 16px; border-radius: 999px;
    font-size: 13px; font-weight: 800; letter-spacing: 0.02em; white-space: nowrap;
  }
  .body { flex: 1; padding: 34px 56px 40px; display: flex; flex-direction: column; justify-content: center; }
  .pill { display: inline-flex; align-items: center; padding: 4px 11px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .pill-ok { background: #e4f6f1; color: #0c6b58; }
  .pill-blue { background: #ebf1fc; color: #0b3278; }
  .pill-gold { background: #fef7db; color: #7c5800; }
  .pill-muted { background: #e8edf6; color: #475569; }
`;

// Screenshot 1: Cookie-Free EU Passport — 3 Rules (EN + ES ready)
renderHtmlToPng(
  "screenshot-1-3-patrones",
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
    .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
    .card {
      background: #ffffff; border: 1.5px solid #d5deec; border-radius: 14px;
      padding: 24px; display: flex; flex-direction: column; justify-content: space-between; min-height: 490px;
    }
    .card.primary { border-color: #0b3278; }
    .card h2 { margin: 0 0 8px; font-size: 20px; letter-spacing: -0.015em; }
    .card p { margin: 0 0 18px; font-size: 13.5px; color: #475569; line-height: 1.45; }
    .row {
      display: flex; justify-content: space-between; align-items: center;
      padding: 11px 13px; background: #f8fafd; border: 1px solid #e3e9f3;
      border-radius: 9px; margin-bottom: 9px; font-size: 13px; font-weight: 600;
    }
    .row.sel { background: #ebf1fc; border-color: #0b3278; color: #0b3278; }
    .v-ok { color: #0c6b58; } .v-blue { color: #0b3278; } .v-off { color: #64748b; }
  </style></head><body><div class="canvas">
    <div class="eu-band">
      <div class="eu-left">
        ${cookieFreeSeal(64)}
        <div>
          <h1>Browse Cookie-Free. Set your 3 EU rules once.</h1>
          <p class="sub">Honest GDPR consent delivered via open standards &amp; official CMP APIs — zero fake clicks. EN &amp; ES included.</p>
        </div>
      </div>
      <span class="stamp">COOKIE-FREE SEAL · EU</span>
    </div>
    <div class="body">
      <div class="grid3">
        <div class="card primary">
          <div>
            <h2>Standard EU Websites</h2>
            <p>E-commerce, SaaS &amp; blogs. Support sites with clean 1st-party analytics while blocking ad profiling.</p>
            <div class="row"><span>Essential (ePrivacy)</span><span class="v-ok">Always on</span></div>
            <div class="row"><span>Functional</span><span class="v-ok">Allowed</span></div>
            <div class="row sel"><span>Analytics</span><span class="v-blue">1st-party only</span></div>
            <div class="row"><span>Ad profiling</span><span class="v-off">Blocked</span></div>
            <div class="row"><span>Legitimate interest</span><span class="v-off">Auto-object</span></div>
          </div>
          <span class="pill pill-blue" style="align-self:flex-start;">Google Consent Mode v2</span>
        </div>
        <div class="card">
          <div>
            <h2>Consent-or-Pay Media</h2>
            <p>Transparent value-exchange rules aligned with EDPB Opinion 08/2024 for European publishers.</p>
            <div class="row sel"><span>Contextual ads only</span><span class="v-blue">Active</span></div>
            <div class="row"><span>Accept to read free</span><span class="v-off">60-day TTL</span></div>
            <div class="row"><span>Show subscription</span><span class="v-off">Clean choice</span></div>
            <div class="row"><span>Ask once per site</span><span class="v-off">Zero dark patterns</span></div>
          </div>
          <span class="pill pill-gold" style="align-self:flex-start;">EDPB Third Way</span>
        </div>
        <div class="card">
          <div>
            <h2>Trust &amp; Vendor Cap</h2>
            <p>Separate clean sites using 4 tools from AdTech networks sharing data with 800+ third parties.</p>
            <div class="row sel"><span>Max third-party vendors</span><span class="v-blue">Up to 20</span></div>
            <div class="row"><span>On cap exceeded</span><span class="v-blue">Clean 1-click bar</span></div>
            <div class="row"><span>Trusted domains</span><span class="v-ok">myshop.eu</span></div>
            <div class="row"><span>Cross-device sync</span><span class="v-ok">AES-256-GCM</span></div>
          </div>
          <span class="pill pill-ok" style="align-self:flex-start;">100% Local · Zero Telemetry</span>
        </div>
      </div>
    </div>
  </div></body></html>`,
  1280,
  800
);

// Screenshot 2: Instant 0-Banner Resolution + GDPR Receipt Popup
renderHtmlToPng(
  "screenshot-2-recibo-y-popup",
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
    .split { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 28px; align-items: stretch; }
    .win { background: #ffffff; border: 1.5px solid #d5deec; border-radius: 14px; overflow: hidden; }
    .wbar { height: 38px; background: #f8fafd; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; padding: 0 14px; gap: 8px; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: #cbd5e1; }
    .url { margin-left: 10px; background: #ffffff; border: 1px solid #d8e0ec; border-radius: 6px; padding: 3px 12px; font-size: 12px; color: #5a6a82; }
    .wbody { padding: 24px; }
    .code { background: #0b1932; color: #e2e8f0; border-radius: 10px; padding: 14px 16px; font-family: ui-monospace, Menlo, monospace; font-size: 12.5px; line-height: 1.55; }
    .popup { background: #ffffff; border: 1.5px solid #0b3278; border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; }
    .p-top { background: #0b3278; color: #ffffff; padding: 14px 18px; display: flex; align-items: center; justify-content: space-between; }
    .p-content { padding: 18px; flex: 1; }
    .cat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 14px 0; }
    .cat { background: #f8fafd; border: 1px solid #d8e0ec; border-radius: 8px; padding: 9px 11px; display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 600; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 12px; color: #5a6a82; }
    .meta strong { display: block; color: #0b1932; font-size: 13px; margin-top: 2px; }
    .pbtn { margin-top: 10px; padding: 10px; border-radius: 8px; text-align: center; font-weight: 700; font-size: 13px; }
  </style></head><body><div class="canvas">
    <div class="eu-band">
      <div class="eu-left">
        ${cookieFreeSeal(64)}
        <div>
          <h1>Zero banners on screen. Auditable GDPR receipt in 1 click.</h1>
          <p class="sub">Websites get clean metrics &amp; Consent Mode v2 in under 5 ms — you keep 1-click revocation (Art. 7.3).</p>
        </div>
      </div>
      <span class="stamp">2.4 ms · ART. 7.1 + 7.3</span>
    </div>
    <div class="body">
      <div class="split">
        <div class="win">
          <div class="wbar"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="url">https://euroshop.eu/catalog</span></div>
          <div class="wbody">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <strong style="font-size:19px;">EuroShop.eu</strong>
              <span class="pill pill-ok">Resolved via Open SDK (0 banners)</span>
            </div>
            <div style="font-size:13px;font-weight:700;margin-bottom:6px;color:#3e4d65;">Google Consent Mode v2 updated automatically</div>
            <div class="code">{ "security_storage": "granted", "functionality_storage": "granted",
  "analytics_storage": "granted", "ad_storage": "denied",
  "ad_user_data": "denied", "ad_personalization": "denied" }</div>
            <div style="font-size:13px;font-weight:700;margin:16px 0 6px;color:#3e4d65;">Auditable GDPR Receipt delivered to site</div>
            <div class="code">{ "receiptId": "eucp_m9k2p8_a4f91c", "siteId": "euroshop.eu",
  "policyVersion": "2026-01", "matchedPattern": "standard",
  "thirdPartyVendorCount": 6 }</div>
          </div>
        </div>
        <div class="popup">
          <div class="p-top">
            <div style="display:flex;align-items:center;gap:10px;">
              ${cookieFreeSeal(30)}
              <div><strong style="font-size:14px;display:block;">EU Consent Passport</strong><span style="font-size:11px;color:#fce79a;">Cookie-Free Control</span></div>
            </div>
            <span style="background:#f4c430;color:#0b3278;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:800;">EN | ES</span>
          </div>
          <div class="p-content">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:17px;">euroshop.eu</strong>
              <span class="pill pill-ok">Cookie-Free</span>
            </div>
            <div style="font-size:12.5px;color:#475569;margin-top:4px;">Resolved via Open Standard SDK — 0 banners</div>
            <div class="cat-grid">
              <div class="cat"><span>Essential</span><span style="color:#0c6b58;">Allowed</span></div>
              <div class="cat"><span>Functional</span><span style="color:#0c6b58;">Allowed</span></div>
              <div class="cat"><span>Analytics</span><span style="color:#0b3278;">1st-party</span></div>
              <div class="cat"><span>Ads</span><span style="color:#64748b;">Blocked</span></div>
            </div>
            <div class="meta">
              <div>Declared vendors<strong>6</strong></div>
              <div>Valid until<strong>17 Jun 2027</strong></div>
              <div>Applied rule<strong>standard</strong></div>
              <div>GDPR receipt<strong>eucp_m9k2p8…</strong></div>
            </div>
            <div class="pbtn" style="background:#f3f5fa;border:1px solid #b9c6dc;color:#0b1932;">Trust this site</div>
            <div class="pbtn" style="background:#fdecef;border:1px solid #f6c0cd;color:#b4183a;">Revoke consent (GDPR Art. 7.3)</div>
          </div>
        </div>
      </div>
    </div>
  </div></body></html>`,
  1280,
  800
);

// Screenshot 3: Programmatic EU CMP Bridge + Business Value
renderHtmlToPng(
  "screenshot-3-puente-cmp",
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${BASE}
    .cmp-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; margin-bottom: 24px; }
    .cmp { background: #ffffff; border: 1.5px solid #d5deec; border-radius: 12px; padding: 18px 12px; text-align: center; }
    .cmp strong { display: block; font-size: 15px; color: #0b3278; margin-bottom: 5px; }
    .cmp span { font-size: 11px; color: #5a6a82; font-family: ui-monospace, monospace; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
    .panel { background: #ffffff; border: 1.5px solid #d5deec; border-radius: 14px; padding: 26px; }
    .panel h3 { margin: 12px 0 10px; font-size: 19px; }
    .panel ul { margin: 0; padding-left: 18px; color: #3e4d65; font-size: 14.5px; line-height: 1.8; }
  </style></head><body><div class="canvas">
    <div class="eu-band">
      <div class="eu-left">
        ${cookieFreeSeal(64)}
        <div>
          <h1>Works across Europe’s leading CMPs — no DOM click hacks</h1>
          <p class="sub">Calls official CMP JavaScript APIs directly + ships a 1.2 KB open SDK, GTM Template &amp; WordPress plugin.</p>
        </div>
      </div>
      <span class="stamp">IAB TCF v2.2 READY</span>
    </div>
    <div class="body">
      <div class="cmp-row">
        <div class="cmp"><strong>Didomi</strong><span>openTransaction()</span></div>
        <div class="cmp"><strong>OneTrust</strong><span>UpdateConsent()</span></div>
        <div class="cmp"><strong>Cookiebot</strong><span>submitCustomConsent</span></div>
        <div class="cmp"><strong>Usercentrics</strong><span>updateServices()</span></div>
        <div class="cmp"><strong>Complianz</strong><span>cmplz_set_consent</span></div>
        <div class="cmp"><strong>iubenda</strong><span>setPreferences()</span></div>
      </div>
      <div class="two">
        <div class="panel">
          <span class="pill pill-ok">For European users</span>
          <h3>Clean browsing without dark patterns</h3>
          <ul>
            <li>Configure 3 intuitive EU rules once in English or Spanish.</li>
            <li>No fragile button-click automation or broken layouts.</li>
            <li>Local GDPR receipt history with instant 1-click revocation.</li>
            <li>Zero servers, zero telemetry, zero data collection.</li>
          </ul>
        </div>
        <div class="panel">
          <span class="pill pill-blue">For European websites &amp; publishers</span>
          <h3>Better legal metrics &amp; faster Core Web Vitals</h3>
          <ul>
            <li>Recover legal 1st-party analytics from banner-fatigued visitors.</li>
            <li>Valid TC Strings &amp; audit logs generated by your own CMP.</li>
            <li>Drop-in 1.2 KB SDK, Google Tag Manager Template &amp; WP plugin.</li>
            <li>Honest value-exchange for Consent-or-Pay &amp; contextual ads.</li>
          </ul>
        </div>
      </div>
    </div>
  </div></body></html>`,
  1280,
  800
);

// Small Promo Tile 440x280
renderHtmlToPng(
  "promo-tile-440x280",
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; }
    body {
      margin: 0; width: 440px; height: 280px; overflow: hidden;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0b3278; color: #ffffff;
      border-bottom: 5px solid #f4c430;
      padding: 26px 28px; display: flex; flex-direction: column; justify-content: space-between;
    }
    .top { display: flex; align-items: center; gap: 12px; }
    .brand { font-size: 13px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: #f4c430; }
    h1 { margin: 0; font-size: 27px; line-height: 1.14; letter-spacing: -0.025em; }
    p { margin: 8px 0 0; font-size: 13.5px; color: #d6e3fb; }
    .tags { display: flex; gap: 6px; }
    .tag { background: rgba(255,255,255,0.14); padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  </style></head><body>
    <div class="top">${cookieFreeSeal(38)}<span class="brand">EU Consent Passport</span></div>
    <div>
      <h1>Browse Cookie-Free. Set your EU rules once.</h1>
      <p>3 honest patterns · Zero fake clicks · EN &amp; ES</p>
    </div>
    <div class="tags">
      <span class="tag">GDPR + TCF v2.2</span>
      <span class="tag">100% Local</span>
      <span class="tag">1-Click Revoke</span>
    </div>
  </body></html>`,
  440,
  280
);

fs.rmSync(tmpDir, { recursive: true, force: true });
