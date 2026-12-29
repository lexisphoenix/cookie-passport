/**
 * Deterministic EU Cookie Friction, CMP Weight & EDPB Dark-Pattern Auditor.
 * Designed for Cloudflare Workers (bounded streaming HTML read + strict SSRF protection).
 */

export interface CmpSignatureMeta {
  id: string;
  name: string;
  estimatedWeightKb: number;
  programmaticBridgeSupported: boolean;
  tcfCompliant: boolean;
  pattern: RegExp;
}

export interface DetectedCmpInfo {
  id: string;
  name: string;
  estimatedWeightKb: number;
  programmaticBridgeSupported: boolean;
  tcfCompliant: boolean;
}

export interface DarkPatternSignal {
  code:
    | "CONSENT_OR_PAY_WALL"
    | "HEAVY_CMP_SCRIPT_BLOAT"
    | "MULTI_CMP_CONFLICT"
    | "MISSING_CONSENT_MODE_V2"
    | "HIGH_THIRD_PARTY_SCRIPT_COUNT"
    | "NO_EU_CONSENT_PASSPORT";
  severity: "low" | "medium" | "high";
  edpbReference: string;
  message: string;
}

export interface DeepAuditReport {
  siteId: string;
  url: string;
  auditedAt: string;
  detectedCmps: DetectedCmpInfo[];
  platform: "wordpress" | "shopify" | "webflow" | "custom";
  hasGtm: boolean;
  hasGoogleConsentModeV2: boolean;
  hasTcfV22: boolean;
  hasConsentOrPayWall: boolean;
  hasEuConsentPassport: boolean;
  estimatedCmpWeightKb: number;
  thirdPartyScriptCount: number;
  frictionScore: number; // 0 (zero friction) to 100 (severe friction)
  frictionGrade: "A" | "B" | "C" | "D";
  recommendedIntegration: "wp_plugin" | "gtm_template" | "sdk_script" | "already_ready";
  estimatedAnalyticsRecoveryPct: number;
  darkPatternSignals: DarkPatternSignal[];
  snippet: string;
}

export const EU_CMP_SIGNATURES: CmpSignatureMeta[] = [
  {
    id: "onetrust",
    name: "OneTrust",
    pattern: /cdn\.cookielaw\.org|optanon|OneTrust/i,
    estimatedWeightKb: 290,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "didomi",
    name: "Didomi",
    pattern: /sdk\.privacy-center\.org|didomiOnReady|window\.Didomi/i,
    estimatedWeightKb: 185,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "cookiebot",
    name: "Cookiebot",
    pattern: /consent\.cookiebot\.com|CookiebotOnLoad/i,
    estimatedWeightKb: 115,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "usercentrics",
    name: "Usercentrics",
    pattern: /app\.usercentrics\.eu|UC_UI/i,
    estimatedWeightKb: 210,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "sourcepoint",
    name: "Sourcepoint",
    pattern: /sp-prod\.net|_sp_queue|sourcepoint/i,
    estimatedWeightKb: 245,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "quantcast_choice",
    name: "Quantcast / InMobi Choice",
    pattern: /quantcast\.mgr\.consensu\.org|inmobi\.com\/choice|__qcCmp/i,
    estimatedWeightKb: 165,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "google_fc",
    name: "Google Funding Choices",
    pattern: /fundingchoicesmessages\.google\.com|googlefc/i,
    estimatedWeightKb: 130,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "iubenda",
    name: "iubenda",
    pattern: /cdn\.iubenda\.com|_iub\.csConfiguration/i,
    estimatedWeightKb: 140,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  },
  {
    id: "complianz",
    name: "Complianz",
    pattern: /complianz-gdpr|cmplz_/i,
    estimatedWeightKb: 75,
    programmaticBridgeSupported: true,
    tcfCompliant: false
  },
  {
    id: "borlabs",
    name: "Borlabs Cookie",
    pattern: /borlabs-cookie|BorlabsCookie/i,
    estimatedWeightKb: 85,
    programmaticBridgeSupported: true,
    tcfCompliant: false
  },
  {
    id: "axeptio",
    name: "Axeptio",
    pattern: /static\.axept\.io|axeptioSDK|_axcb/i,
    estimatedWeightKb: 120,
    programmaticBridgeSupported: true,
    tcfCompliant: true
  }
];

