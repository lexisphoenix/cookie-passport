const CMP_SIGNATURES = [
  { name: "OneTrust", pattern: /cdn\.cookielaw\.org|optanon|OneTrust/i, kb: 290 },
  { name: "Didomi", pattern: /sdk\.privacy-center\.org|didomiOnReady|window\.Didomi/i, kb: 185 },
  { name: "Cookiebot", pattern: /consent\.cookiebot\.com|CookiebotOnLoad/i, kb: 115 },
  { name: "Usercentrics", pattern: /app\.usercentrics\.eu|UC_UI/i, kb: 210 },
  { name: "Sourcepoint", pattern: /sp-prod\.net|_sp_queue|sourcepoint/i, kb: 245 },
  { name: "Quantcast / InMobi", pattern: /quantcast\.mgr\.consensu\.org|inmobi\.com\/choice/i, kb: 165 },
  { name: "Google Funding Choices", pattern: /fundingchoicesmessages\.google\.com|googlefc/i, kb: 130 },
  { name: "iubenda", pattern: /cdn\.iubenda\.com|_iub\.csConfiguration/i, kb: 140 },
  { name: "Complianz", pattern: /complianz-gdpr|cmplz_/i, kb: 75 }
];

export const SAMPLES = {
  wp_ecommerce: {
    url: "https://artesania-mediterranea.es",
    html: `<link href="/wp-content/themes/shop/style.css"><script src="https://consent.cookiebot.com/uc.js"></script><script src="https://www.googletagmanager.com/gtm.js"></script>`
  },
  eu_publisher: {
    url: "https://cronica-europea.es",
    html: `<script src="https://sdk.privacy-center.org/loader.js"></script><script>window.__tcfapi=function(){};</script><script src="https://www.googletagmanager.com/gtm.js"></script>`
  },
  passport_ready: {
    url: "https://cookiepassport.eu",
    html: `<script>gtag('consent','default',{analytics_storage:'denied'});EUConsentPassportSDK.initConsentPassport({});</script>`
  }
};

export function isSafePublicUrl(raw) {
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const h = u.hostname.toLowerCase();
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

export function analyzeHtml(url, html) {
  let siteId = url;
  try {
    siteId = new URL(url).hostname.replace(/^www\./, "");
  } catch {}

  const detectedCmps = CMP_SIGNATURES.filter((s) => s.pattern.test(html)).map((s) => ({
    name: s.name,
    estimatedWeightKb: s.kb
  }));
  const isWp = /wp-content\/|wp-includes\/|woocommerce/i.test(html);
  const hasGtm = /googletagmanager\.com\/gtm\.js/i.test(html);
  const hasGcm = /gtag\(\s*['"]consent['"]/i.test(html);
  const hasPassport = /euConsentPassport|EUConsentPassportSDK|eu-consent-passport/i.test(html);
  const estimatedCmpWeightKb = detectedCmps.reduce((a, b) => a + b.estimatedWeightKb, 0);

  let frictionGrade = "B";
  if (hasPassport) frictionGrade = "A";
  else if (estimatedCmpWeightKb >= 200 || detectedCmps.length >= 2) frictionGrade = "D";
  else if (estimatedCmpWeightKb >= 100 || (detectedCmps.length === 1 && !hasGcm)) frictionGrade = "C";

  const recommendedIntegration = hasPassport
    ? "already_ready"
    : isWp
      ? "wp_plugin"
      : hasGtm
        ? "gtm_template"
        : "sdk_script";

  const estimatedAnalyticsRecoveryPct = hasPassport ? 0 : detectedCmps.length > 0 ? 22 : 14;

  const snippet =
    recommendedIntegration === "already_ready"
      ? `// ${siteId} already supports Cookie Passport (eu-consent-passport/1.0).`
      : recommendedIntegration === "wp_plugin"
        ? `1. Upload eu-consent-passport.zip (8 KB) in WordPress -> Plugins -> Add New\n2. Settings -> EU Consent Passport: declare your purposes & enable Consent Mode v2\n3. Optional: keep ${detectedCmps[0]?.name || "your legacy banner"} only as fallback for visitors without a Passport.`
        : recommendedIntegration === "gtm_template"
          ? `1. Import template.tpl in Google Tag Manager -> Templates -> Tag Templates\n2. Fire "EU Consent Passport v1.0" on "Consent Initialization - All Pages"\n3. Trigger ${detectedCmps[0]?.name || "your legacy CMP"} only on dataLayer event: "eu_consent_passport_fallback".`
          : `<script src="https://cookiepassport.org/sdk/passport.js"></script>\n<script>\n  EUConsentPassportSDK.initConsentPassport({\n    siteId: "${siteId}",\n    policyVersion: "2026-01",\n    policyUrl: "https://${siteId}/cookies",\n    accessModel: "free",\n    requestedPurposes: { functional: true, analytics: { firstParty: true, thirdParty: false } },\n    thirdPartyVendorCount: 3,\n    onConsentResolved: (res) => console.log("GDPR receipt:", res.receipt.receiptId),\n    onFallbackToBanner: () => loadLegacyBanner()\n  });\n</script>`;

  return {
    siteId,
    detectedCmps,
    estimatedCmpWeightKb,
    frictionGrade,
    recommendedIntegration,
    estimatedAnalyticsRecoveryPct,
    snippet
  };
}
