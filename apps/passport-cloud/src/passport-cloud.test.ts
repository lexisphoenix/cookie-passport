import { describe, expect, it } from "vitest";
import { SPEC_VERSION, type ConsentReceipt } from "@eu-consent-passport/spec";
import { createPassportCloudApp, type PassportCloudEnv } from "./index.js";
import { SlidingWindowRateLimiter } from "./vault.js";
import { isSafePublicUrl } from "./auditor.js";
import { encodeBase64Json, type PaymentRequirement } from "./x402.js";

function makeReceipt(overrides: Partial<ConsentReceipt> = {}): ConsentReceipt {
  const now = new Date();
  const expires = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  return {
    receiptId: `eucp_test_${Math.random().toString(16).slice(2, 10)}`,
    timestamp: now.toISOString(),
    siteId: "artesania-mediterranea.es",
    policyVersion: "2026-01",
    accessModel: "free",
    matchedPattern: "standard",
    expiresAt: expires.toISOString(),
    thirdPartyVendorCount: 4,
    source: "native_sdk",
    decision: {
      essential: true,
      functional: true,
      analytics: "first_party_only",
      marketing: "denied",
      legitimateInterestObjected: true
    },
    ...overrides
  };
}

const DEFAULT_ENV: PassportCloudEnv = {
  X402_MODE: "mock",
  X402_NETWORK: "eip155:84532",
  X402_PAY_TO_TESTNET: "0x000000000000000000000000000000000000dEaD",
  X402_ALLOW_MAINNET: "false",
  X402_PREPAID_KEYS: "x402k_agency_eu_01"
};

