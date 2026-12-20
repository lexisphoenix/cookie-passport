import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLES, analyzeHtml, isSafePublicUrl } from "./lib/audit.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const sdkPath = path.resolve(__dirname, "../../packages/sdk/dist/index.global.js");
const PORT = Number(process.env.PORT) || 4190;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (req.method === "POST" && urlPath === "/api/audit") {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
      if (body.sampleId && SAMPLES[body.sampleId]) {
        const s = SAMPLES[body.sampleId];
        res.writeHead(200, { "Content-Type": MIME[".json"] });
        res.end(JSON.stringify({ ok: true, mode: "sample", report: analyzeHtml(s.url, s.html) }));
        return;
      }
      const safeUrl = isSafePublicUrl(String(body.url || "").trim());
      if (!safeUrl) {
        res.writeHead(400, { "Content-Type": MIME[".json"] });
        res.end(JSON.stringify({ ok: false, error: "Please enter a valid public URL (https://...)." }));
        return;
      }
      const resp = await fetch(safeUrl.toString(), {
        headers: { "User-Agent": "CookiePassportAuditor/1.0 (+https://cookiepassport.eu)" }
      });
      const html = (await resp.text()).slice(0, 512_000);
      res.writeHead(200, { "Content-Type": MIME[".json"] });
      res.end(JSON.stringify({ ok: true, mode: "live", report: analyzeHtml(safeUrl.toString(), html) }));
    } catch (err) {
      res.writeHead(502, { "Content-Type": MIME[".json"] });
      res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : "Audit failed" }));
    }
    return;
  }

  if (urlPath === "/sdk/passport.js" && fs.existsSync(sdkPath)) {
    res.writeHead(200, { "Content-Type": MIME[".js"] });
    fs.createReadStream(sdkPath).pipe(res);
    return;
  }

  const mapped =
    urlPath === "/"
      ? "index.html"
      : urlPath === "/privacy"
        ? "privacy.html"
        : urlPath === "/rfc"
          ? "rfc.html"
          : urlPath.replace(/^\/+/, "");

  const filePath = path.resolve(publicDir, mapped);
  if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 — Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Cookie Passport Web running at http://127.0.0.1:${PORT}`);
});
