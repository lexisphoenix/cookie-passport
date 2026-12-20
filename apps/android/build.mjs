import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const extDist = path.resolve("../extension/dist");
const outDir = path.resolve("dist");
const firefoxDir = path.join(outDir, "firefox-android");
const edgeDir = path.join(outDir, "edge-android");

if (!fs.existsSync(extDist)) {
  throw new Error("Extension dist missing. Build @eu-consent-passport/extension first.");
}

if (process.argv.includes("--check")) {
  const m = JSON.parse(fs.readFileSync(path.join(extDist, "manifest.json"), "utf8"));
  if (m.manifest_version !== 3) throw new Error("Expected Manifest V3");
  console.log("Android WebExtension source manifest verified (MV3).");
  process.exit(0);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(firefoxDir, { recursive: true });
fs.mkdirSync(edgeDir, { recursive: true });

// 1. Firefox for Android (AMO MV3 with gecko & gecko_android metadata + scripts background)
fs.cpSync(extDist, firefoxDir, { recursive: true });
const ffManifest = JSON.parse(fs.readFileSync(path.join(firefoxDir, "manifest.json"), "utf8"));
ffManifest.browser_specific_settings = {
  gecko: {
    id: "passport@eu-consent-passport.org",
    strict_min_version: "128.0"
  },
  gecko_android: {
    strict_min_version: "128.0"
  }
};
// Firefox MV3 supports background.scripts alongside service_worker for reliable Android event pages
ffManifest.background = {
  scripts: ["background.js"],
  type: "module"
};
fs.writeFileSync(path.join(firefoxDir, "manifest.json"), JSON.stringify(ffManifest, null, 2) + "\n");

// 2. Microsoft Edge for Android (Chromium MV3)
fs.cpSync(extDist, edgeDir, { recursive: true });

// Package distributable archives (.xpi for Firefox Android, .zip for Edge Add-ons)
try {
  execSync(`zip -rq ../eu-consent-passport-firefox-android.xpi .`, { cwd: firefoxDir });
  execSync(`zip -rq ../eu-consent-passport-edge-android.zip .`, { cwd: edgeDir });
  console.log("Packaged Android builds:");
  console.log(" -", path.join(outDir, "eu-consent-passport-firefox-android.xpi"));
  console.log(" -", path.join(outDir, "eu-consent-passport-edge-android.zip"));
} catch {
  console.log("zip CLI not available; unpacked Android builds ready in", outDir);
}