const CONSENT_OR_PAY_REGEX =
  /rechazar y pagar|aceptar y continuar|acepta para leer gratis|consent or pay|pay or okay|pay or accept|subscribe to reject|pur-abo|weiter mit werbung|accepter et continuer|rifiuta e abbonati/i;

export function isSafePublicUrl(raw: string): URL | null {
  try {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 2048) return null;
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;

    const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (!h || !h.includes(".")) return null;

    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      h.endsWith(".localhost") ||
      /^0\./.test(h) ||
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^169\.254\./.test(h) ||
      /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
      h === "::1" ||
      h.startsWith("fc") ||
      h.startsWith("fd") ||
      h.startsWith("fe80") ||
      h === "metadata.google.internal"
    ) {
      return null;
    }

    return u;
  } catch {
    return null;
  }
}

/**
 * Streams a bounded HTML slice from a remote response to avoid unbounded Worker memory allocation.
 */
export async function fetchBoundedHtml(
  safeUrl: URL,
  maxBytes = 384_000,
  timeoutMs = 5500
): Promise<{ html: string; status: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "CookiePassportCloudAuditor/1.0 (+https://cookiepassport.eu)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1"
      }
    });

    // Verify final redirected URL is still public (prevents open-redirect SSRF)
    if (resp.url && !isSafePublicUrl(resp.url)) {
      throw new Error("Redirected to a disallowed private/internal host");
    }

    if (!resp.body) {
      return { html: "", status: resp.status };
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: false });
    let total = 0;
    let html = "";

    try {
      while (total < maxBytes) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        const remaining = maxBytes - total;
        const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
        html += decoder.decode(slice, { stream: true });
        total += slice.byteLength;
      }
      html += decoder.decode();
    } finally {
      await reader.cancel().catch(() => {});
    }

    return { html, status: resp.status };
  } finally {
    clearTimeout(timer);
  }
}

function countThirdPartyScripts(html: string, siteId: string): number {
  const scriptSrcRegex = /<script\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)["']/gi;
  const hosts = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = scriptSrcRegex.exec(html)) !== null) {
    try {
      const host = new URL(match[1]).hostname.toLowerCase().replace(/^www\./, "");
      if (host && host !== siteId && !host.endsWith(`.${siteId}`)) {
        hosts.add(host);
      }
    } catch {
      // ignore invalid script src
    }
  }
  return hosts.size;
}

function extractSiteId(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] || "sitio.eu";
  }
}

function buildRecommendedSnippet(
  siteId: string,
  integration: DeepAuditReport["recommendedIntegration"],
  cmps: DetectedCmpInfo[]
): string {
  if (integration === "already_ready") {
    return `// ${siteId} already supports eu-consent-passport/1.0. Connect Passport Cloud Vault (POST /v1/receipts) for GDPR Art. 7.1 audit exports.`;
  }
  if (integration === "wp_plugin") {
    return [
      `1. Install packages/wp-plugin/dist/eu-consent-passport.zip (8 KB) in WordPress.`,
      `2. Configure purposes + Passport Cloud Vault endpoint in Settings -> EU Consent Passport.`,
      cmps.length > 0
        ? `3. Keep ${cmps[0].name} strictly as fallback for browsers without a Consent Passport.`
        : `3. Enable built-in lightweight fallback banner + Google Consent Mode v2.`
    ].join("\n");
  }
  if (integration === "gtm_template") {
    return [
      `1. Import packages/gtm-template/template.tpl into Google Tag Manager.`,
      `2. Trigger "EU Consent Passport v1.0" on "Consent Initialization - All Pages".`,
      `3. Fire ${cmps[0]?.name ?? "legacy CMP"} only on dataLayer event "eu_consent_passport_fallback".`
    ].join("\n");
  }
  return `<script src="https://cookiepassport.eu/sdk/passport.js"></script>
<script>
  EUConsentPassportSDK.initConsentPassport({
    siteId: "${siteId}",
    policyVersion: "2026-01",
    policyUrl: "https://${siteId}/cookies",
    accessModel: "free",
    requestedPurposes: {
      functional: true,
      analytics: { firstParty: true, thirdParty: false },
      marketing: { contextual: false, personalized: false }
    },
    thirdPartyVendorCount: 3,
    passportCloud: { endpoint: "https://vault.cookiepassport.eu" },
    onFallbackToBanner: () => { /* Load legacy banner only when no Passport is present */ }
  });
</script>`;
}

