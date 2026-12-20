import { SAMPLES, analyzeHtml, isSafePublicUrl } from "./lib/audit.mjs";
import { STATIC_ASSETS } from "./generated-assets.mjs";

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
};

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/api/audit") {
      try {
        const body = await request.json();
        if (body.sampleId && SAMPLES[body.sampleId]) {
          const s = SAMPLES[body.sampleId];
          return Response.json(
            { ok: true, mode: "sample", report: analyzeHtml(s.url, s.html) },
            { headers: SECURITY_HEADERS }
          );
        }
        const safeUrl = isSafePublicUrl(String(body.url || "").trim());
        if (!safeUrl) {
          return Response.json(
            { ok: false, error: "Please enter a valid public URL (https://...)." },
            { status: 400, headers: SECURITY_HEADERS }
          );
        }
        const resp = await fetch(safeUrl.toString(), {
          headers: { "User-Agent": "CookiePassportAuditor/1.0 (+https://cookiepassport.eu)" }
        });
        const html = (await resp.text()).slice(0, 512_000);
        return Response.json(
          { ok: true, mode: "live", report: analyzeHtml(safeUrl.toString(), html) },
          { headers: SECURITY_HEADERS }
        );
      } catch (err) {
        return Response.json(
          { ok: false, error: err instanceof Error ? err.message : "Audit failed" },
          { status: 502, headers: SECURITY_HEADERS }
        );
      }
    }

    const mapped =
      url.pathname === "/"
        ? "/index.html"
        : url.pathname === "/privacy"
          ? "/privacy.html"
          : url.pathname === "/rfc"
            ? "/rfc.html"
            : url.pathname;

    const asset = STATIC_ASSETS[mapped];
    if (!asset) {
      return new Response("Not found", { status: 404, headers: SECURITY_HEADERS });
    }

    const body = asset.encoding === "base64" ? decodeBase64(asset.body) : asset.body;
    const isSdk = mapped === "/sdk/passport.js";
    return new Response(body, {
      status: 200,
      headers: {
        ...SECURITY_HEADERS,
        "Content-Type": asset.contentType,
        "Cache-Control": isSdk
          ? "public, max-age=3600, stale-while-revalidate=86400"
          : "public, max-age=600",
        ...(isSdk ? { "Access-Control-Allow-Origin": "*" } : {})
      }
    });
  }
};
