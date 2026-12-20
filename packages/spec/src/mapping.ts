import type {
  ConsentDecision,
  GoogleConsentModeV2,
  IabTcfV22Mapping
} from "./types.js";

/**
 * Deterministic mapping from an EU Consent Passport decision to Google Consent Mode v2.
 * Note: "first_party_only" analytics maps to analytics_storage="granted" only when the site
 * runs first-party measurement, and ad_* signals strictly follow marketing consent.
 */
export function toGoogleConsentModeV2(decision: ConsentDecision): GoogleConsentModeV2 {
  const analyticsGranted =
    decision.analytics === "granted" || decision.analytics === "first_party_only";
  const personalizedAds = decision.marketing === "personalized";
  const contextualOrPersonalizedAds =
    decision.marketing === "personalized" || decision.marketing === "contextual_only";

  return {
    security_storage: "granted",
    functionality_storage: decision.functional ? "granted" : "denied",
    personalization_storage: decision.functional && personalizedAds ? "granted" : "denied",
    analytics_storage: analyticsGranted ? "granted" : "denied",
    ad_storage: contextualOrPersonalizedAds ? "granted" : "denied",
    ad_user_data: personalizedAds ? "granted" : "denied",
    ad_personalization: personalizedAds ? "granted" : "denied"
  };
}

/**
 * Deterministic mapping from an EU Consent Passport decision to IAB Europe TCF v2.2
 * Purposes 1–11, Legitimate Interests, and Special Features (1: Precise Geolocation, 2: Device Scanning).
 */
export function toIabTcfV22(decision: ConsentDecision): IabTcfV22Mapping {
  const analyticsGranted =
    decision.analytics === "granted" || decision.analytics === "first_party_only";
  const contextualAds =
    decision.marketing === "contextual_only" || decision.marketing === "personalized";
  const personalizedAds = decision.marketing === "personalized";
  const anyStorageBeyondEssential =
    decision.functional || analyticsGranted || contextualAds || personalizedAds;

  const liAllowed = !decision.legitimateInterestObjected;

  return {
    purposeConsents: {
      1: anyStorageBeyondEssential, // Store/access info on device
      2: contextualAds,             // Basic/limited data advertising
      3: personalizedAds,           // Create personalised ads profile
      4: personalizedAds,           // Select personalised ads
      5: decision.functional && personalizedAds, // Create personalised content profile
      6: decision.functional && personalizedAds, // Select personalised content
      7: contextualAds && analyticsGranted,      // Measure advertising performance
      8: analyticsGranted,          // Measure content performance
      9: analyticsGranted,          // Audience research / statistics
      10: analyticsGranted,         // Develop and improve services
      11: decision.functional       // Use limited data to select content
    },
    purposeLegitimateInterests: {
      2: liAllowed && contextualAds,
      7: liAllowed && contextualAds && analyticsGranted,
      8: liAllowed && analyticsGranted,
      9: liAllowed && analyticsGranted,
      10: liAllowed && analyticsGranted,
      11: liAllowed && decision.functional
    },
    // Under GDPR, precise geolocation (SF1) and active device scanning (SF2) require explicit opt-in; never auto-granted.
    specialFeatureOptins: {
      1: false,
      2: false
    }
  };
}
