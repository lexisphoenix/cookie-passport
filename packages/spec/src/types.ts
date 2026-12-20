export const SPEC_VERSION = "eu-consent-passport/1.0" as const;

export type AccessModel = "free" | "consent-or-pay" | "contextual-or-pay";

export type AnalyticsPreference = "grant" | "first_party_only" | "deny";
export type MarketingPreference = "grant" | "contextual_only" | "deny";
export type LegitimateInterestPolicy = "object" | "analytics_only" | "allow";

export type ValueExchangePolicy =
  | "accept_for_free_access"
  | "contextual_for_free_access"
  | "reject_and_show_alternatives"
  | "ask_once";

export type ExceedVendorAction = "restrict_to_essential" | "ask_once";

export type PresetId = "balanced" | "strict_privacy" | "open_access" | "custom";

export interface ConsentDecision {
  essential: true;
  functional: boolean;
  analytics: "granted" | "first_party_only" | "denied";
  marketing: "personalized" | "contextual_only" | "denied";
  legitimateInterestObjected: boolean;
}

export interface DomainOverride {
  siteId: string;
  decision: ConsentDecision;
  policyVersion?: string;
  updatedAt: string;
  expiresAt: string;
}

export interface UserPassport {
  version: "1.0";
  configured: boolean;
  presetId: PresetId;
  /** Pattern 1: Standard EU websites (free access with granular choice) */
  standard: {
    functional: boolean;
    analytics: AnalyticsPreference;
    marketing: MarketingPreference;
    legitimateInterest: LegitimateInterestPolicy;
    defaultTtlDays: number;
  };
  /** Pattern 2: Value-Exchange / "Consent or Pay" publishers */
  valueExchange: {
    policy: ValueExchangePolicy;
    consentTtlDays: number;
  };
  /** Pattern 3: Trust boundaries & third-party vendor cap */
  trust: {
    /** null = no cap */
    maxThirdPartyVendors: number | null;
    exceedVendorAction: ExceedVendorAction;
    trustedDomains: string[];
    domainOverrides: Record<string, DomainOverride>;
  };
}

export interface SiteDeclaration {
  spec: typeof SPEC_VERSION;
  siteId: string;
  policyVersion: string;
  policyUrl: string;
  accessModel: AccessModel;
  requestedPurposes: {
    functional?: boolean;
    analytics?: {
      firstParty: boolean;
      thirdParty: boolean;
    };
    marketing?: {
      contextual: boolean;
      personalized: boolean;
    };
    legitimateInterestClaimed?: boolean;
  };
  thirdPartyVendorCount: number;
  tcf?: {
    enabled: boolean;
    cmpId?: number;
  };
  source?: "native_sdk" | "cmp_bridge";
}

export type GcmConsentState = "granted" | "denied";

export interface GoogleConsentModeV2 {
  security_storage: "granted";
  functionality_storage: GcmConsentState;
  personalization_storage: GcmConsentState;
  analytics_storage: GcmConsentState;
  ad_storage: GcmConsentState;
  ad_user_data: GcmConsentState;
  ad_personalization: GcmConsentState;
}

/**
 * IAB Europe TCF v2.2 Standardized Purposes (1–11)
 * 1: Store and/or access information on a device
 * 2: Use limited data to select advertising (basic/contextual)
 * 3: Create profiles for personalised advertising
 * 4: Use profiles to select personalised advertising
 * 5: Create profiles to personalise content
 * 6: Use profiles to select personalised content
 * 7: Measure advertising performance
 * 8: Measure content performance
 * 9: Understand audiences through statistics or combinations of data
 * 10: Develop and improve services
 * 11: Use limited data to select content
 */
export interface IabTcfV22Mapping {
  purposeConsents: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11, boolean>;
  purposeLegitimateInterests: Record<2 | 7 | 8 | 9 | 10 | 11, boolean>;
  specialFeatureOptins: Record<1 | 2, boolean>;
}

export type MatchedPattern =
  | "standard"
  | "value_exchange"
  | "vendor_cap_restricted"
  | "trusted_domain"
  | "domain_override";

export interface ConsentReceipt {
  receiptId: string;
  timestamp: string;
  siteId: string;
  policyVersion: string;
  accessModel: AccessModel;
  matchedPattern: MatchedPattern;
  expiresAt: string;
  thirdPartyVendorCount: number;
  decision: ConsentDecision;
  source: "native_sdk" | "cmp_bridge";
  cmpName?: string;
  revokedAt?: string;
}

export type PromptReason =
  | "value_exchange_ask_once"
  | "vendor_cap_exceeded"
  | "passport_not_configured";

export interface ConsentResponse {
  spec: typeof SPEC_VERSION;
  status: "resolved" | "prompt_required" | "invalid_declaration";
  promptReason?: PromptReason;
  decision?: ConsentDecision;
  googleConsentModeV2?: GoogleConsentModeV2;
  tcfV22?: IabTcfV22Mapping;
  receipt?: ConsentReceipt;
  errors?: string[];
}

export interface WindowConsentPassportApi {
  readonly spec: typeof SPEC_VERSION;
  readonly agent: string;
  negotiate(declaration: SiteDeclaration): Promise<ConsentResponse>;
  getStatus(siteId: string): Promise<ConsentReceipt | null>;
  revoke(siteId: string): Promise<{ revoked: boolean; timestamp: string }>;
}

declare global {
  interface Window {
    euConsentPassport?: WindowConsentPassportApi;
  }
}