describe("@eu-consent-passport/passport-cloud", () => {
  it("ingests receipts with tamper-evident SHA-256 chain, supports Art. 7.3 revocation, metrics & CSV/JSON export", async () => {
    const app = createPassportCloudApp();
    const r1 = makeReceipt({ receiptId: "eucp_chain_001", decision: { essential: true, functional: true, analytics: "granted", marketing: "denied", legitimateInterestObjected: true } });
    const r2 = makeReceipt({ receiptId: "eucp_chain_002", source: "cmp_bridge", cmpName: "Sourcepoint", accessModel: "consent-or-pay", matchedPattern: "value_exchange", thirdPartyVendorCount: 40, decision: { essential: true, functional: true, analytics: "granted", marketing: "personalized", legitimateInterestObjected: false } });

    const res1 = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r1)
      }),
      DEFAULT_ENV
    );
    expect(res1.status).toBe(201);
    const body1 = (await res1.json()) as { ok: boolean; record: { proofSha256: string; prevProofSha256: string | null } };
    expect(body1.ok).toBe(true);
    expect(body1.record.prevProofSha256).toBeNull();
    expect(body1.record.proofSha256).toMatch(/^[a-f0-9]{64}$/);

    // Second receipt for same domain chains onto first proof hash
    const res2 = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r2)
      }),
      DEFAULT_ENV
    );
    expect(res2.status).toBe(201);
    const body2 = (await res2.json()) as { record: { proofSha256: string; prevProofSha256: string | null } };
    expect(body2.record.prevProofSha256).toBe(body1.record.proofSha256);

    // Duplicate ingest is idempotent (HTTP 200, duplicate: true)
    const dup = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(r1)
      }),
      DEFAULT_ENV
    );
    expect(dup.status).toBe(200);
    expect(((await dup.json()) as { duplicate: boolean }).duplicate).toBe(true);

    // Revoke r1 (GDPR Art. 7.3)
    const rev = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/receipts/eucp_chain_001/revoke", { method: "POST" }),
      DEFAULT_ENV
    );
    expect(rev.status).toBe(200);

    // Metrics reflect 2 receipts (1 active, 1 revoked, 100% analytics capture)
    const met = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/metrics?siteId=artesania-mediterranea.es"),
      DEFAULT_ENV
    );
    const metJson = (await met.json()) as {
      metrics: { totals: { receipts: number; active: number; revoked: number }; analyticsRecovery: { analyticsCaptureRatePct: number } };
    };
    expect(metJson.metrics.totals.receipts).toBe(2);
    expect(metJson.metrics.totals.active).toBe(1);
    expect(metJson.metrics.totals.revoked).toBe(1);
    expect(metJson.metrics.analyticsRecovery.analyticsCaptureRatePct).toBe(100);

    // Auditable CSV export
    const csvResp = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/export?format=csv&siteId=artesania-mediterranea.es"),
      DEFAULT_ENV
    );
    expect(csvResp.status).toBe(200);
    expect(csvResp.headers.get("Content-Type")).toContain("text/csv");
    const csvText = await csvResp.text();
    expect(csvText).toContain("receipt_id,timestamp,site_id");
    expect(csvText).toContain("eucp_chain_001");
    expect(csvText).toContain(body1.record.proofSha256);

    // Auditable JSON proof bundle
    const jsonExp = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/export?format=json&siteId=artesania-mediterranea.es"),
      DEFAULT_ENV
    );
    const jsonExpBody = (await jsonExp.json()) as {
      export: { chainVerified: boolean; bundleSha256: string; count: number };
    };
    expect(jsonExpBody.export.chainVerified).toBe(true);
    expect(jsonExpBody.export.count).toBe(2);
    expect(jsonExpBody.export.bundleSha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("enforces VAULT_API_KEY auth on writes and rejects malformed receipts", async () => {
    const app = createPassportCloudApp();
    const securedEnv: PassportCloudEnv = { ...DEFAULT_ENV, VAULT_API_KEY: "secret_vault_key_123" };

    const unauth = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makeReceipt())
      }),
      securedEnv
    );
    expect(unauth.status).toBe(401);

    const badPayload = await app.fetch(
      new Request("https://vault.cookiepassport.eu/v1/receipts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer secret_vault_key_123"
        },
        body: JSON.stringify({ receiptId: "bad" })
      }),
      securedEnv
    );
    expect(badPayload.status).toBe(400);
  });

  it("enforces full x402 v2 payment lifecycle (402 -> sign -> 200 -> replay block), prepaid key & mainnet guard", async () => {
    const app = createPassportCloudApp();

    // 1. Unpaid request returns HTTP 402 with PAYMENT-REQUIRED header
    const unpaid = await app.fetch(
      new Request("https://vault.cookiepassport.eu/api/v1/audit/deep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sampleId: "eu_publisher_paywall" })
      }),
      DEFAULT_ENV
    );
    expect(unpaid.status).toBe(402);
    expect(unpaid.headers.get("PAYMENT-REQUIRED")).toBeTruthy();
    const unpaidJson = (await unpaid.json()) as { paymentRequired: PaymentRequirement };
    const req = unpaidJson.paymentRequired;
    expect(req.maxAmountRequired).toBe("10000"); // $0.01 USDC

    // 2. Signed x402 payment settles and returns deep audit report
    const sigHeader = encodeBase64Json({
      x402Version: 2,
      scheme: "exact",
      network: req.network,
      payTo: req.payTo,
      amount: req.maxAmountRequired,
      payer: "0xAgent001",
      nonce: req.nonce,
      signature: `mock_sig_${req.nonce}`
    });

    const paid = await app.fetch(
      new Request("https://vault.cookiepassport.eu/api/v1/audit/deep", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "PAYMENT-SIGNATURE": sigHeader
        },
        body: JSON.stringify({ sampleId: "eu_publisher_paywall" })
      }),
      DEFAULT_ENV
    );
    expect(paid.status).toBe(200);
    expect(paid.headers.get("PAYMENT-RESPONSE")).toBeTruthy();
    const paidJson = (await paid.json()) as {
      report: {
        hasConsentOrPayWall: boolean;
        frictionGrade: string;
        detectedCmps: Array<{ name: string }>;
        darkPatternSignals: Array<{ code: string }>;
      };
    };
    expect(paidJson.report.hasConsentOrPayWall).toBe(true);
    expect(paidJson.report.frictionGrade).toBe("D");
    expect(paidJson.report.detectedCmps.map((c) => c.name)).toContain("Sourcepoint");
    expect(paidJson.report.darkPatternSignals.map((s) => s.code)).toContain("CONSENT_OR_PAY_WALL");

    // 3. Replay with same nonce is rejected (402)
    const replay = await app.fetch(
      new Request("https://vault.cookiepassport.eu/api/v1/audit/deep", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "PAYMENT-SIGNATURE": sigHeader
        },
        body: JSON.stringify({ sampleId: "eu_publisher_paywall" })
      }),
      DEFAULT_ENV
    );
    expect(replay.status).toBe(402);

    // 4. Prepaid API credit rail works for batch dynamic pricing
    const batch = await app.fetch(
      new Request("https://vault.cookiepassport.eu/api/v1/audit/batch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer x402k_agency_eu_01"
        },
        body: JSON.stringify({
          targets: [
            { sampleId: "wp_cookiebot" },
            { sampleId: "dach_borlabs" },
            { sampleId: "fr_axeptio" }
          ]
        })
      }),
      DEFAULT_ENV
    );
    expect(batch.status).toBe(200);
    const batchJson = (await batch.json()) as { succeeded: number; payment: { amount: string; mode: string } };
    expect(batchJson.succeeded).toBe(3);
    expect(batchJson.payment.mode).toBe("prepaid_credit");
    expect(batchJson.payment.amount).toBe("24000"); // 3 * $0.008 = $0.024

    // 5. Hard guard blocks mainnet unless X402_ALLOW_MAINNET="true"
    const mainnetBlocked = await app.fetch(
      new Request("https://vault.cookiepassport.eu/health"),
      { ...DEFAULT_ENV, X402_MODE: "mainnet", X402_ALLOW_MAINNET: "false" }
    );
    expect(mainnetBlocked.status).toBe(503);
  });

  it("handles Streamable HTTP MCP (/mcp) tools/list, free tools & -32042 -> _meta['x402/payment'] flow", async () => {
    const app = createPassportCloudApp();

    const listResp = await app.fetch(
      new Request("https://vault.cookiepassport.eu/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
      }),
      DEFAULT_ENV
    );
    const listJson = (await listResp.json()) as { result: { tools: Array<{ name: string }> } };
    expect(listJson.result.tools.map((t) => t.name)).toEqual([
      "list_supported_cmps",
      "audit_cookie_friction_preview",
      "verify_consent_receipt",
      "audit_domain_deep",
      "audit_domains_batch"
    ]);

    // Free tool: list_supported_cmps returns 11 EU CMPs
    const cmpsResp = await app.fetch(
      new Request("https://vault.cookiepassport.eu/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: "list_supported_cmps", arguments: {} }
        })
      }),
      DEFAULT_ENV
    );
    const cmpsJson = (await cmpsResp.json()) as { result: { structuredContent: { count: number; spec: string } } };
    expect(cmpsJson.result.structuredContent.count).toBe(11);
    expect(cmpsJson.result.structuredContent.spec).toBe(SPEC_VERSION);

    // Paid tool without payment -> JSON-RPC -32042
    const unpaidMcp = await app.fetch(
      new Request("https://vault.cookiepassport.eu/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: { name: "audit_domain_deep", arguments: { sampleId: "dach_borlabs" } }
        })
      }),
      DEFAULT_ENV
    );
    const unpaidMcpJson = (await unpaidMcp.json()) as {
      error: { code: number; data: { x402: PaymentRequirement } };
    };
    expect(unpaidMcpJson.error.code).toBe(-32042);
    const req = unpaidMcpJson.error.data.x402;

    // Retry with _meta["x402/payment"] -> succeeds with payment-response
    const paidMcp = await app.fetch(
      new Request("https://vault.cookiepassport.eu/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: {
            name: "audit_domain_deep",
            arguments: { sampleId: "dach_borlabs" },
            _meta: {
              "x402/payment": {
                x402Version: 2,
                scheme: "exact",
                network: req.network,
                payTo: req.payTo,
                amount: req.maxAmountRequired,
                payer: "0xMcpAgent",
                nonce: req.nonce,
                signature: `mock_sig_${req.nonce}`
              }
            }
          }
        })
      }),
      DEFAULT_ENV
    );
    const paidMcpJson = (await paidMcp.json()) as {
      result: {
        structuredContent: { ok: boolean; report: { detectedCmps: Array<{ name: string }> } };
        _meta: { "x402/payment-response": { settled: boolean } };
      };
    };
    expect(paidMcpJson.result.structuredContent.ok).toBe(true);
    expect(paidMcpJson.result.structuredContent.report.detectedCmps[0].name).toBe("Borlabs Cookie");
    expect(paidMcpJson.result._meta["x402/payment-response"].settled).toBe(true);
  });

  it("blocks SSRF private/metadata URLs and enforces sliding-window rate limits", async () => {
    expect(isSafePublicUrl("http://127.0.0.1:8787")).toBeNull();
    expect(isSafePublicUrl("http://localhost/admin")).toBeNull();
    expect(isSafePublicUrl("http://169.254.169.254/latest/meta-data/")).toBeNull();
    expect(isSafePublicUrl("http://192.168.1.10")).toBeNull();
    expect(isSafePublicUrl("https://metadata.google.internal")).toBeNull();
    expect(isSafePublicUrl("https://cookiepassport.eu")).not.toBeNull();

    const limitedApp = createPassportCloudApp({
      rateLimiter: new SlidingWindowRateLimiter(2, 60_000)
    });
    const r1 = await limitedApp.fetch(new Request("https://vault.cookiepassport.eu/v1/receipts"), DEFAULT_ENV);
    const r2 = await limitedApp.fetch(new Request("https://vault.cookiepassport.eu/v1/receipts"), DEFAULT_ENV);
    const r3 = await limitedApp.fetch(new Request("https://vault.cookiepassport.eu/v1/receipts"), DEFAULT_ENV);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
  });
});
