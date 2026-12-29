import type { ConsentReceipt } from "@eu-consent-passport/spec";

const encoder = new TextEncoder();

export async function sha256Hex(input: string): Promise<string> {
  const bytes = encoder.encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Deterministic canonical payload for GDPR Art. 7.1 tamper-evident proof hashing.
 * Optionally chains to the site's previous receipt proof hash to form an append-only audit log.
 */
export function canonicalReceiptPayload(
  receipt: ConsentReceipt,
  prevProofSha256?: string | null
): string {
  const canonical = {
    receiptId: receipt.receiptId,
    timestamp: receipt.timestamp,
    siteId: receipt.siteId.toLowerCase().replace(/^www\./, ""),
    policyVersion: receipt.policyVersion,
    accessModel: receipt.accessModel,
    matchedPattern: receipt.matchedPattern,
    expiresAt: receipt.expiresAt,
    thirdPartyVendorCount: receipt.thirdPartyVendorCount,
    source: receipt.source,
    cmpName: receipt.cmpName ?? null,
    decision: {
      essential: true as const,
      functional: receipt.decision.functional,
      analytics: receipt.decision.analytics,
      marketing: receipt.decision.marketing,
      legitimateInterestObjected: receipt.decision.legitimateInterestObjected
    },
    prevProofSha256: prevProofSha256 ?? null
  };
  return JSON.stringify(canonical);
}

export async function computeReceiptProof(
  receipt: ConsentReceipt,
  prevProofSha256?: string | null
): Promise<string> {
  return sha256Hex(canonicalReceiptPayload(receipt, prevProofSha256));
}

/**
 * Constant-time string comparison via SHA-256 digests so secret length and contents
 * cannot be inferred from timing differences.
 */
export async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b))
  ]);
  const ba = new Uint8Array(ha);
  const bb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0 && a.length === b.length;
}
