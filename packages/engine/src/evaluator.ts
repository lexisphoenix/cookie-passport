import {
  SPEC_VERSION,
  normalizeDomain,
  toGoogleConsentModeV2,
  toIabTcfV22,
  validateSiteDeclaration,
  type ConsentDecision,
  type ConsentResponse,
  type DomainOverride,
  type MatchedPattern,
  type SiteDeclaration,
  type UserPassport
} from "@eu-consent-passport/spec";
import { createConsentReceipt } from "./receipts.js";

export interface EvaluateOptions {
  now?: Date;
  cmpName?: string;
}

function buildResolvedResponse(
  declaration: SiteDeclaration,
  decision: ConsentDecision,
  matchedPattern: MatchedPattern,
  ttlDays: number,
  options?: EvaluateOptions
): ConsentResponse {
  const receipt = createConsentReceipt({
    siteId: declaration.siteId,
    policyVersion: declaration.policyVersion,
    accessModel: declaration.accessModel,
    matchedPattern,
    ttlDays,
    thirdPartyVendorCount: declaration.thirdPartyVendorCount,
    decision,
    source: declaration.source ?? "native_sdk",
    cmpName: options?.cmpName,
    now: options?.now
  });

  return {
    spec: SPEC_VERSION,
    status: "resolved",
    decision,
    googleConsentModeV2: toGoogleConsentModeV2(decision),
    tcfV22: toIabTcfV22(decision),
    receipt
  };
}

function isOverrideActive(override: DomainOverride | undefined, now: Date): override is DomainOverride {
  if (!override) return false;
  return new Date(override.expiresAt).getTime() > now.getTime();
}

function evaluateStandardPattern(
  passport: UserPassport,
  declaration: SiteDeclaration
): ConsentDecision {
  const req = declaration.requestedPurposes;
  const std = passport.standard;

  const functional = std.functional && Boolean(req.functional);

  let analytics: ConsentDecision["analytics"] = "denied";
  if (req.analytics && (req.analytics.firstParty || req.analytics.thirdParty)) {
    if (std.analytics === "grant") {
      analytics = req.analytics.thirdParty ? "granted" : "first_party_only";
    } else if (std.analytics === "first_party_only") {
      analytics = req.analytics.firstParty ? "first_party_only" : "denied";
    }
  }

  let marketing: ConsentDecision["marketing"] = "denied";
  if (req.marketing && (req.marketing.contextual || req.marketing.personalized)) {
    if (std.marketing === "grant") {
      marketing = req.marketing.personalized ? "personalized" : "contextual_only";
    } else if (std.marketing === "contextual_only") {
      marketing = req.marketing.contextual ? "contextual_only" : "denied";
    }
  }

  let legitimateInterestObjected = true;
  if (std.legitimateInterest === "allow") {
    legitimateInterestObjected = false;
  } else if (std.legitimateInterest === "analytics_only") {
    legitimateInterestObjected = analytics === "denied";
  }

  return {
    essential: true,
    functional,
    analytics,
    marketing,
    legitimateInterestObjected
  };
}

/**
 * Pure bilateral evaluation engine for EU Consent Passport v1.0.
 * Evaluates a website's SiteDeclaration against the user's 3-pattern UserPassport locally.
 */
