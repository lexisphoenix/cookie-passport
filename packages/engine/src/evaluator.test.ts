import { describe, expect, it } from "vitest";
import {
  PASSPORT_PRESETS,
  SPEC_VERSION,
  createInitialPassport,
  type SiteDeclaration
} from "@eu-consent-passport/spec";
import {
  createDomainOverride,
  evaluateDeclaration,
  getLatestActiveReceipt,
  recordReceipt,
  revokeSiteReceipts
} from "./index.js";

const standardShop: SiteDeclaration = {
  spec: SPEC_VERSION,
  siteId: "www.tienda-ejemplo.eu",
  policyVersion: "2026-01",
  policyUrl: "https://tienda-ejemplo.eu/cookies",
  accessModel: "free",
  requestedPurposes: {
    functional: true,
    analytics: { firstParty: true, thirdParty: true },
    marketing: { contextual: true, personalized: true },
    legitimateInterestClaimed: true
  },
  thirdPartyVendorCount: 6
};

const euNewspaper: SiteDeclaration = {
  spec: SPEC_VERSION,
  siteId: "diario-europa.es",
  policyVersion: "2026-02",
  policyUrl: "https://diario-europa.es/privacidad",
  accessModel: "consent-or-pay",
  requestedPurposes: {
    functional: true,
    analytics: { firstParty: true, thirdParty: true },
    marketing: { contextual: true, personalized: true },
    legitimateInterestClaimed: true
  },
  thirdPartyVendorCount: 140
};

