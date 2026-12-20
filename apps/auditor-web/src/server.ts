import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SAMPLE_AUDITS, analyzeHtmlForCookieFriction } from "./analyzer.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "../public");
const PORT = Number(process.env.PORT) || 4180;

function isSafePublicUrl(raw: string): URL | null {
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const h = u.hostname.toLowerCase();
    // Block loopback, RFC1918 private networks, and link-local hosts (SSRF protection)
    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
      h === "::1" ||
      h === "[::1]"
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    total += (chunk as Buffer).length;
    if (total > 64_000) throw new Error("Request body too large");
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Record<string, unknown>;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (req.method === "GET" && urlPath === "/api/samples") {
    const list = Object.entries(SAMPLE_AUDITS).map(([id, s]) => ({
      id,
      label: s.label,
      url: s.url
    }));
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(list));
    return;
  }

  if (req.method === "POST" && urlPath === "/api/audit") {
    try {
      const body = await readJsonBody(req);
      const sampleId = typeof body.sampleId === "string" ? body.sampleId : "";

      if (sampleId && SAMPLE_AUDITS[sampleId]) {
        const s = SAMPLE_AUDITS[sampleId];
        const report = analyzeHtmlForCookieFriction(s.url, s.html);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, mode: "sample", report }));
        return;
      }

      const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
      const safeUrl = isSafePublicUrl(rawUrl);
      if (!safeUrl) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "Introduce una URL pública válida (https://...)." }));
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      try {
        const resp = await fetch(safeUrl.toString(), {
          signal: controller.signal,
          headers: { "User-Agent": "EUConsentPassportAuditor/0.1 (+https://eu-consent-passport.org)" }
        });
        const html = (await resp.text()).slice(0, 512_000);
        const report = analyzeHtmlForCookieFriction(safeUrl.toString(), html);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, mode: "live", report }));
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          ok: false,
          error: err instanceof Error ? err.message : "No se pudo auditar esa URL"
        })
      );
    }
    return;
  }

  const target = path.join(publicDir, urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""));
  if (!target.startsWith(publicDir) || !fs.existsSync(target)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const ext = path.extname(target);
  const ct = ext === ".css" ? "text/css" : "text/html; charset=utf-8";
  res.writeHead(200, { "Content-Type": ct });
  fs.createReadStream(target).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`EU Consent Passport Auditor running at http://127.0.0.1:${PORT}`);
});
