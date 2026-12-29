import { normalizeDomain, type ConsentReceipt } from "@eu-consent-passport/spec";
import { computeReceiptProof, sha256Hex } from "./crypto.js";

export interface StoredReceiptRecord {
  receipt: ConsentReceipt;
  proofSha256: string;
  prevProofSha256: string | null;
  ingestedAt: string;
}

export interface ReceiptFilter {
  siteId?: string;
  status?: "all" | "active" | "revoked" | "expired";
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface VaultMetrics {
  siteId: string | "all";
  generatedAt: string;
  totals: {
    receipts: number;
    active: number;
    revoked: number;
    expired: number;
  };
  analyticsRecovery: {
    analyticsGrantedCount: number;
    firstPartyOnlyCount: number;
    analyticsDeniedCount: number;
    analyticsCaptureRatePct: number;
    estimatedBaselineBannerPct: number;
    estimatedUpliftPct: number;
  };
  marketingBreakdown: {
    personalized: number;
    contextualOnly: number;
    denied: number;
  };
  byPattern: Record<string, number>;
  bySource: { native_sdk: number; cmp_bridge: number };
  byCmp: Record<string, number>;
  avgThirdPartyVendors: number;
}

export interface AuditExportBundle {
  standard: "eu-consent-passport/1.0";
  regulation: "GDPR Art. 7.1 & Art. 7.3 (AEPD / CNIL / EDPB auditable export)";
  exportedAt: string;
  filter: ReceiptFilter;
  count: number;
  chainVerified: boolean;
  bundleSha256: string;
  records: StoredReceiptRecord[];
}

export interface VaultStore {
  ingest(receipt: ConsentReceipt, now?: Date): Promise<{ record: StoredReceiptRecord; duplicate: boolean }>;
  revoke(receiptId: string, revokedAt?: string): Promise<StoredReceiptRecord | null>;
  list(filter?: ReceiptFilter): Promise<{ records: StoredReceiptRecord[]; total: number }>;
  getById(receiptId: string): Promise<StoredReceiptRecord | null>;
}

function normalizeReceipt(receipt: ConsentReceipt): ConsentReceipt {
  return {
    ...receipt,
    siteId: normalizeDomain(receipt.siteId)
  };
}

function matchesStatus(record: StoredReceiptRecord, status: ReceiptFilter["status"], nowMs: number): boolean {
  if (!status || status === "all") return true;
  const isRevoked = Boolean(record.receipt.revokedAt);
  const isExpired = Date.parse(record.receipt.expiresAt) <= nowMs;
  if (status === "revoked") return isRevoked;
  if (status === "expired") return !isRevoked && isExpired;
  return !isRevoked && !isExpired;
}

export class MemoryVaultStore implements VaultStore {
  private readonly records = new Map<string, StoredReceiptRecord>();
  private readonly latestProofBySite = new Map<string, string>();

  async ingest(
    rawReceipt: ConsentReceipt,
    now: Date = new Date()
  ): Promise<{ record: StoredReceiptRecord; duplicate: boolean }> {
    const receipt = normalizeReceipt(rawReceipt);
    const existing = this.records.get(receipt.receiptId);
    if (existing) {
      return { record: existing, duplicate: true };
    }

    const prevProofSha256 = this.latestProofBySite.get(receipt.siteId) ?? null;
    const proofSha256 = await computeReceiptProof(receipt, prevProofSha256);
    const record: StoredReceiptRecord = {
      receipt,
      proofSha256,
      prevProofSha256,
      ingestedAt: now.toISOString()
    };

    this.records.set(receipt.receiptId, record);
    this.latestProofBySite.set(receipt.siteId, proofSha256);
    return { record, duplicate: false };
  }

  async revoke(receiptId: string, revokedAt = new Date().toISOString()): Promise<StoredReceiptRecord | null> {
    const existing = this.records.get(receiptId);
    if (!existing) return null;
    if (existing.receipt.revokedAt) return existing;

    const updated: StoredReceiptRecord = {
      ...existing,
      receipt: { ...existing.receipt, revokedAt }
    };
    this.records.set(receiptId, updated);
    return updated;
  }

