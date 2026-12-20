import fs from "node:fs";
import path from "node:path";

const src = path.resolve("../extension/dist-safari");
const dest = path.resolve("Resources/WebExtension");

if (!fs.existsSync(src)) {
  throw new Error("Safari extension bundle missing. Build @eu-consent-passport/extension first.");
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.cpSync(src, dest, { recursive: true });

console.log("Synced Safari Web Extension resources to", dest);
