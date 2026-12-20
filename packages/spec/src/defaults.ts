import type { PresetId, UserPassport } from "./types.js";

export const PASSPORT_PRESETS: Record<Exclude<PresetId, "custom">, UserPassport> = {
  balanced: {
    version: "1.0",
    configured: true,
    presetId: "balanced",
    standard: {
      functional: true,
      analytics: "first_party_only",
      marketing: "deny",
      legitimateInterest: "object",
      defaultTtlDays: 180
    },
    valueExchange: {
      policy: "contextual_for_free_access",
      consentTtlDays: 60
    },
    trust: {
      maxThirdPartyVendors: 20,
      exceedVendorAction: "ask_once",
      trustedDomains: [],
      domainOverrides: {}
    }
  },
  strict_privacy: {
    version: "1.0",
    configured: true,
    presetId: "strict_privacy",
    standard: {
      functional: true,
      analytics: "deny",
      marketing: "deny",
      legitimateInterest: "object",
      defaultTtlDays: 90
    },
    valueExchange: {
      policy: "reject_and_show_alternatives",
      consentTtlDays: 30
    },
    trust: {
      maxThirdPartyVendors: 5,
      exceedVendorAction: "restrict_to_essential",
      trustedDomains: [],
      domainOverrides: {}
    }
  },
  open_access: {
    version: "1.0",
    configured: true,
    presetId: "open_access",
    standard: {
      functional: true,
      analytics: "grant",
      marketing: "contextual_only",
      legitimateInterest: "analytics_only",
      defaultTtlDays: 180
    },
    valueExchange: {
      policy: "accept_for_free_access",
      consentTtlDays: 90
    },
    trust: {
      maxThirdPartyVendors: null,
      exceedVendorAction: "restrict_to_essential",
      trustedDomains: [],
      domainOverrides: {}
    }
  }
};

export function createInitialPassport(): UserPassport {
  return {
    ...structuredClone(PASSPORT_PRESETS.balanced),
    configured: false
  };
}

export function normalizeDomain(input: string): string {
  const trimmed = input.trim().toLowerCase();
  try {
    const withProto = trimmed.includes("://") ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return trimmed.replace(/^www\./, "").split("/")[0] || trimmed;
  }
}