export function auditHtmlDeep(url: string, html: string): DeepAuditReport {
  const siteId = extractSiteId(url);
  const detectedCmps: DetectedCmpInfo[] = [];

  for (const sig of EU_CMP_SIGNATURES) {
    if (sig.pattern.test(html)) {
      detectedCmps.push({
        id: sig.id,
        name: sig.name,
        estimatedWeightKb: sig.estimatedWeightKb,
        programmaticBridgeSupported: sig.programmaticBridgeSupported,
        tcfCompliant: sig.tcfCompliant
      });
    }
  }

  const isWordPress = /wp-content\/|wp-includes\/|woocommerce/i.test(html);
  const isShopify = /cdn\.shopify\.com|Shopify\.theme/i.test(html);
  const isWebflow = /webflow\.js|data-wf-site/i.test(html);
  const platform: DeepAuditReport["platform"] = isWordPress
    ? "wordpress"
    : isShopify
      ? "shopify"
      : isWebflow
        ? "webflow"
        : "custom";

  const hasGtm = /googletagmanager\.com\/gtm\.js/i.test(html);
  const hasGoogleConsentModeV2 = /gtag\(\s*['"]consent['"]/i.test(html);
  const hasTcfV22 = /__tcfapi|tcfapi/i.test(html);
  const hasConsentOrPayWall = CONSENT_OR_PAY_REGEX.test(html);
  const hasEuConsentPassport =
    /euConsentPassport|EUConsentPassportSDK|eu-consent-passport|cookiepassport\.eu\/sdk/i.test(html);

  const estimatedCmpWeightKb = detectedCmps.reduce((sum, c) => sum + c.estimatedWeightKb, 0);
  const thirdPartyScriptCount = countThirdPartyScripts(html, siteId);

  const darkPatternSignals: DarkPatternSignal[] = [];

  if (hasConsentOrPayWall) {
    darkPatternSignals.push({
      code: "CONSENT_OR_PAY_WALL",
      severity: "high",
      edpbReference: "EDPB Opinion 08/2024 on Consent or Pay",
      message: "Detected pay-or-accept wording; requires honest Value-Exchange negotiation (Pattern 2)."
    });
  }
  if (estimatedCmpWeightKb >= 180) {
    darkPatternSignals.push({
      code: "HEAVY_CMP_SCRIPT_BLOAT",
      severity: "high",
      edpbReference: "Core Web Vitals / LCP Cookie Banner Friction",
      message: `Estimated CMP bundle weight is ${estimatedCmpWeightKb} KB (vs 1.2 KB for EU Consent Passport SDK).`
    });
  }
  if (detectedCmps.length >= 2) {
    darkPatternSignals.push({
      code: "MULTI_CMP_CONFLICT",
      severity: "high",
      edpbReference: "GDPR Art. 7.1 Consent Integrity",
      message: `Multiple overlapping CMPs detected (${detectedCmps.map((c) => c.name).join(", ")}), risking contradictory consent states.`
    });
  }
  if (hasGtm && !hasGoogleConsentModeV2 && !hasEuConsentPassport) {
    darkPatternSignals.push({
      code: "MISSING_CONSENT_MODE_V2",
      severity: "medium",
      edpbReference: "EU DMA / Google Consent Mode v2 (EEA requirement)",
      message: "Google Tag Manager detected without explicit gtag('consent', ...) initialization in initial HTML."
    });
  }
  if (thirdPartyScriptCount >= 8) {
    darkPatternSignals.push({
      code: "HIGH_THIRD_PARTY_SCRIPT_COUNT",
      severity: "medium",
      edpbReference: "GDPR Art. 5(1)(c) Data Minimization",
      message: `Detected ${thirdPartyScriptCount} distinct third-party script hosts on initial load.`
    });
  }
  if (!hasEuConsentPassport) {
    darkPatternSignals.push({
      code: "NO_EU_CONSENT_PASSPORT",
      severity: "low",
      edpbReference: "eu-consent-passport/1.0 Bilateral Standard",
      message: "Site does not yet declare bilateral eu-consent-passport/1.0 support; visitors face manual modal friction."
    });
  }

  let frictionScore = hasEuConsentPassport ? 8 : 22;
  if (!hasEuConsentPassport) {
    frictionScore += Math.min(35, Math.round(estimatedCmpWeightKb / 7));
    if (detectedCmps.length >= 2) frictionScore += 18;
    if (hasConsentOrPayWall) frictionScore += 18;
    if (hasGtm && !hasGoogleConsentModeV2) frictionScore += 12;
    if (thirdPartyScriptCount >= 8) frictionScore += 10;
  }
  frictionScore = Math.min(100, Math.max(0, frictionScore));

  let frictionGrade: DeepAuditReport["frictionGrade"] = "B";
  if (hasEuConsentPassport || frictionScore <= 20) frictionGrade = "A";
  else if (frictionScore >= 68 || estimatedCmpWeightKb >= 200 || detectedCmps.length >= 2) frictionGrade = "D";
  else if (frictionScore >= 42 || estimatedCmpWeightKb >= 100) frictionGrade = "C";

  let recommendedIntegration: DeepAuditReport["recommendedIntegration"] = "sdk_script";
  if (hasEuConsentPassport) recommendedIntegration = "already_ready";
  else if (platform === "wordpress") recommendedIntegration = "wp_plugin";
  else if (hasGtm) recommendedIntegration = "gtm_template";

  const estimatedAnalyticsRecoveryPct = hasEuConsentPassport
    ? 0
    : frictionGrade === "D"
      ? 26
      : frictionGrade === "C"
        ? 21
        : 14;

  return {
    siteId,
    url,
    auditedAt: new Date().toISOString(),
    detectedCmps,
    platform,
    hasGtm,
    hasGoogleConsentModeV2,
    hasTcfV22,
    hasConsentOrPayWall,
    hasEuConsentPassport,
    estimatedCmpWeightKb,
    thirdPartyScriptCount,
    frictionScore,
    frictionGrade,
    recommendedIntegration,
    estimatedAnalyticsRecoveryPct,
    darkPatternSignals,
    snippet: buildRecommendedSnippet(siteId, recommendedIntegration, detectedCmps)
  };
}

export const SAMPLE_DOMAINS: Record<string, { label: string; url: string; html: string }> = {
  wp_cookiebot: {
    label: "E-commerce WordPress + Cookiebot + GTM",
    url: "https://artesania-mediterranea.es",
    html: `<html><head><link href="/wp-content/themes/shop/style.css"><script src="https://consent.cookiebot.com/uc.js"></script><script src="https://www.googletagmanager.com/gtm.js?id=GTM-DEMO"></script></head><body>WooCommerce</body></html>`
  },
  eu_publisher_paywall: {
    label: "Diario Europeo + Sourcepoint + Consent-or-Pay",
    url: "https://diario-continental.es",
    html: `<html><head><script src="https://cdn.sp-prod.net/wrapperMessagingWithoutDetection.js"></script><script>window.__tcfapi=function(){};</script><script src="https://www.googletagmanager.com/gtm.js?id=GTM-PUB"></script></head><body><div class="paywall">Acepta para leer gratis o rechazar y pagar 2,99€/mes.</div></body></html>`
  },
  dach_borlabs: {
    label: "Tienda DACH WordPress + Borlabs Cookie",
    url: "https://manufaktur-berlin.de",
    html: `<html><head><link href="/wp-content/plugins/borlabs-cookie/assets/css/borlabs.css"><script>window.BorlabsCookie={};</script></head><body>Shop</body></html>`
  },
  fr_axeptio: {
    label: "Boutique FR + Axeptio + Consent Mode v2",
    url: "https://maison-lumiere.fr",
    html: `<html><head><script src="https://static.axept.io/sdk.js"></script><script>gtag('consent','default',{analytics_storage:'denied'});</script></head><body>Boutique</body></html>`
  },
  passport_ready: {
    label: "SaaS Europeo con EU Consent Passport",
    url: "https://metrica-limpia.eu",
    html: `<html><head><script src="https://cookiepassport.eu/sdk/passport.js"></script><script>gtag('consent','default',{analytics_storage:'denied'});EUConsentPassportSDK.initConsentPassport({});</script></head><body>SaaS</body></html>`
  }
};
