export interface DetectedCmp {
  name: string;
  estimatedWeightKb: number;
  programmaticBridgeSupported: boolean;
}

export interface AuditReport {
  siteId: string;
  url: string;
  detectedCmps: DetectedCmp[];
  platform: "wordpress" | "shopify" | "custom";
  hasGtm: boolean;
  hasGoogleConsentMode: boolean;
  hasTcf: boolean;
  hasEuConsentPassport: boolean;
  estimatedCmpWeightKb: number;
  frictionGrade: "A" | "B" | "C" | "D";
  recommendedIntegration: "wp_plugin" | "gtm_template" | "sdk_script" | "already_ready";
  estimatedAnalyticsRecoveryPct: number;
  snippet: string;
}

interface CmpSignature {
  name: string;
  pattern: RegExp;
  estimatedWeightKb: number;
  programmaticBridgeSupported: boolean;
}

const CMP_SIGNATURES: CmpSignature[] = [
  {
    name: "OneTrust",
    pattern: /cdn\.cookielaw\.org|optanon|OneTrust/i,
    estimatedWeightKb: 290,
    programmaticBridgeSupported: true
  },
  {
    name: "Didomi",
    pattern: /sdk\.privacy-center\.org|didomiOnReady|window\.Didomi/i,
    estimatedWeightKb: 185,
    programmaticBridgeSupported: true
  },
  {
    name: "Cookiebot",
    pattern: /consent\.cookiebot\.com|CookiebotOnLoad/i,
    estimatedWeightKb: 115,
    programmaticBridgeSupported: true
  },
  {
    name: "Usercentrics",
    pattern: /app\.usercentrics\.eu|UC_UI/i,
    estimatedWeightKb: 210,
    programmaticBridgeSupported: true
  },
  {
    name: "Sourcepoint",
    pattern: /sp-prod\.net|_sp_queue|sourcepoint/i,
    estimatedWeightKb: 245,
    programmaticBridgeSupported: true
  },
  {
    name: "Quantcast / InMobi Choice",
    pattern: /quantcast\.mgr\.consensu\.org|inmobi\.com\/choice/i,
    estimatedWeightKb: 165,
    programmaticBridgeSupported: true
  },
  {
    name: "Google Funding Choices",
    pattern: /fundingchoicesmessages\.google\.com|googlefc/i,
    estimatedWeightKb: 130,
    programmaticBridgeSupported: true
  },
  {
    name: "iubenda",
    pattern: /cdn\.iubenda\.com|_iub\.csConfiguration/i,
    estimatedWeightKb: 140,
    programmaticBridgeSupported: true
  },
  {
    name: "Complianz",
    pattern: /complianz-gdpr|cmplz_/i,
    estimatedWeightKb: 75,
    programmaticBridgeSupported: true
  },
  {
    name: "Borlabs Cookie",
    pattern: /borlabs-cookie|BorlabsCookie/i,
    estimatedWeightKb: 85,
    programmaticBridgeSupported: true
  },
  {
    name: "Axeptio",
    pattern: /static\.axept\.io|axeptioSDK|_axcb/i,
    estimatedWeightKb: 120,
    programmaticBridgeSupported: true
  }
];

function extractSiteId(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] || "sitio.eu";
  }
}

