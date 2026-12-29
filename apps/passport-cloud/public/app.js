(function () {
  const tabs = document.querySelectorAll(".tab");
  const panels = document.querySelectorAll(".panel");

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");
      tabs.forEach((t) => {
        t.classList.toggle("active", t === btn);
        t.setAttribute("aria-selected", String(t === btn));
      });
      panels.forEach((p) => {
        p.classList.toggle("active", p.id === `panel-${target}`);
      });
    });
  });

  const el = (tag, attrs = {}, text = "") => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else node.setAttribute(k, v);
    }
    if (text) node.textContent = text;
    return node;
  };

  async function loadHealth() {
    try {
      const resp = await fetch("/health");
      const data = await resp.json();
      document.getElementById("pillMode").textContent = `x402: ${data.x402Mode} (${data.x402Network})`;
      document.getElementById("pillStorage").textContent = `Vault: ${data.storage}`;
      document.getElementById("pillCmps").textContent = `${data.supportedCmps} EU CMPs`;
    } catch {
      document.getElementById("pillMode").textContent = "x402: offline";
    }
  }

  async function refreshVault() {
    const siteId = document.getElementById("filterSite").value.trim();
    const status = document.getElementById("filterStatus").value;
    const qs = new URLSearchParams();
    if (siteId) qs.set("siteId", siteId);
    if (status && status !== "all") qs.set("status", status);

    const [recResp, metResp] = await Promise.all([
      fetch(`/v1/receipts?${qs.toString()}`),
      fetch(`/v1/metrics${siteId ? `?siteId=${encodeURIComponent(siteId)}` : ""}`)
    ]);
    const recData = await recResp.json();
    const metData = await metResp.json();

    if (metData.ok && metData.metrics) {
      const m = metData.metrics;
      document.getElementById("kpiTotal").textContent = String(m.totals.receipts);
      document.getElementById("kpiStates").textContent = `${m.totals.active} active · ${m.totals.revoked} revoked`;
      document.getElementById("kpiCapture").textContent = `${m.analyticsRecovery.analyticsCaptureRatePct}%`;
      const sign = m.analyticsRecovery.estimatedUpliftPct >= 0 ? "+" : "";
      document.getElementById("kpiUplift").textContent =
        m.totals.receipts > 0
          ? `${sign}${m.analyticsRecovery.estimatedUpliftPct}pp vs ${m.analyticsRecovery.estimatedBaselineBannerPct}% baseline`
          : "vs 48% EU banner baseline";
      document.getElementById("kpiAnalyticsBreakdown").textContent =
        `${m.analyticsRecovery.analyticsGrantedCount} / ${m.analyticsRecovery.firstPartyOnlyCount}`;
      document.getElementById("kpiVendors").textContent = String(m.avgThirdPartyVendors);
    }

    const tbody = document.getElementById("receiptsBody");
    tbody.replaceChildren();

    const records = recData.records || [];
    if (records.length === 0) {
      const tr = el("tr");
      tr.appendChild(
        el("td", { colspan: "8", class: "empty" }, 'No receipts match this filter. Click "+ Simulate Receipt" to ingest one.')
      );
      tbody.appendChild(tr);
      return;
    }

    for (const item of records) {
      const r = item.receipt;
      const tr = el("tr");
      tr.appendChild(el("td", { class: "mono" }, r.receiptId));
      tr.appendChild(el("td", {}, r.siteId));
      tr.appendChild(el("td", {}, r.matchedPattern));
      tr.appendChild(el("td", {}, `${r.decision.analytics} / ${r.decision.marketing}`));
      tr.appendChild(el("td", {}, r.cmpName || r.source));
      tr.appendChild(el("td", { class: "mono", title: item.proofSha256 }, `${item.proofSha256.slice(0, 14)}...`));

      const statusTd = el("td");
      if (r.revokedAt) {
        statusTd.appendChild(el("span", { class: "badge badge-err" }, "Revoked"));
      } else {
        statusTd.appendChild(el("span", { class: "badge badge-ok" }, "Active"));
      }
      tr.appendChild(statusTd);

      const actionTd = el("td");
      if (!r.revokedAt) {
        const btn = el("button", { class: "btn btn-sm" }, "Revoke");
        btn.addEventListener("click", async () => {
          await fetch(`/v1/receipts/${encodeURIComponent(r.receiptId)}/revoke`, { method: "POST" });
          await refreshVault();
        });
        actionTd.appendChild(btn);
      } else {
        actionTd.appendChild(el("span", { class: "muted" }, "Art. 7.3 logged"));
      }
      tr.appendChild(actionTd);
      tbody.appendChild(tr);
    }
  }

  const SIM_DOMAINS = [
    { siteId: "artesania-mediterranea.es", source: "native_sdk", analytics: "first_party_only", marketing: "denied", vendors: 3, pattern: "standard" },
    { siteId: "diario-continental.es", source: "cmp_bridge", cmpName: "Sourcepoint", analytics: "granted", marketing: "personalized", vendors: 42, pattern: "value_exchange", accessModel: "consent-or-pay" },
    { siteId: "manufaktur-berlin.de", source: "cmp_bridge", cmpName: "Borlabs Cookie", analytics: "granted", marketing: "denied", vendors: 6, pattern: "standard" },
    { siteId: "maison-lumiere.fr", source: "cmp_bridge", cmpName: "Axeptio", analytics: "first_party_only", marketing: "contextual_only", vendors: 11, pattern: "standard" }
  ];
  let simIdx = 0;

  document.getElementById("btnSimulateReceipt").addEventListener("click", async () => {
    const pick = SIM_DOMAINS[simIdx % SIM_DOMAINS.length];
    simIdx += 1;
    const now = new Date();
    const expires = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000);
    const rand = Math.random().toString(16).slice(2, 10);
    const receipt = {
      receiptId: `eucp_${now.getTime().toString(36)}_${rand}`,
      timestamp: now.toISOString(),
      siteId: pick.siteId,
      policyVersion: "2026-01",
      accessModel: pick.accessModel || "free",
      matchedPattern: pick.pattern,
      expiresAt: expires.toISOString(),
      thirdPartyVendorCount: pick.vendors,
      source: pick.source,
      ...(pick.cmpName ? { cmpName: pick.cmpName } : {}),
      decision: {
        essential: true,
        functional: true,
        analytics: pick.analytics,
        marketing: pick.marketing,
        legitimateInterestObjected: pick.marketing !== "personalized"
      }
    };

    await fetch("/v1/receipts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(receipt)
    });
    await refreshVault();
  });

  document.getElementById("btnRefreshVault").addEventListener("click", refreshVault);

  document.getElementById("btnExportCsv").addEventListener("click", () => {
    const siteId = document.getElementById("filterSite").value.trim();
    const qs = new URLSearchParams({ format: "csv" });
    if (siteId) qs.set("siteId", siteId);
    window.location.href = `/v1/export?${qs.toString()}`;
  });

  document.getElementById("btnExportJson").addEventListener("click", () => {
    const siteId = document.getElementById("filterSite").value.trim();
    const qs = new URLSearchParams({ format: "json" });
    if (siteId) qs.set("siteId", siteId);
    window.open(`/v1/export?${qs.toString()}`, "_blank", "noopener");
  });

  function renderAuditReport(report) {
    const box = document.getElementById("auditResult");
    box.replaceChildren();

    const gradeClass =
      report.frictionGrade === "A"
        ? "badge-ok"
        : report.frictionGrade === "B" || report.frictionGrade === "C"
          ? "badge-warn"
          : "badge-err";

    const header = el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;" });
    header.appendChild(el("strong", {}, `${report.siteId} (${report.platform})`));
    header.appendChild(
      el("span", { class: `badge ${gradeClass}` }, `Grade ${report.frictionGrade} · Score ${report.frictionScore}/100`)
    );
    box.appendChild(header);

    const summary = el(
      "p",
      { class: "muted", style: "margin-bottom:10px;" },
      `CMPs: ${report.detectedCmps.map((c) => `${c.name} (${c.estimatedWeightKb} KB)`).join(", ") || "None"} · Est. Analytics Recovery: +${report.estimatedAnalyticsRecoveryPct}% · Rec: ${report.recommendedIntegration}`
    );
    box.appendChild(summary);

    for (const sig of report.darkPatternSignals || []) {
      const div = el("div", { class: `signal-item signal-${sig.severity}` });
      div.appendChild(el("strong", {}, `[${sig.severity.toUpperCase()}] ${sig.code}`));
      div.appendChild(el("div", {}, sig.message));
      div.appendChild(el("div", { class: "muted" }, sig.edpbReference));
      box.appendChild(div);
    }

    box.appendChild(el("h4", { style: "margin:12px 0 6px;font-size:0.86rem;" }, "Recommended Integration Snippet"));
    box.appendChild(el("pre", { class: "code-box" }, report.snippet));
  }

  function buildAuditPayload() {
    const url = document.getElementById("auditUrl").value.trim();
    if (url) return { url };
    return { sampleId: document.getElementById("auditSample").value };
  }

  document.getElementById("btnAuditPreview").addEventListener("click", async () => {
    const trace = document.getElementById("x402Trace");
    const payload = buildAuditPayload();
    trace.textContent = `POST /api/v1/audit/preview\nBody: ${JSON.stringify(payload)}`;
    const resp = await fetch("/api/v1/audit/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await resp.json();
    if (data.ok && data.report) {
      renderAuditReport(data.report);
      trace.textContent += `\n\nHTTP 200 OK (Free Preview · $0.00)`;
    } else {
      trace.textContent += `\n\nError: ${data.error || "Unknown error"}`;
    }
  });

  document.getElementById("btnAuditDeepX402").addEventListener("click", async () => {
    const trace = document.getElementById("x402Trace");
    const payload = buildAuditPayload();
    const lines = [`1) POST /api/v1/audit/deep (unpaid)`];
    trace.textContent = lines.join("\n");

    const first = await fetch("/api/v1/audit/deep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const firstJson = await first.json();
    lines.push(`<- HTTP ${first.status} (${firstJson.error || "ok"})`);

    if (first.status !== 402 || !firstJson.paymentRequired) {
      trace.textContent = lines.join("\n");
      return;
    }

    const req = firstJson.paymentRequired;
    lines.push(`   PAYMENT-REQUIRED: ${req.priceUsd} USDC on ${req.network} (mode: ${req.mode})`);

    const signed = {
      x402Version: 2,
      scheme: "exact",
      network: req.network,
      payTo: req.payTo,
      amount: req.maxAmountRequired,
      payer: "0xDemoAgent000000000000000000000000000001",
      nonce: req.nonce,
      signature: `mock_sig_${req.nonce}`
    };
    const encodedSig = btoa(JSON.stringify(signed));
    lines.push(`2) Retry POST /api/v1/audit/deep with PAYMENT-SIGNATURE`);
    trace.textContent = lines.join("\n");

    const second = await fetch("/api/v1/audit/deep", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "PAYMENT-SIGNATURE": encodedSig
      },
      body: JSON.stringify(payload)
    });
    const secondJson = await second.json();
    lines.push(`<- HTTP ${second.status} Settled (${secondJson.payment?.txHash?.slice(0, 20) || "n/a"}...)`);
    trace.textContent = lines.join("\n");

    if (secondJson.ok && secondJson.report) {
      renderAuditReport(secondJson.report);
    }
  });

  // Tab 3 MCP setup
  const origin = window.location.origin;
  document.getElementById("mcpConfigBox").textContent = JSON.stringify(
    {
      mcpServers: {
        "eu-consent-passport-cloud": {
          url: `${origin}/mcp`,
          transport: "streamable-http"
        }
      }
    },
    null,
    2
  );

  document.getElementById("btnTestMcp").addEventListener("click", async () => {
    const out = document.getElementById("mcpOutputBox");
    out.textContent = "Calling POST /mcp (tools/list)...";
    const resp = await fetch("/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })
    });
    const data = await resp.json();
    out.textContent = JSON.stringify(data, null, 2);
  });

  loadHealth();
  refreshVault();
})();
