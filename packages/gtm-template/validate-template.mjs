import fs from "node:fs";
import path from "node:path";

const tplPath = path.resolve("template.tpl");
const raw = fs.readFileSync(tplPath, "utf8");

const requiredSections = [
  "___INFO___",
  "___TEMPLATE_PARAMETERS___",
  "___SANDBOXED_JS_FOR_WEB_TEMPLATE___",
  "___WEB_PERMISSIONS___"
];

for (const sec of requiredSections) {
  if (!raw.includes(sec)) {
    throw new Error(`Missing required GTM template section: ${sec}`);
  }
}

// Validate JSON blocks inside INFO, TEMPLATE_PARAMETERS, WEB_PERMISSIONS
function extractSection(name) {
  const regex = new RegExp(`${name}\\s*([\\s\\S]*?)(?=___[A-Z_]+___|$)`);
  const match = raw.match(regex);
  if (!match) throw new Error(`Could not extract ${name}`);
  return match[1].trim();
}

const info = JSON.parse(extractSection("___INFO___"));
const params = JSON.parse(extractSection("___TEMPLATE_PARAMETERS___"));
const perms = JSON.parse(extractSection("___WEB_PERMISSIONS___"));

console.log(
  `GTM Template valid: "${info.displayName}" (${params.length} parameters, ${perms.length} permission groups)`
);