export function evaluateDeclaration(
  passport: UserPassport,
  declaration: SiteDeclaration,
  options?: EvaluateOptions
): ConsentResponse {
  const now = options?.now ?? new Date();
  const validation = validateSiteDeclaration(declaration);
  if (!validation.valid) {
    return {
      spec: SPEC_VERSION,
      status: "invalid_declaration",
      errors: validation.errors
    };
  }

  const siteId = normalizeDomain(declaration.siteId);
  const req = declaration.requestedPurposes;

  // 1. Explicit per-domain override always wins (if not expired and policy hasn't changed materially)
  const override = passport.trust.domainOverrides[siteId];
  if (
    isOverrideActive(override, now) &&
    (!override.policyVersion || override.policyVersion === declaration.policyVersion)
  ) {
    const remainingDays = Math.max(
      1,
      Math.ceil((new Date(override.expiresAt).getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
    );
    return buildResolvedResponse(
      declaration,
      override.decision,
      "domain_override",
      remainingDays,
      options
    );
  }

  // 2. Passport must be explicitly configured by user (GDPR Art. 4(11) freely given & unambiguous)
  if (!passport.configured) {
    return {
      spec: SPEC_VERSION,
      status: "prompt_required",
      promptReason: "passport_not_configured"
    };
  }

  // 3. Pattern 3A: Trusted domains explicitly approved by user
  const isTrusted = passport.trust.trustedDomains.some(
    (d) => normalizeDomain(d) === siteId
  );
  if (isTrusted) {
    const trustedDecision: ConsentDecision = {
      essential: true,
      functional: Boolean(req.functional),
      analytics:
        req.analytics?.thirdParty
          ? "granted"
          : req.analytics?.firstParty
            ? "first_party_only"
            : "denied",
      marketing:
        req.marketing?.personalized
          ? "personalized"
          : req.marketing?.contextual
            ? "contextual_only"
            : "denied",
      legitimateInterestObjected: false
    };
    return buildResolvedResponse(
      declaration,
      trustedDecision,
      "trusted_domain",
      passport.standard.defaultTtlDays,
      options
    );
  }

  // 4. Pattern 2: Value-Exchange ("consent-or-pay" or "contextual-or-pay")
  if (
    declaration.accessModel === "consent-or-pay" ||
    declaration.accessModel === "contextual-or-pay"
  ) {
    const ve = passport.valueExchange;

    if (ve.policy === "ask_once") {
      return {
        spec: SPEC_VERSION,
        status: "prompt_required",
        promptReason: "value_exchange_ask_once"
      };
    }

    if (ve.policy === "accept_for_free_access") {
      const decision: ConsentDecision = {
        essential: true,
        functional: Boolean(req.functional),
        analytics:
          req.analytics?.thirdParty
            ? "granted"
            : req.analytics?.firstParty
              ? "first_party_only"
              : "denied",
        marketing:
          req.marketing?.personalized
            ? "personalized"
            : req.marketing?.contextual
              ? "contextual_only"
              : "denied",
        legitimateInterestObjected: false
      };
      return buildResolvedResponse(
        declaration,
        decision,
        "value_exchange",
        ve.consentTtlDays,
        options
      );
    }

    if (ve.policy === "contextual_for_free_access") {
      const supportsContextual =
        declaration.accessModel === "contextual-or-pay" || Boolean(req.marketing?.contextual);
      const decision: ConsentDecision = {
        essential: true,
        functional: passport.standard.functional && Boolean(req.functional),
        analytics:
          passport.standard.analytics !== "deny" && req.analytics?.firstParty
            ? "first_party_only"
            : "denied",
        marketing: supportsContextual ? "contextual_only" : "denied",
        legitimateInterestObjected: true
      };
      return buildResolvedResponse(
        declaration,
        decision,
        "value_exchange",
        ve.consentTtlDays,
        options
      );
    }

    // "reject_and_show_alternatives"
    const rejectDecision: ConsentDecision = {
      essential: true,
      functional: passport.standard.functional && Boolean(req.functional),
      analytics: "denied",
      marketing: "denied",
      legitimateInterestObjected: true
    };
    return buildResolvedResponse(
      declaration,
      rejectDecision,
      "value_exchange",
      ve.consentTtlDays,
      options
    );
  }

  // 5. Pattern 3B: Third-party vendor cap check (for free-access sites)
  const cap = passport.trust.maxThirdPartyVendors;
  if (cap !== null && declaration.thirdPartyVendorCount > cap) {
    if (passport.trust.exceedVendorAction === "ask_once") {
      return {
        spec: SPEC_VERSION,
        status: "prompt_required",
        promptReason: "vendor_cap_exceeded"
      };
    }

    // "restrict_to_essential": still allows first-party analytics if user enabled analytics & site supports 1st-party
    const restrictedDecision: ConsentDecision = {
      essential: true,
      functional: passport.standard.functional && Boolean(req.functional),
      analytics:
        passport.standard.analytics !== "deny" && req.analytics?.firstParty
          ? "first_party_only"
          : "denied",
      marketing: "denied",
      legitimateInterestObjected: true
    };
    return buildResolvedResponse(
      declaration,
      restrictedDecision,
      "vendor_cap_restricted",
      passport.standard.defaultTtlDays,
      options
    );
  }

  // 6. Pattern 1: Standard EU Web
  const stdDecision = evaluateStandardPattern(passport, declaration);
  return buildResolvedResponse(
    declaration,
    stdDecision,
    "standard",
    passport.standard.defaultTtlDays,
    options
  );
}

export function createDomainOverride(
  siteId: string,
  decision: ConsentDecision,
  ttlDays: number,
  policyVersion?: string,
  now: Date = new Date()
): DomainOverride {
  const normalized = normalizeDomain(siteId);
  const expires = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);
  return {
    siteId: normalized,
    decision,
    ...(policyVersion ? { policyVersion } : {}),
    updatedAt: now.toISOString(),
    expiresAt: expires.toISOString()
  };
}
