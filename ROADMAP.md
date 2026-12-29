# ROADMAP — EU Consent Passport (`eu-consent-passport/1.0`)

- **Última actualización**: `2026-12-29`
- **Modelo de negocio**: Open-Core B2B (**Estándar + Extensión + SDK + GTM + WordPress gratis** → **Passport Cloud** SaaS UE para bóveda auditable RGPD Art. 7.1, analítica de ROI y banner *fallback* ultraligero + **Auditor de Fricción de Cookies `x402` MCP/API** para agencias CRO/SEO + subvenciones europeas **NLnet / NGI0 Core**).
- **Verificación base**: `pnpm build && pnpm typecheck && pnpm test` (`29/29` tests verdes, SDK `1.35 KB` gzip, plugin WP `8.1 KB`, Android `.xpi`/`.zip` `28 KB`, Worker Passport Cloud `18.25 KB` gzip, `7/7` QA E2E sobre `wrangler dev`).

---

## Fases completadas

- [x] **Fase 1 (`2026-12-19`) — Estándar Abierto, Motor 3 Patrones, SDK, Puente CMP y Extensión MV3**:
  - `docs/RFC-001-eu-consent-passport.md` + `packages/spec` (tipos canónicos, validación y mapeo determinista a **Google Consent Mode v2** e **IAB Europe TCF v2.2**).
  - `packages/engine`: motor bilateral de 3 patrones (Estándar libre, Intercambio de Valor honesto *Consent/Contextual-or-Pay*, Confianza/Límite de terceros) + recibos RGPD Art. 7.1 + revocación Art. 7.3 + cifrado E2E `AES-256-GCM`.
  - `packages/sdk`: `@eu-consent-passport/sdk` (`1.2 KB` gzip, cero dependencias) con *fallback* limpio.
  - `packages/cmp-adapters`: puente programático por API JS oficial (sin clics falsos) para Didomi, OneTrust, Cookiebot, Usercentrics y Google Consent Mode/TCF.
  - `apps/extension`: WebExtension MV3 (`dist/` y `dist-safari/`), onboarding 3 tarjetas, popup de recibos, mini-barra Shadow DOM cerrado y cabecera `Sec-GPC`.
  - `apps/demo-playground`: 3 sitios europeos de prueba (`tienda.html`, `diario.html`, `cmp-legacy.html`).
- [x] **Distribución Webs (`2026-12-19`) — Google Tag Manager Template + Plugin WordPress/WooCommerce**:
  - `packages/gtm-template/template.tpl`: plantilla Web oficial GTM (11 parámetros, 4 permisos validados).
  - `packages/wp-plugin`: plugin WordPress/WooCommerce (`dist/eu-consent-passport.zip`, `8.1 KB`) con Google Consent Mode v2, WP Consent API y banner *fallback* ligero.
- [x] **Fase 2 (`2026-12-19`) — Safari Web Extension para iOS, iPadOS y macOS**:
  - `apps/ios-safari`: núcleo Swift 6 `PassportCore` (App Group + iCloud `NSUbiquitousKeyValueStore` + `NativeMessageRouter`), `SafariWebExtensionHandler.swift`, app compañera SwiftUI (3 patrones, recibos RGPD, guía Safari), Entitlements y generador `project.yml` + `scripts/generate-xcode.sh`.
- [x] **Fase 3 (`2026-12-19`) — Android (Firefox/Edge) + Auditor de Fricción de Cookies UE**:
  - `apps/android`: empaquetado distribuible `eu-consent-passport-firefox-android.xpi` (AMO `gecko_android`) y `eu-consent-passport-edge-android.zip`.
  - `apps/auditor-web`: herramienta gratuita de captación B2B con análisis real de CMPs/stack, protección SSRF, nota `A`–`D` y snippet recomendado.

---

## Próximos hitos autónomos (mantenimiento en Daily Venture Studio)

- [x] **Fase 4 (`2026-12-29`) — `Passport Cloud` Audit Vault (Cloudflare Worker + D1) + `x402` Auditor MCP & Ampliación CMPs**:
  - Construido `apps/passport-cloud` (Cloudflare Worker Pure TS `18.25 KB` gzip, `wrangler.jsonc` con `compatibility_date: 2026-12-29`, `observability.enabled` + `traces`, `ASSETS` y migración D1 `migrations/0001_init.sql`):
    - **Bóveda Auditable RGPD Art. 7.1 & Art. 7.3**: `POST /v1/receipts` (validación `validateConsentReceipt` + cadena SHA-256 *tamper-evident* por dominio + auth `VAULT_API_KEY` tiempo constante + *rate limiting*), `POST /v1/receipts/:id/revoke`, `GET /v1/receipts`, `GET /v1/metrics` (tasa de captura y *uplift* frente a banner clásico) y `GET /v1/export?format=csv|json` (exportación AEPD/CNIL con `bundleSha256`).
    - **Auditor de Fricción de Cookies `x402` v2 (REST + Streamable HTTP MCP `/mcp`)**: 5 herramientas MCP (`list_supported_cmps`, `audit_cookie_friction_preview`, `verify_consent_receipt` gratis; `audit_domain_deep` `$0.01` y `audit_domains_batch` `$0.008`/dominio vía `x402` con `X402_MODE=mock` y guardián `X402_ALLOW_MAINNET=false`, plus rail prepago `Bearer x402k_...`), `/.well-known/x402`, `/llms.txt`, protección SSRF + lectura HTML acotada por *stream* y dashboard interactivo sin CDNs (`apps/passport-cloud/public/`).
  - Ampliado `packages/cmp-adapters` con **4 nuevos adaptadores programáticos sin clics DOM**: **Sourcepoint**, **Quantcast / InMobi Choice**, **Borlabs Cookie** y **Axeptio** (11 CMPs europeos cubiertos).
  - Añadido `validateConsentReceipt` en `packages/spec` y envío opcional no bloqueante `passportCloud` (`keepalive`) en `packages/sdk` (`1.35 KB` gzip).
  - Verificado con `pnpm build`, `pnpm typecheck`, `pnpm test` (`29/29`), `wrangler d1 migrations apply DB --local`, `wrangler deploy --dry-run` y `scripts/qa-wrangler-e2e.mjs` (`7/7` checks en `workerd`).
- [ ] **Fase 5 — Kit de Lanzamiento y Publicación (Stores & Open Standard)**:
  - Preparar assets de publicación (`1280×800`, tiles, ficha ES/EN, política de privacidad pública y justificación de permisos MV3) para **Chrome Web Store**, **Firefox AMO (Desktop + Android)**, **Edge Add-ons**, **WordPress.org** y **GTM Community Gallery**.
  - Preparar borrador de solicitud para subvención europea **NLnet / NGI0 Core** (estándar abierto de consentimiento UE).
  - Prueba final en Xcode / Simulador iOS cuando `Xcode.app` esté instalado en el Mac (`bash apps/ios-safari/scripts/generate-xcode.sh`).