  async getById(receiptId: string): Promise<StoredReceiptRecord | null> {
    return this.records.get(receiptId) ?? null;
  }

  async list(filter: ReceiptFilter = {}): Promise<{ records: StoredReceiptRecord[]; total: number }> {
    const nowMs = Date.now();
    const targetSite = filter.siteId ? normalizeDomain(filter.siteId) : null;
    const fromMs = filter.from ? Date.parse(filter.from) : null;
    const toMs = filter.to ? Date.parse(filter.to) : null;

    const filtered = Array.from(this.records.values())
      .filter((r) => {
        if (targetSite && r.receipt.siteId !== targetSite) return false;
        if (!matchesStatus(r, filter.status, nowMs)) return false;
        const ts = Date.parse(r.receipt.timestamp);
        if (fromMs !== null && !Number.isNaN(fromMs) && ts < fromMs) return false;
        if (toMs !== null && !Number.isNaN(toMs) && ts > toMs) return false;
        return true;
      })
      .sort((a, b) => Date.parse(b.receipt.timestamp) - Date.parse(a.receipt.timestamp));

    const offset = Math.max(0, filter.offset ?? 0);
    const limit = Math.min(1000, Math.max(1, filter.limit ?? 100));
    return {
      records: filtered.slice(offset, offset + limit),
      total: filtered.length
    };
  }
}

interface D1ReceiptRow {
  receipt_id: string;
  revoked_at: string | null;
  proof_sha256: string;
  prev_proof_sha256: string | null;
  raw_json: string;
  ingested_at: string;
}

function rowToRecord(row: D1ReceiptRow): StoredReceiptRecord {
  const parsed = JSON.parse(row.raw_json) as ConsentReceipt;
  return {
    receipt: row.revoked_at ? { ...parsed, revokedAt: row.revoked_at } : parsed,
    proofSha256: row.proof_sha256,
    prevProofSha256: row.prev_proof_sha256,
    ingestedAt: row.ingested_at
  };
}

export class D1VaultStore implements VaultStore {
  constructor(private readonly db: D1Database) {}

