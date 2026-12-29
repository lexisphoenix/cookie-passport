import { SPEC_VERSION, validateConsentReceipt, type ConsentReceipt } from "@eu-consent-passport/spec";
import {
  EU_CMP_SIGNATURES,
  SAMPLE_DOMAINS,
  auditHtmlDeep,
  fetchBoundedHtml,
  isSafePublicUrl
} from "./auditor.js";
import { computeReceiptProof, timingSafeStringEqual } from "./crypto.js";
import { handleMcpJsonRpc, type JsonRpcRequest } from "./mcp.js";
import {
  D1VaultStore,
  MemoryVaultStore,
  SlidingWindowRateLimiter,
  buildAuditExportBundle,
  computeVaultMetrics,
  serializeReceiptsToCsv,
  type ReceiptFilter,
  type VaultStore
} from "./vault.js";
import {
  X402TollGate,
  buildWellKnownX402Manifest,
  encodeBase64Json,
  loadX402Config
} from "./x402.js";

export interface PassportCloudEnv {
  DB?: D1Database;
  ASSETS?: Fetcher;
  X402_MODE?: string;
  X402_NETWORK?: string;
  X402_PAY_TO_TESTNET?: string;
  X402_PAY_TO_MAINNET?: string;
  X402_ALLOW_MAINNET?: string;
  X402_PREPAID_KEYS?: string;
  VAULT_API_KEY?: string;
  VAULT_RATE_LIMIT_PER_MIN?: string;
}

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
};

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, PAYMENT-SIGNATURE, X-PAYMENT, Mcp-Session-Id",
  "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-RateLimit-Remaining"
};

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders
    }
  });
}

async function readJsonLimited(request: Request, maxBytes = 256_000): Promise<Record<string, unknown>> {
  if (!request.body) return {};
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      total += value.byteLength;
      if (total > maxBytes) {
        throw new Error(`Payload exceeds ${maxBytes} bytes limit`);
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (!text.trim()) return {};
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Expected JSON object body");
  }
  return parsed as Record<string, unknown>;
}

async function authorizeVaultWrite(request: Request, env: PassportCloudEnv): Promise<boolean> {
  const configuredKey = env.VAULT_API_KEY?.trim();
  if (!configuredKey) return true; // Open local/demo mode when no VAULT_API_KEY secret is set
  const auth = request.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return false;
  const provided = auth.slice("Bearer ".length).trim();
  return timingSafeStringEqual(provided, configuredKey);
}

function parseFilter(url: URL): ReceiptFilter {
  const statusParam = url.searchParams.get("status");
  const status: ReceiptFilter["status"] =
    statusParam === "active" || statusParam === "revoked" || statusParam === "expired"
      ? statusParam
      : "all";
  return {
    siteId: url.searchParams.get("siteId") || undefined,
    status,
    from: url.searchParams.get("from") || undefined,
    to: url.searchParams.get("to") || undefined,
    limit: url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : undefined,
    offset: url.searchParams.get("offset") ? Number(url.searchParams.get("offset")) : undefined
  };
}

function buildLlmsTxt(origin: string): string {
  return `# EU Consent Passport Cloud & x402 Cookie Friction Auditor

> GDPR Art. 7.1 Audit Vault + Pay-per-Call x402 MCP/API for deterministic EU Cookie Friction, CMP weight, Consent-or-Pay & EDPB dark-pattern auditing.

## Discovery
- Spec: ${SPEC_VERSION}
- MCP Streamable HTTP Endpoint: ${origin}/mcp
- x402 Manifest: ${origin}/.well-known/x402
- Health: ${origin}/health

## MCP Tools (/mcp)
- list_supported_cmps ($0.00): List all 11 supported EU CMP signatures and programmatic bridge coverage.
- audit_cookie_friction_preview ($0.00): Free preview on EU sample domains or inline HTML.
- verify_consent_receipt ($0.00): Validate a ConsentReceipt and verify its GDPR Art. 7.1 SHA-256 chain proof.
- audit_domain_deep ($0.01 USDC via x402): Deep live/HTML EU cookie compliance, CMP weight, Consent-or-Pay & EDPB dark-pattern audit.
- audit_domains_batch ($0.008 USDC/domain via x402, up to 25 domains): Batch portfolio audit for CRO/SEO/LegalTech agents.

## Audit Vault REST API (GDPR Art. 7.1 & Art. 7.3)
- POST ${origin}/v1/receipts — Ingest & tamper-evident SHA-256 chain a ConsentReceipt
- POST ${origin}/v1/receipts/:receiptId/revoke — Record GDPR Art. 7.3 revocation
- GET  ${origin}/v1/receipts?siteId=...&status=active|revoked|expired — Query receipts
- GET  ${origin}/v1/metrics?siteId=... — Analytics recovery & consent ROI summary
- GET  ${origin}/v1/export?format=csv|json&siteId=... — Auditable AEPD/CNIL compliance export
`;
}

