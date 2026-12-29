import { SPEC_VERSION, type ConsentReceipt, type SiteDeclaration } from "./types.js";

const VALID_ACCESS_MODELS = new Set(["free", "consent-or-pay", "contextual-or-pay"]);
const VALID_MATCHED_PATTERNS = new Set([
  "standard",
  "value_exchange",
  "vendor_cap_restricted",
  "trusted_domain",
  "domain_override"
]);
const VALID_ANALYTICS_STATES = new Set(["granted", "first_party_only", "denied"]);
const VALID_MARKETING_STATES = new Set(["personalized", "contextual_only", "denied"]);
const VALID_SOURCES = new Set(["native_sdk", "cmp_bridge"]);

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateSiteDeclaration(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!input || typeof input !== "object") {
    return { valid: false, errors: ["SiteDeclaration must be an object"] };
  }

  const decl = input as Partial<SiteDeclaration>;

  if (decl.spec !== SPEC_VERSION) {
    errors.push(`spec must be "${SPEC_VERSION}"`);
  }
  if (!decl.siteId || typeof decl.siteId !== "string" || decl.siteId.trim().length < 2) {
    errors.push("siteId must be a non-empty domain string");
  }
  if (!decl.policyVersion || typeof decl.policyVersion !== "string") {
    errors.push("policyVersion must be a non-empty string");
  }
  if (!decl.policyUrl || typeof decl.policyUrl !== "string") {
    errors.push("policyUrl must be a valid URL string");
  }
  if (!decl.accessModel || !VALID_ACCESS_MODELS.has(decl.accessModel)) {
    errors.push('accessModel must be "free", "consent-or-pay", or "contextual-or-pay"');
  }
  if (
    typeof decl.thirdPartyVendorCount !== "number" ||
    !Number.isFinite(decl.thirdPartyVendorCount) ||
    decl.thirdPartyVendorCount < 0
  ) {
    errors.push("thirdPartyVendorCount must be a non-negative number");
  }
  if (!decl.requestedPurposes || typeof decl.requestedPurposes !== "object") {
    errors.push("requestedPurposes must be an object");
  }

  return { valid: errors.length === 0, errors };
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === "string" && value.length >= 10 && !Number.isNaN(Date.parse(value));
}

export function validateConsentReceipt(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!input || typeof input !== "object") {
    return { valid: false, errors: ["ConsentReceipt must be an object"] };
  }

  const receipt = input as Partial<ConsentReceipt>;

  if (!receipt.receiptId || typeof receipt.receiptId !== "string" || receipt.receiptId.trim().length < 6) {
    errors.push("receiptId must be a non-empty string (min 6 chars)");
  }
  if (!isIsoDateString(receipt.timestamp)) {
    errors.push("timestamp must be a valid ISO-8601 date string");
  }
  if (!receipt.siteId || typeof receipt.siteId !== "string" || receipt.siteId.trim().length < 2) {
    errors.push("siteId must be a non-empty domain string");
  }
  if (!receipt.policyVersion || typeof receipt.policyVersion !== "string") {
    errors.push("policyVersion must be a non-empty string");
  }
  if (!receipt.accessModel || !VALID_ACCESS_MODELS.has(receipt.accessModel)) {
    errors.push('accessModel must be "free", "consent-or-pay", or "contextual-or-pay"');
  }
  if (!receipt.matchedPattern || !VALID_MATCHED_PATTERNS.has(receipt.matchedPattern)) {
    errors.push("matchedPattern must be a valid EU Consent Passport pattern");
  }
  if (!isIsoDateString(receipt.expiresAt)) {
    errors.push("expiresAt must be a valid ISO-8601 date string");
  }
  if (
    typeof receipt.thirdPartyVendorCount !== "number" ||
    !Number.isFinite(receipt.thirdPartyVendorCount) ||
    receipt.thirdPartyVendorCount < 0
  ) {
    errors.push("thirdPartyVendorCount must be a non-negative number");
  }
  if (!receipt.source || !VALID_SOURCES.has(receipt.source)) {
    errors.push('source must be "native_sdk" or "cmp_bridge"');
  }
  if (receipt.revokedAt !== undefined && !isIsoDateString(receipt.revokedAt)) {
    errors.push("revokedAt must be a valid ISO-8601 date string when present");
  }

  const d = receipt.decision;
  if (!d || typeof d !== "object") {
    errors.push("decision must be an object");
  } else {
    if (d.essential !== true) {
      errors.push("decision.essential must be true");
    }
    if (typeof d.functional !== "boolean") {
      errors.push("decision.functional must be a boolean");
    }
    if (!VALID_ANALYTICS_STATES.has(d.analytics)) {
      errors.push('decision.analytics must be "granted", "first_party_only", or "denied"');
    }
    if (!VALID_MARKETING_STATES.has(d.marketing)) {
      errors.push('decision.marketing must be "personalized", "contextual_only", or "denied"');
    }
    if (typeof d.legitimateInterestObjected !== "boolean") {
      errors.push("decision.legitimateInterestObjected must be a boolean");
    }
  }

  return { valid: errors.length === 0, errors };
}