describe("EU Consent Passport Engine", () => {
  it("requires explicit user configuration before auto-resolving (GDPR Art. 4(11))", () => {
    const unconfigured = createInitialPassport();
    const res = evaluateDeclaration(unconfigured, standardShop);
    expect(res.status).toBe("prompt_required");
    expect(res.promptReason).toBe("passport_not_configured");
  });

  it("resolves Pattern 1 (Standard) with Balanced preset: first-party analytics ON, ads OFF", () => {
    const passport = structuredClone(PASSPORT_PRESETS.balanced);
    const res = evaluateDeclaration(passport, standardShop);

    expect(res.status).toBe("resolved");
    expect(res.decision).toEqual({
      essential: true,
      functional: true,
      analytics: "first_party_only",
      marketing: "denied",
      legitimateInterestObjected: true
    });
    expect(res.googleConsentModeV2).toEqual({
      security_storage: "granted",
      functionality_storage: "granted",
      personalization_storage: "denied",
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });
    expect(res.tcfV22?.purposeConsents[8]).toBe(true);
    expect(res.tcfV22?.purposeConsents[3]).toBe(false);
    expect(res.tcfV22?.specialFeatureOptins[1]).toBe(false);
    expect(res.receipt?.siteId).toBe("tienda-ejemplo.eu");
    expect(res.receipt?.matchedPattern).toBe("standard");
  });

  it("resolves Pattern 2 (Value Exchange) with contextual ads when site supports contextual", () => {
    const passport = structuredClone(PASSPORT_PRESETS.balanced);
    const res = evaluateDeclaration(passport, euNewspaper);

    expect(res.status).toBe("resolved");
    expect(res.receipt?.matchedPattern).toBe("value_exchange");
    expect(res.decision?.marketing).toBe("contextual_only");
    expect(res.googleConsentModeV2?.ad_storage).toBe("granted");
    expect(res.googleConsentModeV2?.ad_personalization).toBe("denied");
    expect(res.googleConsentModeV2?.ad_user_data).toBe("denied");
    expect(res.tcfV22?.purposeConsents[2]).toBe(true); // Basic/contextual ads
    expect(res.tcfV22?.purposeConsents[3]).toBe(false); // No personalized ad profile
  });

  it("resolves Pattern 2 honestly when user chooses accept_for_free_access", () => {
    const passport = structuredClone(PASSPORT_PRESETS.open_access);
    const res = evaluateDeclaration(passport, euNewspaper);

    expect(res.status).toBe("resolved");
    expect(res.decision?.marketing).toBe("personalized");
    expect(res.googleConsentModeV2?.ad_personalization).toBe("granted");
    expect(res.receipt?.matchedPattern).toBe("value_exchange");
  });

  it("triggers prompt_required when Pattern 2 is set to ask_once", () => {
    const passport = structuredClone(PASSPORT_PRESETS.balanced);
    passport.valueExchange.policy = "ask_once";
    const res = evaluateDeclaration(passport, euNewspaper);

    expect(res.status).toBe("prompt_required");
    expect(res.promptReason).toBe("value_exchange_ask_once");
  });

  it("enforces Pattern 3 third-party vendor cap", () => {
    const heavySite: SiteDeclaration = {
      ...standardShop,
      siteId: "adtech-heavy.eu",
      thirdPartyVendorCount: 450
    };

    const passportAsk = structuredClone(PASSPORT_PRESETS.balanced);
    const resAsk = evaluateDeclaration(passportAsk, heavySite);
    expect(resAsk.status).toBe("prompt_required");
    expect(resAsk.promptReason).toBe("vendor_cap_exceeded");

    const passportRestrict = structuredClone(PASSPORT_PRESETS.balanced);
    passportRestrict.trust.exceedVendorAction = "restrict_to_essential";
    const resRestrict = evaluateDeclaration(passportRestrict, heavySite);
    expect(resRestrict.status).toBe("resolved");
    expect(resRestrict.receipt?.matchedPattern).toBe("vendor_cap_restricted");
    expect(resRestrict.decision?.marketing).toBe("denied");
    expect(resRestrict.decision?.analytics).toBe("first_party_only");
  });

  it("honors trusted domains and per-domain overrides with policy version awareness", () => {
    const passport = structuredClone(PASSPORT_PRESETS.strict_privacy);
    passport.trust.trustedDomains.push("tienda-ejemplo.eu");

    const trustedRes = evaluateDeclaration(passport, standardShop);
    expect(trustedRes.status).toBe("resolved");
    expect(trustedRes.receipt?.matchedPattern).toBe("trusted_domain");
    expect(trustedRes.decision?.analytics).toBe("granted");

    // Override takes precedence even over trusted domain
    passport.trust.domainOverrides["tienda-ejemplo.eu"] = createDomainOverride(
      "tienda-ejemplo.eu",
      {
        essential: true,
        functional: true,
        analytics: "denied",
        marketing: "denied",
        legitimateInterestObjected: true
      },
      90,
      "2026-01"
    );

    const overrideRes = evaluateDeclaration(passport, standardShop);
    expect(overrideRes.receipt?.matchedPattern).toBe("domain_override");
    expect(overrideRes.decision?.analytics).toBe("denied");
  });

  it("supports GDPR Art. 7(3) receipt recording and 1-click revocation", () => {
    const passport = structuredClone(PASSPORT_PRESETS.balanced);
    const res = evaluateDeclaration(passport, standardShop);
    expect(res.receipt).toBeDefined();

    let ledger = recordReceipt([], res.receipt!);
    expect(getLatestActiveReceipt(ledger, "tienda-ejemplo.eu")?.receiptId).toBe(
      res.receipt!.receiptId
    );

    const revoked = revokeSiteReceipts(ledger, "www.tienda-ejemplo.eu");
    expect(revoked.revokedCount).toBe(1);
    ledger = revoked.ledger;
    expect(getLatestActiveReceipt(ledger, "tienda-ejemplo.eu")).toBeNull();
  });

  it("rejects malformed declarations cleanly", () => {
    const passport = structuredClone(PASSPORT_PRESETS.balanced);
    const res = evaluateDeclaration(passport, { bad: true } as unknown as SiteDeclaration);
    expect(res.status).toBe("invalid_declaration");
    expect(res.errors?.length).toBeGreaterThan(0);
  });
});
