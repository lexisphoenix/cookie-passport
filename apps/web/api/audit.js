import { SAMPLES, analyzeHtml, isSafePublicUrl } from "../lib/audit.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    if (body.sampleId && SAMPLES[body.sampleId]) {
      const s = SAMPLES[body.sampleId];
      res.status(200).json({ ok: true, mode: "sample", report: analyzeHtml(s.url, s.html) });
      return;
    }

    const safeUrl = isSafePublicUrl(String(body.url || "").trim());
    if (!safeUrl) {
      res.status(400).json({ ok: false, error: "Please enter a valid public URL (https://...)." });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const resp = await fetch(safeUrl.toString(), {
        signal: controller.signal,
        headers: { "User-Agent": "CookiePassportAuditor/1.0 (+https://cookiepassport.eu)" }
      });
      const html = (await resp.text()).slice(0, 512_000);
      res.status(200).json({ ok: true, mode: "live", report: analyzeHtml(safeUrl.toString(), html) });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : "Could not audit that URL"
    });
  }
}
