import { validateConsentReceipt, type ConsentReceipt } from "@eu-consent-passport/spec";
import {
  EU_CMP_SIGNATURES,
  SAMPLE_DOMAINS,
  auditHtmlDeep,
  fetchBoundedHtml,
  isSafePublicUrl,
  type DeepAuditReport
} from "./auditor.js";
import { computeReceiptProof } from "./crypto.js";
import { type PaymentReceiptHeader, type X402TollGate } from "./x402.js";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

const MCP_TOOLS = [
  {
    name: "list_supported_cmps",
    description:
      "Free ($0.00). List all 11 EU Consent Management Platforms detected by the Cookie Friction Auditor and supported by programmatic bridges.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false
    }
  },
  {
    name: "audit_cookie_friction_preview",
    description:
      "Free ($0.00). Run a preview EU cookie friction audit on a built-in sampleId (wp_cookiebot, eu_publisher_paywall, dach_borlabs, fr_axeptio, passport_ready) or raw HTML snippet.",
    inputSchema: {
      type: "object",
      properties: {
        sampleId: { type: "string", description: "Built-in EU sample identifier" },
        url: { type: "string", description: "Site URL for inline HTML analysis" },
        html: { type: "string", description: "Optional HTML snippet (max 128 KB)" }
      }
    }
  },
  {
    name: "verify_consent_receipt",
    description:
      "Free ($0.00). Validate a eu-consent-passport/1.0 ConsentReceipt and compute/verify its GDPR Art. 7.1 SHA-256 tamper-evident proof digest.",
    inputSchema: {
      type: "object",
      required: ["receipt"],
      properties: {
        receipt: { type: "object", description: "ConsentReceipt JSON object" },
        prevProofSha256: { type: "string", description: "Optional previous proof hash in site chain" },
        expectedProofSha256: { type: "string", description: "Optional expected SHA-256 digest to verify" }
      }
    }
  },
  {
    name: "audit_domain_deep",
    description:
      "Paid via x402 ($0.01 USDC). Deep EU cookie compliance, CMP JS bloat, Consent-or-Pay & EDPB dark-pattern audit for a public URL, sampleId, or HTML payload.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Public HTTPS URL to audit (SSRF protected)" },
        sampleId: { type: "string", description: "Optional sampleId for deterministic offline testing" },
        html: { type: "string", description: "Optional inline HTML to audit without remote fetch" }
      }
    }
  },
  {
    name: "audit_domains_batch",
    description:
      "Paid via x402 ($0.008 USDC/domain, max 25 domains). Batch EU cookie friction & GDPR compliance audit for CRO/SEO/LegalTech agents.",
    inputSchema: {
      type: "object",
      required: ["targets"],
      properties: {
        targets: {
          type: "array",
          minItems: 1,
          maxItems: 25,
          items: {
            type: "object",
            properties: {
              url: { type: "string" },
              sampleId: { type: "string" },
              html: { type: "string" }
            }
          }
        }
      }
    }
  }
];

async function executeDeepTarget(target: {
  url?: string;
  sampleId?: string;
  html?: string;
}): Promise<{ ok: true; mode: "sample" | "inline_html" | "live"; report: DeepAuditReport } | { ok: false; error: string }> {
  if (typeof target.sampleId === "string" && SAMPLE_DOMAINS[target.sampleId]) {
    const s = SAMPLE_DOMAINS[target.sampleId];
    return { ok: true, mode: "sample", report: auditHtmlDeep(s.url, s.html) };
  }

  if (typeof target.html === "string" && target.html.trim().length > 0) {
    const targetUrl = typeof target.url === "string" && target.url.trim() ? target.url.trim() : "https://inline-audit.eu";
    return { ok: true, mode: "inline_html", report: auditHtmlDeep(targetUrl, target.html.slice(0, 384_000)) };
  }

  if (typeof target.url === "string" && target.url.trim().length > 0) {
    const safeUrl = isSafePublicUrl(target.url);
    if (!safeUrl) {
      return { ok: false, error: `Disallowed or invalid public URL: ${target.url}` };
    }
    const { html } = await fetchBoundedHtml(safeUrl);
    return { ok: true, mode: "live", report: auditHtmlDeep(safeUrl.toString(), html) };
  }

  return { ok: false, error: "Provide url, sampleId, or html" };
}

function mcpTextResult(data: unknown, paymentReceipt?: PaymentReceiptHeader) {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
    ...(paymentReceipt ? { _meta: { "x402/payment-response": paymentReceipt } } : {})
  };
}

