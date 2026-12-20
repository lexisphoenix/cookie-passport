# ROADMAP — EU Consent Passport (`eu-consent-passport/1.0`)

- **Última actualización**: `2026-12-19`
- **Modelo de negocio**: Open-Core B2B (**Estándar + Extensión + SDK + GTM + WordPress gratis** → **Passport Cloud** SaaS UE para bóveda auditable RGPD Art. 7.1, analítica de ROI y banner *fallback* ultraligero + subvenciones europeas **NLnet / NGI0 Core**).
- **Verificación base**: `pnpm build && pnpm typecheck && pnpm test` (`21/21` tests verdes, SDK `1.2 KB` gzip, plugin WP `8.1 KB`, Android `.xpi`/`.zip` `28 KB`).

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

- [ ] **Fase 4 — `Passport Cloud` Audit Vault (Cloudflare Worker + D1/KV) & Ampliación CMPs**:
  - Construir `apps/passport-cloud` (Cloudflare Worker ligero con endpoint `POST /v1/receipts`, verificación y exportación CSV/JSON auditable para AEPD/CNIL, panel de métricas de conversión/analítica recuperada y soporte de *rate limiting*).
  - Añadir adaptadores programáticos para más CMPs europeos prioritarios: **Sourcepoint**, **Quantcast/InMobi Choice**, **iubenda**, **Complianz**, **Borlabs** y **Axeptio**.
  - Añadir un endpoint MCP/API para el **Auditor de Fricción de Cookies** (posible sinergia `x402` para agencias SEO/CRO que auditan cientos de dominios).
- [ ] **Fase 5 — Kit de Lanzamiento y Publicación (Stores & Open Standard)**:
  - Preparar assets de publicación (`1280×800`, tiles, ficha ES/EN, política de privacidad pública y justificación de permisos MV3) para **Chrome Web Store**, **Firefox AMO (Desktop + Android)**, **Edge Add-ons**, **WordPress.org** y **GTM Community Gallery**.
  - Preparar borrador de solicitud para subvención europea **NLnet / NGI0 Core** (estándar abierto de consentimiento UE).
  - Prueba final en Xcode / Simulador iOS cuando `Xcode.app` esté instalado en el Mac (`bash apps/ios-safari/scripts/generate-xcode.sh`).