export function analyzeHtmlForCookieFriction(url: string, html: string): AuditReport {
  const siteId = extractSiteId(url);
  const detectedCmps: DetectedCmp[] = [];

  for (const sig of CMP_SIGNATURES) {
    if (sig.pattern.test(html)) {
      detectedCmps.push({
        name: sig.name,
        estimatedWeightKb: sig.estimatedWeightKb,
        programmaticBridgeSupported: sig.programmaticBridgeSupported
      });
    }
  }

  const isWordPress = /wp-content\/|wp-includes\/|woocommerce/i.test(html);
  const isShopify = /cdn\.shopify\.com|Shopify\.theme/i.test(html);
  const platform: AuditReport["platform"] = isWordPress
    ? "wordpress"
    : isShopify
      ? "shopify"
      : "custom";

  const hasGtm = /googletagmanager\.com\/gtm\.js/i.test(html);
  const hasGoogleConsentMode = /gtag\(\s*['"]consent['"]/i.test(html);
  const hasTcf = /__tcfapi|tcfapi/i.test(html);
  const hasEuConsentPassport =
    /euConsentPassport|EUConsentPassportSDK|eu-consent-passport/i.test(html);

  const estimatedCmpWeightKb = detectedCmps.reduce((sum, c) => sum + c.estimatedWeightKb, 0);

  let frictionGrade: AuditReport["frictionGrade"] = "B";
  if (hasEuConsentPassport) {
    frictionGrade = "A";
  } else if (estimatedCmpWeightKb >= 200 || detectedCmps.length >= 2) {
    frictionGrade = "D";
  } else if (estimatedCmpWeightKb >= 100 || (detectedCmps.length === 1 && !hasGoogleConsentMode)) {
    frictionGrade = "C";
  }

  let recommendedIntegration: AuditReport["recommendedIntegration"] = "sdk_script";
  if (hasEuConsentPassport) {
    recommendedIntegration = "already_ready";
  } else if (platform === "wordpress") {
    recommendedIntegration = "wp_plugin";
  } else if (hasGtm) {
    recommendedIntegration = "gtm_template";
  }

  const estimatedAnalyticsRecoveryPct = hasEuConsentPassport
    ? 0
    : detectedCmps.length > 0
      ? 22
      : 14;

  const snippet = buildRecommendedSnippet(siteId, recommendedIntegration, detectedCmps);

  return {
    siteId,
    url,
    detectedCmps,
    platform,
    hasGtm,
    hasGoogleConsentMode,
    hasTcf,
    hasEuConsentPassport,
    estimatedCmpWeightKb,
    frictionGrade,
    recommendedIntegration,
    estimatedAnalyticsRecoveryPct,
    snippet
  };
}

function buildRecommendedSnippet(
  siteId: string,
  integration: AuditReport["recommendedIntegration"],
  cmps: DetectedCmp[]
): string {
  if (integration === "already_ready") {
    return `// ${siteId} ya soporta EU Consent Passport v1.0. Activa Passport Cloud para archivar recibos RGPD Art. 7.1.`;
  }
  if (integration === "wp_plugin") {
    return [
      `1. Descarga packages/wp-plugin/dist/eu-consent-passport.zip (8 KB)`,
      `2. En WordPress -> Plugins -> Añadir nuevo -> Subir plugin`,
      `3. Ajustes -> EU Consent Passport: declara tus propósitos y activa Google Consent Mode v2.`,
      cmps.length > 0
        ? `   (Puedes desactivar ${cmps[0].name} o usarlo solo como fallback para tráfico sin Pasaporte.)`
        : ""
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (integration === "gtm_template") {
    return [
      `1. En Google Tag Manager -> Plantillas -> Importar packages/gtm-template/template.tpl`,
      `2. Crea etiqueta "EU Consent Passport v1.0" en activador "Consent Initialization - All Pages"`,
      `3. Dispara tu CMP actual (${cmps[0]?.name ?? "banner clásico"}) únicamente con el evento dataLayer: "eu_consent_passport_fallback".`
    ].join("\n");
  }

  return `<script src="https://unpkg.com/@eu-consent-passport/sdk/dist/index.global.js"></script>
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
    onConsentResolved: (res) => console.log("Recibo RGPD:", res.receipt.receiptId),
    onFallbackToBanner: () => { /* Carga tu banner tradicional solo si no hay Pasaporte */ }
  });
</script>`;
}

export const SAMPLE_AUDITS: Record<string, { label: string; url: string; html: string }> = {
  wp_ecommerce: {
    label: "E-commerce WordPress + Cookiebot",
    url: "https://artesania-mediterranea.es",
    html: `<html><head><link href="/wp-content/themes/shop/style.css"><script src="https://consent.cookiebot.com/uc.js"></script><script src="https://www.googletagmanager.com/gtm.js?id=GTM-DEMO"></script></head><body>WooCommerce</body></html>`
  },
  eu_publisher: {
    label: "Periódico Europeo + Didomi + TCF",
    url: "https://cronica-europea.es",
    html: `<html><head><script src="https://sdk.privacy-center.org/loader.js"></script><script>window.__tcfapi=function(){};</script><script src="https://www.googletagmanager.com/gtm.js?id=GTM-NEWS"></script></head><body>Noticias</body></html>`
  },
  passport_ready: {
    label: "SaaS Europeo con EU Consent Passport",
    url: "https://metrica-limpia.eu",
    html: `<html><head><script>gtag('consent','default',{analytics_storage:'denied'});EUConsentPassportSDK.initConsentPassport({});</script></head><body>SaaS</body></html>`
  }
};
