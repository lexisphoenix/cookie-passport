import { SPEC_VERSION, type SiteDeclaration } from "./types.js";

const VALID_ACCESS_MODELS = new Set(["free", "consent-or-pay", "contextual-or-pay"]);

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
