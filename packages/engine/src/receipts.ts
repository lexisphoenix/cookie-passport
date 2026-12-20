import type {
  AccessModel,
  ConsentDecision,
  ConsentReceipt,
  MatchedPattern
} from "@eu-consent-passport/spec";
import { normalizeDomain } from "@eu-consent-passport/spec";

export function generateReceiptId(now: Date = new Date()): string {
  const ts = now.getTime().toString(36);
  const rand =
    typeof globalThis.crypto !== "undefined" && "getRandomValues" in globalThis.crypto
      ? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("")
      : Math.random().toString(16).slice(2, 14).padEnd(12, "0");
  return `eucp_${ts}_${rand}`;
}

export interface CreateReceiptParams {
  siteId: string;
  policyVersion: string;
  accessModel: AccessModel;
  matchedPattern: MatchedPattern;
  ttlDays: number;
  thirdPartyVendorCount: number;
  decision: ConsentDecision;
  source: "native_sdk" | "cmp_bridge";
  cmpName?: string;
  now?: Date;
}

export function createConsentReceipt(params: CreateReceiptParams): ConsentReceipt {
  const now = params.now ?? new Date();
  const expires = new Date(now.getTime() + params.ttlDays * 24 * 60 * 60 * 1000);

  return {
    receiptId: generateReceiptId(now),
    timestamp: now.toISOString(),
    siteId: normalizeDomain(params.siteId),
    policyVersion: params.policyVersion,
    accessModel: params.accessModel,
    matchedPattern: params.matchedPattern,
    expiresAt: expires.toISOString(),
    thirdPartyVendorCount: params.thirdPartyVendorCount,
    decision: params.decision,
    source: params.source,
    ...(params.cmpName ? { cmpName: params.cmpName } : {})
  };
}

export function isReceiptActive(receipt: ConsentReceipt, now: Date = new Date()): boolean {
  if (receipt.revokedAt) return false;
  return new Date(receipt.expiresAt).getTime() > now.getTime();
}

export function recordReceipt(
  ledger: ConsentReceipt[],
  receipt: ConsentReceipt,
  maxEntries = 500
): ConsentReceipt[] {
  const next = [receipt, ...ledger];
  return next.length > maxEntries ? next.slice(0, maxEntries) : next;
}

export function revokeSiteReceipts(
  ledger: ConsentReceipt[],
  siteId: string,
  now: Date = new Date()
): { ledger: ConsentReceipt[]; revokedCount: number; timestamp: string } {
  const normalized = normalizeDomain(siteId);
  const timestamp = now.toISOString();
  let revokedCount = 0;

  const updated = ledger.map((r) => {
    if (normalizeDomain(r.siteId) === normalized && !r.revokedAt) {
      revokedCount += 1;
      return { ...r, revokedAt: timestamp };
    }
    return r;
  });

  return { ledger: updated, revokedCount, timestamp };
}

export function getLatestActiveReceipt(
  ledger: ConsentReceipt[],
  siteId: string,
  now: Date = new Date()
): ConsentReceipt | null {
  const normalized = normalizeDomain(siteId);
  for (const r of ledger) {
    if (normalizeDomain(r.siteId) === normalized && isReceiptActive(r, now)) {
      return r;
    }
  }
  return null;
}
