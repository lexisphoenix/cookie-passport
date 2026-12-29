-- Passport Cloud Audit Vault (GDPR Art. 7.1 & Art. 7.3 tamper-evident ledger)
CREATE TABLE IF NOT EXISTS consent_receipts (
  receipt_id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  access_model TEXT NOT NULL,
  matched_pattern TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  third_party_vendor_count INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL,
  cmp_name TEXT,
  decision_functional INTEGER NOT NULL DEFAULT 0,
  decision_analytics TEXT NOT NULL,
  decision_marketing TEXT NOT NULL,
  decision_li_objected INTEGER NOT NULL DEFAULT 1,
  proof_sha256 TEXT NOT NULL,
  prev_proof_sha256 TEXT,
  raw_json TEXT NOT NULL,
  ingested_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_receipts_site_ts
  ON consent_receipts (site_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_receipts_ingested
  ON consent_receipts (ingested_at DESC);

CREATE INDEX IF NOT EXISTS idx_receipts_revoked
  ON consent_receipts (site_id, revoked_at);