  async ingest(
    rawReceipt: ConsentReceipt,
    now: Date = new Date()
  ): Promise<{ record: StoredReceiptRecord; duplicate: boolean }> {
    const receipt = normalizeReceipt(rawReceipt);
    const existing = await this.getById(receipt.receiptId);
    if (existing) {
      return { record: existing, duplicate: true };
    }

    const latest = await this.db
      .prepare("SELECT proof_sha256 FROM consent_receipts WHERE site_id = ? ORDER BY ingested_at DESC LIMIT 1")
      .bind(receipt.siteId)
      .first<{ proof_sha256: string }>();

    const prevProofSha256 = latest?.proof_sha256 ?? null;
    const proofSha256 = await computeReceiptProof(receipt, prevProofSha256);
    const ingestedAt = now.toISOString();

    await this.db
      .prepare(
        `INSERT INTO consent_receipts (
          receipt_id, site_id, policy_version, access_model, matched_pattern,
          timestamp, expires_at, revoked_at, third_party_vendor_count,
          source, cmp_name, decision_functional, decision_analytics,
          decision_marketing, decision_li_objected, proof_sha256,
          prev_proof_sha256, raw_json, ingested_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        receipt.receiptId,
        receipt.siteId,
        receipt.policyVersion,
        receipt.accessModel,
        receipt.matchedPattern,
        receipt.timestamp,
        receipt.expiresAt,
        receipt.revokedAt ?? null,
        receipt.thirdPartyVendorCount,
        receipt.source,
        receipt.cmpName ?? null,
        receipt.decision.functional ? 1 : 0,
        receipt.decision.analytics,
        receipt.decision.marketing,
        receipt.decision.legitimateInterestObjected ? 1 : 0,
        proofSha256,
        prevProofSha256,
        JSON.stringify(receipt),
        ingestedAt
      )
      .run();

    return {
      record: { receipt, proofSha256, prevProofSha256, ingestedAt },
      duplicate: false
    };
  }

  async revoke(receiptId: string, revokedAt = new Date().toISOString()): Promise<StoredReceiptRecord | null> {
    const existing = await this.getById(receiptId);
    if (!existing) return null;
    if (existing.receipt.revokedAt) return existing;

    const updatedReceipt: ConsentReceipt = { ...existing.receipt, revokedAt };
    await this.db
      .prepare("UPDATE consent_receipts SET revoked_at = ?, raw_json = ? WHERE receipt_id = ?")
      .bind(revokedAt, JSON.stringify(updatedReceipt), receiptId)
      .run();

    return { ...existing, receipt: updatedReceipt };
  }

  async getById(receiptId: string): Promise<StoredReceiptRecord | null> {
    const row = await this.db
      .prepare(
        "SELECT receipt_id, revoked_at, proof_sha256, prev_proof_sha256, raw_json, ingested_at FROM consent_receipts WHERE receipt_id = ?"
      )
      .bind(receiptId)
      .first<D1ReceiptRow>();
    return row ? rowToRecord(row) : null;
  }

  async list(filter: ReceiptFilter = {}): Promise<{ records: StoredReceiptRecord[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const nowIso = new Date().toISOString();

    if (filter.siteId) {
      conditions.push("site_id = ?");
      params.push(normalizeDomain(filter.siteId));
    }
    if (filter.from) {
      conditions.push("timestamp >= ?");
      params.push(filter.from);
    }
    if (filter.to) {
      conditions.push("timestamp <= ?");
      params.push(filter.to);
    }
    if (filter.status === "revoked") {
      conditions.push("revoked_at IS NOT NULL");
    } else if (filter.status === "expired") {
      conditions.push("revoked_at IS NULL AND expires_at <= ?");
      params.push(nowIso);
    } else if (filter.status === "active") {
      conditions.push("revoked_at IS NULL AND expires_at > ?");
      params.push(nowIso);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const countRow = await this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM consent_receipts ${where}`)
      .bind(...params)
      .first<{ cnt: number }>();

    const limit = Math.min(1000, Math.max(1, filter.limit ?? 100));
    const offset = Math.max(0, filter.offset ?? 0);

    const rows = await this.db
      .prepare(
        `SELECT receipt_id, revoked_at, proof_sha256, prev_proof_sha256, raw_json, ingested_at
         FROM consent_receipts ${where}
         ORDER BY timestamp DESC
         LIMIT ? OFFSET ?`
      )
      .bind(...params, limit, offset)
      .all<D1ReceiptRow>();

    return {
      records: (rows.results ?? []).map(rowToRecord),
      total: Number(countRow?.cnt ?? 0)
    };
  }
}

export function computeVaultMetrics(records: StoredReceiptRecord[], siteId?: string): VaultMetrics {
  const nowMs = Date.now();
  let active = 0;
  let revoked = 0;
  let expired = 0;
  let analyticsGrantedCount = 0;
  let firstPartyOnlyCount = 0;
  let analyticsDeniedCount = 0;
  let personalized = 0;
  let contextualOnly = 0;
  let marketingDenied = 0;
  let vendorSum = 0;
  const byPattern: Record<string, number> = {};
  const bySource = { native_sdk: 0, cmp_bridge: 0 };
  const byCmp: Record<string, number> = {};

  for (const { receipt } of records) {
    const isRevoked = Boolean(receipt.revokedAt);
    const isExpired = Date.parse(receipt.expiresAt) <= nowMs;
    if (isRevoked) revoked += 1;
    else if (isExpired) expired += 1;
    else active += 1;

    if (receipt.decision.analytics === "granted") analyticsGrantedCount += 1;
    else if (receipt.decision.analytics === "first_party_only") firstPartyOnlyCount += 1;
    else analyticsDeniedCount += 1;

    if (receipt.decision.marketing === "personalized") personalized += 1;
    else if (receipt.decision.marketing === "contextual_only") contextualOnly += 1;
    else marketingDenied += 1;

    vendorSum += receipt.thirdPartyVendorCount;
    byPattern[receipt.matchedPattern] = (byPattern[receipt.matchedPattern] ?? 0) + 1;
    bySource[receipt.source] += 1;
    const cmpKey = receipt.cmpName || (receipt.source === "native_sdk" ? "EU Consent Passport SDK" : "Unknown CMP");
    byCmp[cmpKey] = (byCmp[cmpKey] ?? 0) + 1;
  }

  const total = records.length;
  const captured = analyticsGrantedCount + firstPartyOnlyCount;
  const analyticsCaptureRatePct = total > 0 ? Math.round((captured / total) * 1000) / 10 : 0;
  // EU average analytics consent on legacy modal banners (~48% post-EDPB equal-prominence rules)
  const estimatedBaselineBannerPct = 48;
  const estimatedUpliftPct =
    total > 0 ? Math.round((analyticsCaptureRatePct - estimatedBaselineBannerPct) * 10) / 10 : 0;

  return {
    siteId: siteId ? normalizeDomain(siteId) : "all",
    generatedAt: new Date().toISOString(),
    totals: { receipts: total, active, revoked, expired },
    analyticsRecovery: {
      analyticsGrantedCount,
      firstPartyOnlyCount,
      analyticsDeniedCount,
      analyticsCaptureRatePct,
      estimatedBaselineBannerPct,
      estimatedUpliftPct
    },
    marketingBreakdown: {
      personalized,
      contextualOnly,
      denied: marketingDenied
    },
    byPattern,
    bySource,
    byCmp,
    avgThirdPartyVendors: total > 0 ? Math.round((vendorSum / total) * 10) / 10 : 0
  };
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function serializeReceiptsToCsv(records: StoredReceiptRecord[]): string {
  const headers = [
    "receipt_id",
    "timestamp",
    "site_id",
    "policy_version",
    "access_model",
    "matched_pattern",
    "decision_functional",
    "decision_analytics",
    "decision_marketing",
    "decision_li_objected",
    "third_party_vendor_count",
    "source",
    "cmp_name",
    "expires_at",
    "revoked_at",
    "proof_sha256",
    "prev_proof_sha256",
    "ingested_at"
  ];

  const lines = [headers.join(",")];
  for (const r of records) {
    const rec = r.receipt;
    lines.push(
      [
        rec.receiptId,
        rec.timestamp,
        rec.siteId,
        rec.policyVersion,
        rec.accessModel,
        rec.matchedPattern,
        rec.decision.functional,
        rec.decision.analytics,
        rec.decision.marketing,
        rec.decision.legitimateInterestObjected,
        rec.thirdPartyVendorCount,
        rec.source,
        rec.cmpName ?? "",
        rec.expiresAt,
        rec.revokedAt ?? "",
        r.proofSha256,
        r.prevProofSha256 ?? "",
        r.ingestedAt
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return lines.join("\r\n") + "\r\n";
}

export async function buildAuditExportBundle(
  records: StoredReceiptRecord[],
  filter: ReceiptFilter
): Promise<AuditExportBundle> {
  let chainVerified = true;
  for (const rec of records) {
    const recomputed = await computeReceiptProof(rec.receipt, rec.prevProofSha256);
    if (recomputed !== rec.proofSha256) {
      chainVerified = false;
      break;
    }
  }

  const exportedAt = new Date().toISOString();
  const digestInput = JSON.stringify({ exportedAt, count: records.length, records });
  const bundleSha256 = await sha256Hex(digestInput);

  return {
    standard: "eu-consent-passport/1.0",
    regulation: "GDPR Art. 7.1 & Art. 7.3 (AEPD / CNIL / EDPB auditable export)",
    exportedAt,
    filter,
    count: records.length,
    chainVerified,
    bundleSha256,
    records
  };
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs = 60_000
  ) {}

  check(key: string, nowMs = Date.now()): { allowed: boolean; remaining: number; resetMs: number } {
    const cutoff = nowMs - this.windowMs;
    const prev = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (prev.length >= this.maxRequests) {
      this.hits.set(key, prev);
      return {
        allowed: false,
        remaining: 0,
        resetMs: Math.max(1000, prev[0] + this.windowMs - nowMs)
      };
    }
    prev.push(nowMs);
    this.hits.set(key, prev);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - prev.length),
      resetMs: this.windowMs
    };
  }
}
