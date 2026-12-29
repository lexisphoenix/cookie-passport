# Passport Cloud (`@eu-consent-passport/passport-cloud`)

B2B Open-Core Cloudflare Worker providing:

1. **GDPR Art. 7.1 & Art. 7.3 Audit Vault**:
   - `POST /v1/receipts`: validates and archives `ConsentReceipt` payloads with a tamper-evident per-domain SHA-256 hash chain in Cloudflare D1 (`migrations/0001_init.sql`).
   - `POST /v1/receipts/:receiptId/revoke`: logs immutable GDPR Art. 7.3 revocation timestamps.
   - `GET /v1/receipts`, `GET /v1/metrics`, `GET /v1/export?format=csv|json`: analytics capture / uplift ROI dashboard and AEPD/CNIL/EDPB-ready auditable exports with `bundleSha256`.
2. **Pay-per-Call `x402` EU Cookie Friction Auditor (REST + Streamable HTTP MCP `/mcp`)**:
   - `GET /.well-known/x402`, `GET /llms.txt`, `POST /mcp`.
   - Free tools (`$0.00`): `list_supported_cmps` (11 EU CMPs), `audit_cookie_friction_preview`, `verify_consent_receipt`.
   - Paid tools (`x402` v2 USDC / `Bearer x402k_...` prepaid rail): `audit_domain_deep` (`$0.01`) and `audit_domains_batch` (`$0.008`/domain, up to 25 domains).
   - Defaults safely to `X402_MODE=mock` and refuses `mainnet` unless `X402_ALLOW_MAINNET="true"`.

## Local Development

```bash
pnpm --filter @eu-consent-passport/passport-cloud db:migrate:local
pnpm --filter @eu-consent-passport/passport-cloud dev
```

## Production Setup (manual sign-off required)

1. Create D1 database in EU jurisdiction: `wrangler d1 create passport-cloud-vault --location weur`
2. Replace `database_id` in `wrangler.jsonc` and apply migrations: `wrangler d1 migrations apply DB --remote`
3. Set secrets via Wrangler (never commit keys): `wrangler secret put VAULT_API_KEY`, `wrangler secret put X402_PREPAID_KEYS`
4. Run `pnpm --filter @eu-consent-passport/passport-cloud cf-typegen` if bindings change.