export interface PassportCloudAppOptions {
  store?: VaultStore;
  rateLimiter?: SlidingWindowRateLimiter;
}

export function createPassportCloudApp(options: PassportCloudAppOptions = {}) {
  const fallbackMemoryStore = options.store ?? new MemoryVaultStore();
  let defaultRateLimiter = options.rateLimiter ?? null;
  let cachedTollKey = "";
  let cachedToll: X402TollGate | null = null;

  function getToll(env: PassportCloudEnv): X402TollGate {
    const key = [
      env.X402_MODE ?? "mock",
      env.X402_NETWORK ?? "",
      env.X402_PAY_TO_TESTNET ?? "",
      env.X402_PAY_TO_MAINNET ?? "",
      env.X402_ALLOW_MAINNET ?? "false",
      env.X402_PREPAID_KEYS ?? ""
    ].join("|");
    if (!cachedToll || cachedTollKey !== key) {
      cachedToll = new X402TollGate(loadX402Config(env));
      cachedTollKey = key;
    }
    return cachedToll;
  }

  function getStore(env: PassportCloudEnv): VaultStore {
    if (options.store) return options.store;
    if (env.DB) return new D1VaultStore(env.DB);
    return fallbackMemoryStore;
  }

  function getRateLimiter(env: PassportCloudEnv): SlidingWindowRateLimiter {
    if (!defaultRateLimiter) {
      const limit = Math.max(10, Number(env.VAULT_RATE_LIMIT_PER_MIN || "120") || 120);
      defaultRateLimiter = new SlidingWindowRateLimiter(limit, 60_000);
    }
    return defaultRateLimiter;
  }

  return {
    async fetch(request: Request, env: PassportCloudEnv): Promise<Response> {
      const url = new URL(request.url);
      const path = url.pathname;
      const method = request.method.toUpperCase();

      if (method === "OPTIONS") {
        return new Response(null, { status: 204, headers: { ...SECURITY_HEADERS, ...CORS_HEADERS } });
      }

      const clientIp =
        request.headers.get("CF-Connecting-IP") ||
        request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
        "local";

      // Apply sliding-window rate limit on API & MCP routes
      const isApiRoute =
        path.startsWith("/v1/") || path.startsWith("/api/v1/") || path === "/mcp";
      let rateHeaders: Record<string, string> = {};
      if (isApiRoute) {
        const rate = getRateLimiter(env).check(clientIp);
        rateHeaders = { "X-RateLimit-Remaining": String(rate.remaining) };
        if (!rate.allowed) {
          return jsonResponse(
            { ok: false, error: "rate_limit_exceeded", retryAfterMs: rate.resetMs },
            429,
            { ...rateHeaders, "Retry-After": String(Math.ceil(rate.resetMs / 1000)) }
          );
        }
      }

      let toll: X402TollGate;
      try {
        toll = getToll(env);
      } catch (err) {
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : "x402 configuration error" },
          503,
          rateHeaders
        );
      }

      const store = getStore(env);

      // --- Discovery & Health ---
      if (method === "GET" && path === "/health") {
        return jsonResponse(
          {
            ok: true,
            service: "eu-consent-passport-cloud",
            spec: SPEC_VERSION,
            storage: env.DB && !options.store ? "d1" : "memory",
            x402Mode: toll.config.mode,
            x402Network: toll.config.network,
            supportedCmps: EU_CMP_SIGNATURES.length
          },
          200,
          rateHeaders
        );
      }

      if (method === "GET" && path === "/.well-known/x402") {
        return jsonResponse(buildWellKnownX402Manifest(url.origin, toll.config), 200, rateHeaders);
      }

      if (method === "GET" && path === "/llms.txt") {
        return new Response(buildLlmsTxt(url.origin), {
          status: 200,
          headers: {
            ...SECURITY_HEADERS,
            ...CORS_HEADERS,
            "Content-Type": "text/plain; charset=utf-8"
          }
        });
      }

      // --- MCP Streamable HTTP Endpoint ---
      if (method === "POST" && path === "/mcp") {
        try {
          const body = (await readJsonLimited(request, 256_000)) as unknown as JsonRpcRequest;
          const rpcResponse = await handleMcpJsonRpc(
            body,
            toll,
            request.headers.get("Authorization")
          );
          return jsonResponse(rpcResponse, 200, rateHeaders);
        } catch (err) {
          return jsonResponse(
            {
              jsonrpc: "2.0",
              id: null,
              error: {
                code: -32700,
                message: err instanceof Error ? err.message : "Parse error"
              }
            },
            400,
            rateHeaders
          );
        }
      }

      // --- Audit Vault API (GDPR Art. 7.1 & Art. 7.3) ---
      if (method === "POST" && path === "/v1/receipts") {
        if (!(await authorizeVaultWrite(request, env))) {
          return jsonResponse({ ok: false, error: "unauthorized" }, 401, rateHeaders);
        }
        try {
          const body = await readJsonLimited(request, 32_000);
          const candidate = body.receipt && typeof body.receipt === "object" ? body.receipt : body;
          const validation = validateConsentReceipt(candidate);
          if (!validation.valid) {
            return jsonResponse(
              { ok: false, error: "invalid_receipt", details: validation.errors },
              400,
              rateHeaders
            );
          }
          const { record, duplicate } = await store.ingest(candidate as ConsentReceipt);
          return jsonResponse(
            { ok: true, duplicate, record },
            duplicate ? 200 : 201,
            rateHeaders
          );
        } catch (err) {
          return jsonResponse(
            { ok: false, error: err instanceof Error ? err.message : "Failed to ingest receipt" },
            400,
            rateHeaders
          );
        }
      }

      const revokeMatch = path.match(/^\/v1\/receipts\/([^/]+)\/revoke$/);
      if (method === "POST" && revokeMatch) {
        if (!(await authorizeVaultWrite(request, env))) {
          return jsonResponse({ ok: false, error: "unauthorized" }, 401, rateHeaders);
        }
        const receiptId = decodeURIComponent(revokeMatch[1]);
        const updated = await store.revoke(receiptId);
        if (!updated) {
          return jsonResponse({ ok: false, error: "receipt_not_found" }, 404, rateHeaders);
        }
        return jsonResponse({ ok: true, record: updated }, 200, rateHeaders);
      }

      if (method === "GET" && path === "/v1/receipts") {
        const filter = parseFilter(url);
        const { records, total } = await store.list(filter);
        return jsonResponse({ ok: true, total, count: records.length, records }, 200, rateHeaders);
      }

      if (method === "GET" && path === "/v1/metrics") {
        const siteId = url.searchParams.get("siteId") || undefined;
        const { records } = await store.list({ siteId, limit: 1000 });
        const metrics = computeVaultMetrics(records, siteId);
        return jsonResponse({ ok: true, metrics }, 200, rateHeaders);
      }

      if (method === "GET" && path === "/v1/export") {
        const filter = parseFilter(url);
        const format = (url.searchParams.get("format") || "json").toLowerCase();
        const { records } = await store.list({ ...filter, limit: 1000 });

        if (format === "csv") {
          const csv = serializeReceiptsToCsv(records);
          const filename = `passport-cloud-gdpr-audit-${filter.siteId || "all"}.csv`;
          return new Response(csv, {
            status: 200,
            headers: {
              ...SECURITY_HEADERS,
              ...CORS_HEADERS,
              ...rateHeaders,
              "Content-Type": "text/csv; charset=utf-8",
              "Content-Disposition": `attachment; filename="${filename}"`
            }
          });
        }

        const bundle = await buildAuditExportBundle(records, filter);
        return jsonResponse({ ok: true, export: bundle }, 200, rateHeaders);
      }

      if (method === "POST" && path === "/api/v1/receipts/verify") {
        try {
          const body = await readJsonLimited(request, 32_000);
          const receipt = body.receipt ?? body;
          const validation = validateConsentReceipt(receipt);
          if (!validation.valid) {
            return jsonResponse(
              { ok: false, valid: false, errors: validation.errors },
              400,
              rateHeaders
            );
          }
          const prev = typeof body.prevProofSha256 === "string" ? body.prevProofSha256 : null;
          const expected =
            typeof body.expectedProofSha256 === "string" ? body.expectedProofSha256 : null;
          const computedProofSha256 = await computeReceiptProof(receipt as ConsentReceipt, prev);
          const matches = expected ? computedProofSha256 === expected : true;
          return jsonResponse(
            { ok: true, valid: matches, computedProofSha256, ...(expected ? { matches } : {}) },
            200,
            rateHeaders
          );
        } catch (err) {
          return jsonResponse(
            { ok: false, error: err instanceof Error ? err.message : "Verification error" },
            400,
            rateHeaders
          );
        }
      }

      // --- x402 Cookie Friction Auditor REST API ---
      if (method === "GET" && path === "/api/v1/audit/cmps") {
        return jsonResponse(
          {
            ok: true,
            count: EU_CMP_SIGNATURES.length,
            cmps: EU_CMP_SIGNATURES.map(
              ({ id, name, estimatedWeightKb, programmaticBridgeSupported, tcfCompliant }) => ({
                id,
                name,
                estimatedWeightKb,
                programmaticBridgeSupported,
                tcfCompliant
              })
            ),
            samples: Object.entries(SAMPLE_DOMAINS).map(([id, s]) => ({
              id,
              label: s.label,
              url: s.url
            }))
          },
          200,
          rateHeaders
        );
      }

      if (method === "POST" && path === "/api/v1/audit/preview") {
        try {
          const body = await readJsonLimited(request, 128_000);
          const sampleId = typeof body.sampleId === "string" ? body.sampleId : "";
          const html = typeof body.html === "string" ? body.html : "";
          const targetUrl = typeof body.url === "string" ? body.url : "https://preview.eu";

          if (html.trim()) {
            const report = auditHtmlDeep(targetUrl, html.slice(0, 128_000));
            return jsonResponse({ ok: true, mode: "preview_html", report }, 200, rateHeaders);
          }
          const sample = SAMPLE_DOMAINS[sampleId] ?? SAMPLE_DOMAINS.wp_cookiebot;
          const report = auditHtmlDeep(sample.url, sample.html);
          return jsonResponse({ ok: true, mode: "preview_sample", report }, 200, rateHeaders);
        } catch (err) {
          return jsonResponse(
            { ok: false, error: err instanceof Error ? err.message : "Preview audit failed" },
            400,
            rateHeaders
          );
        }
      }

      if (method === "POST" && path === "/api/v1/audit/deep") {
        const priceUsd = 0.01;
        const paySig =
          request.headers.get("PAYMENT-SIGNATURE") || request.headers.get("X-PAYMENT");
        const check = toll.verifyPayment({
          priceUsd,
          authorizationHeader: request.headers.get("Authorization"),
          paymentSignatureHeader: paySig
        });

        if (!check.ok) {
          const requirement = toll.buildRequirement({
            priceUsd,
            resource: `${url.origin}/api/v1/audit/deep`,
            description: "Deep EU cookie compliance, CMP weight & EDPB dark-pattern audit"
          });
          return jsonResponse(
            {
              ok: false,
              error: "payment_required",
              reason: check.reason,
              paymentRequired: requirement
            },
            402,
            {
              ...rateHeaders,
              "PAYMENT-REQUIRED": encodeBase64Json(requirement)
            }
          );
        }

        try {
          const body = await readJsonLimited(request, 256_000);
          const sampleId = typeof body.sampleId === "string" ? body.sampleId : "";
          const paymentResponseHeader = encodeBase64Json(check.receipt);

          if (sampleId && SAMPLE_DOMAINS[sampleId]) {
            const sample = SAMPLE_DOMAINS[sampleId];
            return jsonResponse(
              {
                ok: true,
                mode: "sample",
                payment: check.receipt,
                report: auditHtmlDeep(sample.url, sample.html)
              },
              200,
              { ...rateHeaders, "PAYMENT-RESPONSE": paymentResponseHeader }
            );
          }

          if (typeof body.html === "string" && body.html.trim()) {
            const targetUrl =
              typeof body.url === "string" && body.url.trim()
                ? body.url.trim()
                : "https://inline-audit.eu";
            return jsonResponse(
              {
                ok: true,
                mode: "inline_html",
                payment: check.receipt,
                report: auditHtmlDeep(targetUrl, body.html.slice(0, 256_000))
              },
              200,
              { ...rateHeaders, "PAYMENT-RESPONSE": paymentResponseHeader }
            );
          }

          const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
          const safeUrl = isSafePublicUrl(rawUrl);
          if (!safeUrl) {
            return jsonResponse(
              { ok: false, error: "Provide a valid public URL (https://...), sampleId, or html." },
              400,
              { ...rateHeaders, "PAYMENT-RESPONSE": paymentResponseHeader }
            );
          }

          const { html } = await fetchBoundedHtml(safeUrl);
          return jsonResponse(
            {
              ok: true,
              mode: "live",
              payment: check.receipt,
              report: auditHtmlDeep(safeUrl.toString(), html)
            },
            200,
            { ...rateHeaders, "PAYMENT-RESPONSE": paymentResponseHeader }
          );
        } catch (err) {
          return jsonResponse(
            { ok: false, error: err instanceof Error ? err.message : "Deep audit failed" },
            502,
            rateHeaders
          );
        }
      }

      if (method === "POST" && path === "/api/v1/audit/batch") {
        let body: Record<string, unknown>;
        try {
          body = await readJsonLimited(request, 256_000);
        } catch (err) {
          return jsonResponse(
            { ok: false, error: err instanceof Error ? err.message : "Invalid JSON body" },
            400,
            rateHeaders
          );
        }

        const targets = Array.isArray(body.targets) ? body.targets : [];
        if (targets.length === 0 || targets.length > 25) {
          return jsonResponse(
            { ok: false, error: "targets must be an array of 1 to 25 items" },
            400,
            rateHeaders
          );
        }

        const priceUsd = Math.round(targets.length * 0.008 * 10_000) / 10_000;
        const paySig =
          request.headers.get("PAYMENT-SIGNATURE") || request.headers.get("X-PAYMENT");
        const check = toll.verifyPayment({
          priceUsd,
          authorizationHeader: request.headers.get("Authorization"),
          paymentSignatureHeader: paySig
        });

        if (!check.ok) {
          const requirement = toll.buildRequirement({
            priceUsd,
            resource: `${url.origin}/api/v1/audit/batch`,
            description: `Batch EU cookie friction audit for ${targets.length} domains ($0.008/domain)`
          });
          return jsonResponse(
            {
              ok: false,
              error: "payment_required",
              reason: check.reason,
              paymentRequired: requirement
            },
            402,
            {
              ...rateHeaders,
              "PAYMENT-REQUIRED": encodeBase64Json(requirement)
            }
          );
        }

        const results = await Promise.all(
          targets.map(async (item) => {
            const obj = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
            const sampleId = typeof obj.sampleId === "string" ? obj.sampleId : "";
            if (sampleId && SAMPLE_DOMAINS[sampleId]) {
              const s = SAMPLE_DOMAINS[sampleId];
              return { ok: true, mode: "sample", report: auditHtmlDeep(s.url, s.html) };
            }
            if (typeof obj.html === "string" && obj.html.trim()) {
              const u = typeof obj.url === "string" && obj.url.trim() ? obj.url.trim() : "https://inline-audit.eu";
              return { ok: true, mode: "inline_html", report: auditHtmlDeep(u, obj.html.slice(0, 128_000)) };
            }
            const safe = typeof obj.url === "string" ? isSafePublicUrl(obj.url) : null;
            if (!safe) {
              return { ok: false, error: `Invalid or disallowed URL: ${String(obj.url ?? "")}` };
            }
            try {
              const { html } = await fetchBoundedHtml(safe);
              return { ok: true, mode: "live", report: auditHtmlDeep(safe.toString(), html) };
            } catch (err) {
              return { ok: false, error: err instanceof Error ? err.message : "Fetch failed" };
            }
          })
        );

        return jsonResponse(
          {
            ok: true,
            requested: targets.length,
            succeeded: results.filter((r) => r.ok).length,
            payment: check.receipt,
            results
          },
          200,
          { ...rateHeaders, "PAYMENT-RESPONSE": encodeBase64Json(check.receipt) }
        );
      }

      // --- Static Dashboard Assets ---
      if (env.ASSETS) {
        const assetResp = await env.ASSETS.fetch(request);
        if (assetResp.status !== 404) {
          const headers = new Headers(assetResp.headers);
          for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
          return new Response(assetResp.body, {
            status: assetResp.status,
            statusText: assetResp.statusText,
            headers
          });
        }
      }

      return jsonResponse({ ok: false, error: "not_found" }, 404);
    }
  };
}

const defaultApp = createPassportCloudApp();

export default {
  fetch(request: Request, env: PassportCloudEnv): Promise<Response> {
    return defaultApp.fetch(request, env);
  }
};
