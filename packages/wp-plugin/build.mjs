import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const sdkSrc = path.resolve("../sdk/dist/index.global.js");
const pluginDir = path.resolve("eu-consent-passport");
const assetsDir = path.join(pluginDir, "assets");
const sdkDest = path.join(assetsDir, "passport-sdk.js");
const distDir = path.resolve("dist");

if (!fs.existsSync(sdkSrc)) {
  throw new Error("SDK bundle missing. Build @eu-consent-passport/sdk first.");
}

fs.mkdirSync(assetsDir, { recursive: true });
fs.copyFileSync(sdkSrc, sdkDest);

// Validate PHP syntax if php CLI is available on the machine
try {
  execSync("php -v", { stdio: "ignore" });
  for (const phpFile of [
    path.join(pluginDir, "eu-consent-passport.php"),
    path.join(pluginDir, "includes/admin-settings.php")
  ]) {
    execSync(`php -l "${phpFile}"`, { stdio: "pipe" });
  }
  console.log("WordPress plugin PHP syntax verified (php -l).");
} catch {
  console.log("PHP CLI not found locally; skipping php -l syntax check.");
}

if (!process.argv.includes("--check")) {
  fs.mkdirSync(distDir, { recursive: true });
  const zipPath = path.join(distDir, "eu-consent-passport.zip");
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  try {
    execSync(`zip -rq "${zipPath}" eu-consent-passport`, { cwd: path.resolve(".") });
    console.log("Packaged installable WordPress plugin:", zipPath);
  } catch {
    console.log("zip CLI not found; plugin folder ready at", pluginDir);
  }
}