export async function handleMcpJsonRpc(
  body: JsonRpcRequest,
  toll: X402TollGate,
  authorizationHeader?: string | null
): Promise<JsonRpcResponse> {
  const id = body.id ?? null;

  if (body.jsonrpc !== "2.0" || typeof body.method !== "string") {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" }
    };
  }

  if (body.method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: {
          name: "eu-consent-passport-cloud",
          version: "0.1.0"
        }
      }
    };
  }

  if (body.method === "notifications/initialized" || body.method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (body.method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS }
    };
  }

  if (body.method !== "tools/call") {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not found: ${body.method}` }
    };
  }

  const params = body.params ?? {};
  const toolName = typeof params.name === "string" ? params.name : "";
  const args =
    params.arguments && typeof params.arguments === "object"
      ? (params.arguments as Record<string, unknown>)
      : {};
  const meta =
    params._meta && typeof params._meta === "object"
      ? (params._meta as Record<string, unknown>)
      : {};
  const paymentMeta = meta["x402/payment"];

  if (toolName === "list_supported_cmps") {
    return {
      jsonrpc: "2.0",
      id,
      result: mcpTextResult({
        spec: "eu-consent-passport/1.0",
        count: EU_CMP_SIGNATURES.length,
        cmps: EU_CMP_SIGNATURES.map(({ id: cmpId, name, estimatedWeightKb, programmaticBridgeSupported, tcfCompliant }) => ({
          id: cmpId,
          name,
          estimatedWeightKb,
          programmaticBridgeSupported,
          tcfCompliant
        }))
      })
    };
  }

  if (toolName === "audit_cookie_friction_preview") {
    const sampleId = typeof args.sampleId === "string" ? args.sampleId : "wp_cookiebot";
    const html = typeof args.html === "string" ? args.html : undefined;
    const url = typeof args.url === "string" ? args.url : undefined;

    if (html) {
      const report = auditHtmlDeep(url || "https://preview.eu", html.slice(0, 128_000));
      return {
        jsonrpc: "2.0",
        id,
        result: mcpTextResult({
          mode: "preview_html",
          siteId: report.siteId,
          frictionGrade: report.frictionGrade,
          frictionScore: report.frictionScore,
          detectedCmps: report.detectedCmps.map((c) => c.name),
          estimatedCmpWeightKb: report.estimatedCmpWeightKb,
          recommendedIntegration: report.recommendedIntegration
        })
      };
    }

    const sample = SAMPLE_DOMAINS[sampleId] ?? SAMPLE_DOMAINS.wp_cookiebot;
    const report = auditHtmlDeep(sample.url, sample.html);
    return {
      jsonrpc: "2.0",
      id,
      result: mcpTextResult({
        mode: "preview_sample",
        availableSamples: Object.keys(SAMPLE_DOMAINS),
        siteId: report.siteId,
        frictionGrade: report.frictionGrade,
        frictionScore: report.frictionScore,
        detectedCmps: report.detectedCmps.map((c) => c.name),
        estimatedCmpWeightKb: report.estimatedCmpWeightKb,
        recommendedIntegration: report.recommendedIntegration
      })
    };
  }

  if (toolName === "verify_consent_receipt") {
    const validation = validateConsentReceipt(args.receipt);
    if (!validation.valid) {
      return {
        jsonrpc: "2.0",
        id,
        result: mcpTextResult({ valid: false, errors: validation.errors })
      };
    }
    const receipt = args.receipt as ConsentReceipt;
    const prev = typeof args.prevProofSha256 === "string" ? args.prevProofSha256 : null;
    const computedProofSha256 = await computeReceiptProof(receipt, prev);
    const expected = typeof args.expectedProofSha256 === "string" ? args.expectedProofSha256 : null;
    const proofMatches = expected ? computedProofSha256 === expected : true;

    return {
      jsonrpc: "2.0",
      id,
      result: mcpTextResult({
        valid: proofMatches,
        receiptId: receipt.receiptId,
        siteId: receipt.siteId,
        computedProofSha256,
        ...(expected ? { expectedProofSha256: expected, proofMatches } : {})
      })
    };
  }

  if (toolName === "audit_domain_deep") {
    const priceUsd = 0.01;
    const verification = toll.verifyPayment({
      priceUsd,
      authorizationHeader,
      mcpPaymentMeta: paymentMeta
    });

    if (!verification.ok) {
      const requirement = toll.buildRequirement({
        priceUsd,
        resource: "mcp://eu-consent-passport-cloud/tools/audit_domain_deep",
        description: "Deep EU cookie compliance, CMP weight & EDPB dark-pattern audit"
      });
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32042,
          message: `Payment Required (${requirement.priceUsd} USDC via x402): ${verification.reason}`,
          data: { x402: requirement }
        }
      };
    }

    const res = await executeDeepTarget({
      url: typeof args.url === "string" ? args.url : undefined,
      sampleId: typeof args.sampleId === "string" ? args.sampleId : undefined,
      html: typeof args.html === "string" ? args.html : undefined
    });
    if (!res.ok) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: res.error }
      };
    }

    return {
      jsonrpc: "2.0",
      id,
      result: mcpTextResult({ ok: true, mode: res.mode, report: res.report }, verification.receipt)
    };
  }

  if (toolName === "audit_domains_batch") {
    const rawTargets = Array.isArray(args.targets) ? args.targets : [];
    if (rawTargets.length === 0 || rawTargets.length > 25) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "targets must be an array with 1 to 25 items" }
      };
    }

    const priceUsd = Math.round(rawTargets.length * 0.008 * 10_000) / 10_000;
    const verification = toll.verifyPayment({
      priceUsd,
      authorizationHeader,
      mcpPaymentMeta: paymentMeta
    });

    if (!verification.ok) {
      const requirement = toll.buildRequirement({
        priceUsd,
        resource: "mcp://eu-consent-passport-cloud/tools/audit_domains_batch",
        description: `Batch EU cookie friction audit for ${rawTargets.length} domains ($0.008/domain)`
      });
      return {
        jsonrpc: "2.0",
        id,
        error: {
          code: -32042,
          message: `Payment Required (${requirement.priceUsd} USDC via x402 for ${rawTargets.length} domains): ${verification.reason}`,
          data: { x402: requirement }
        }
      };
    }

    const results = await Promise.all(
      rawTargets.map(async (item) => {
        const obj = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        return executeDeepTarget({
          url: typeof obj.url === "string" ? obj.url : undefined,
          sampleId: typeof obj.sampleId === "string" ? obj.sampleId : undefined,
          html: typeof obj.html === "string" ? obj.html : undefined
        });
      })
    );

    const passed = results.filter((r) => r.ok).length;
    return {
      jsonrpc: "2.0",
      id,
      result: mcpTextResult(
        {
          ok: true,
          requested: rawTargets.length,
          succeeded: passed,
          failed: rawTargets.length - passed,
          results
        },
        verification.receipt
      )
    };
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32602, message: `Unknown tool: ${toolName}` }
  };
}
