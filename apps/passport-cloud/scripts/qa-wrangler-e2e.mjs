import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, "..");
const PORT = 8794;
const BASE = `http://127.0.0.1:${PORT}`;

function assert(cond, msg) {
  if (!cond) throw new Error(`QA assertion failed: ${msg}`);
}

async function waitForHealth(timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error("wrangler dev did not become healthy in time");
}

async function run() {
  const child = spawn(
    "pnpm",
    ["exec", "wrangler", "dev", "--local", "--port", String(PORT), "--ip", "127.0.0.1"],
    { cwd: appDir, stdio: ["ignore", "pipe", "pipe"] }
  );

  let logs = "";
  child.stdout.on("data", (d) => { logs += d.toString(); });
  child.stderr.on("data", (d) => { logs += d.toString(); });

  try {
    const health = await waitForHealth();
    assert(health.ok === true && health.supportedCmps === 11, "health check");
    console.log("1/7 /health OK:", JSON.stringify(health));

    const home = await fetch(`${BASE}/`);
    assert(home.status === 200 && (await home.text()).includes("Passport Cloud"), "dashboard HTML");
    const wk = await fetch(`${BASE}/.well-known/x402`);
    assert(wk.status === 200 && (await wk.json()).x402Version === 2, "well-known x402");
    const llms = await fetch(`${BASE}/llms.txt`);
    assert(llms.status === 200 && (await llms.text()).includes("audit_domain_deep"), "llms.txt");
    console.log("2/7 Static dashboard, /.well-known/x402 & /llms.txt OK");

    // Ingest + Revoke + Export CSV/JSON against live workerd D1 local
    const now = new Date();
    const receipt = {
      receiptId: `eucp_qa_${Date.now().toString(36)}`,
      timestamp: now.toISOString(),
      siteId: "qa-tienda.es",
      policyVersion: "2026-01",
      accessModel: "free",
      matchedPattern: "standard",
      expiresAt: new Date(now.getTime() + 86400_000 * 90).toISOString(),
      thirdPartyVendorCount: 3,
      source: "native_sdk",
      decision: {
        essential: true,
        functional: true,
        analytics: "first_party_only",
        marketing: "denied",
        legitimateInterestObjected: true
      }
    };
    const ing = await fetch(`${BASE}/v1/receipts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(receipt)
    });
    assert(ing.status === 201, `ingest status ${ing.status}`);
    const ingJson = await ing.json();
    assert(/^[a-f0-9]{64}$/.test(ingJson.record.proofSha256), "proofSha256");
    console.log("3/7 POST /v1/receipts (D1 local) OK:", ingJson.record.proofSha256.slice(0, 16));

    const rev = await fetch(`${BASE}/v1/receipts/${encodeURIComponent(receipt.receiptId)}/revoke`, {
      method: "POST"
    });
    assert(rev.status === 200, "revoke status");
    const csv = await fetch(`${BASE}/v1/export?format=csv&siteId=qa-tienda.es`);
    assert(csv.status === 200 && (await csv.text()).includes(receipt.receiptId), "csv export");
    const jexp = await fetch(`${BASE}/v1/export?format=json&siteId=qa-tienda.es`);
    const jexpJson = await jexp.json();
    assert(jexpJson.export.chainVerified === true, "json export chainVerified");
    console.log("4/7 Revoke + CSV/JSON auditable export OK");

    // REST x402 402 -> sign -> 200
    const r402 = await fetch(`${BASE}/api/v1/audit/deep`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sampleId: "eu_publisher_paywall" })
    });
    assert(r402.status === 402, "expected 402");
    const req = (await r402.json()).paymentRequired;
    const sig = Buffer.from(
      JSON.stringify({
        x402Version: 2,
        scheme: "exact",
        network: req.network,
        payTo: req.payTo,
        amount: req.maxAmountRequired,
        payer: "0xQaAgent",
        nonce: req.nonce,
        signature: `mock_sig_${req.nonce}`
      })
    ).toString("base64");
    const r200 = await fetch(`${BASE}/api/v1/audit/deep`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "PAYMENT-SIGNATURE": sig },
      body: JSON.stringify({ sampleId: "eu_publisher_paywall" })
    });
    assert(r200.status === 200 && r200.headers.get("PAYMENT-RESPONSE"), "expected 200 settled");
    console.log("5/7 REST x402 402 -> 200 settlement OK");

    // MCP tools/list & -32042 -> _meta["x402/payment"]
    const mList = await fetch(`${BASE}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
    });
    assert((await mList.json()).result.tools.length === 5, "5 MCP tools");
    const m402 = await fetch(`${BASE}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "audit_domain_deep", arguments: { sampleId: "fr_axeptio" } }
      })
    });
    const m402Json = await m402.json();
    assert(m402Json.error?.code === -32042, "MCP -32042");
    const mReq = m402Json.error.data.x402;
    const m200 = await fetch(`${BASE}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "audit_domain_deep",
          arguments: { sampleId: "fr_axeptio" },
          _meta: {
            "x402/payment": {
              x402Version: 2,
              scheme: "exact",
              network: mReq.network,
              payTo: mReq.payTo,
              amount: mReq.maxAmountRequired,
              payer: "0xQaMcp",
              nonce: mReq.nonce,
              signature: `mock_sig_${mReq.nonce}`
            }
          }
        }
      })
    });
    const m200Json = await m200.json();
    assert(m200Json.result?.structuredContent?.ok === true, "MCP paid call OK");
    console.log("6/7 MCP Streamable HTTP tools/list & -32042 -> 200 OK");

    const metrics = await fetch(`${BASE}/v1/metrics?siteId=qa-tienda.es`);
    assert((await metrics.json()).metrics.totals.receipts >= 1, "metrics OK");
    console.log("7/7 GET /v1/metrics OK — ALL LIVE WORKERD QA CHECKS PASSED");
  } catch (err) {
    console.error(err);
    console.error("--- wrangler dev logs ---\n" + logs);
    process.exitCode = 1;
  } finally {
    child.kill("SIGTERM");
  }
}

run();
