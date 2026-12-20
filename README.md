# Cookie Passport (`eu-consent-passport/1.0`)

**Browse Cookie-Free. Set your 3 European cookie rules once.**

Official website: **[cookiepassport.eu](https://cookiepassport.eu)** · Open Standard RFC: **[cookiepassport.org/rfc](https://cookiepassport.org/rfc)** · Privacy Policy: **[cookiepassport.eu/privacy](https://cookiepassport.eu/privacy)**

Cookie Passport is an open-source bilateral cookie consent standard, a **1.2 KB gzipped website SDK**, and a cross-platform browser extension (Desktop Chrome/Edge/Firefox, Safari iOS/iPadOS/macOS, and Android Firefox/Edge). Instead of fragile DOM button-clicking hacks that break websites and destroy clean analytics, Cookie Passport negotiates honest, auditable GDPR consent programmatically through official CMP JavaScript APIs and open standards.

---

## Why Cookie Passport?

- **For Users (100% Free & Local)**:
  - **3 Clear European Rules**: Standard EU websites (free access), Consent-or-Pay digital press (aligned with EDPB Opinion 08/2024), and Trust & Third-Party Vendor Cap.
  - **Cookie Buddy Plain-Language Guidance**: Friendly, human explanations of what each choice actually means (e.g., alerting you when a site tries to share data with 1,133 vendors).
  - **6 European Languages**: English, Spanish, French, German, Italian, and Portuguese.
  - **GDPR Art. 7(3) 1-Click Revocation** + **Sec-GPC: 1** + zero-server **AES-256-GCM** encrypted cross-device sync (and iCloud sync on Apple devices).
- **For Websites & Publishers**:
  - **1.2 KB gzipped SDK** (`packages/sdk`), **Google Tag Manager Template** (`packages/gtm-template`), and **8 KB WordPress/WooCommerce Plugin** (`packages/wp-plugin`).
  - Automatic **Google Consent Mode v2** and **IAB Europe TCF v2.2** mapping.
  - Structured **GDPR Art. 7(1) Consent Receipts** and faster Core Web Vitals (zero modal render for Passport visitors).

---

## Monorepo Architecture

| Package / App | Purpose |
| :--- | :--- |
| `docs/RFC-001-eu-consent-passport.md` | Open bilateral anti-fingerprinting protocol specification (*Pull-with-Declaration*). |
| `packages/spec` | Canonical TypeScript types, presets, validation, and deterministic mappers for Google Consent Mode v2 & IAB TCF v2.2. |
| `packages/engine` | Pure 3-pattern decision engine, GDPR receipt ledger/revocation, and AES-256-GCM E2E sync crypto. |
| `packages/sdk` | `@eu-consent-passport/sdk` (`1.2 KB` gzipped, zero dependencies) for websites. |
| `packages/cmp-adapters` | Official programmatic JS API bridge (zero DOM clicks) for **Didomi, OneTrust, Cookiebot, Usercentrics, Complianz, iubenda, and Google Consent Mode**. |
| `packages/gtm-template` | Ready-to-import **Google Tag Manager** Web Template (`template.tpl`). |
| `packages/wp-plugin` | Installable **WordPress & WooCommerce** plugin (`dist/eu-consent-passport.zip`, 8 KB). |
| `apps/extension` | Manifest V3 extension (`dist/` for Chrome/Edge/Firefox, `dist-safari/` for Safari 17+). |
| `apps/ios-safari` | Native Swift 6 (`PassportCore`) + SwiftUI iOS/iPadOS/macOS companion app + Safari Web Extension with iCloud sync. |
| `apps/android` | Distributable packages for **Firefox for Android (`.xpi`)** and **Microsoft Edge for Android (`.zip`)**. |
| `apps/web` | Zero-cookie public website & live **EU Cookie Friction Auditor** deployed on Cloudflare Workers (`cookiepassport.eu`). |
| `apps/demo-playground` | 3 live test scenarios (SDK e-commerce, Contextual-or-Pay newspaper, and legacy Didomi TCF site). |

---

## Quick Start

```bash
pnpm install
pnpm build
pnpm test
pnpm size:sdk
```

### Load the unpacked extension in Chrome / Edge / Brave
1. Run `pnpm build` (outputs `apps/extension/dist`).
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `apps/extension/dist`.
3. Optionally start the interactive test playground:
   ```bash
   pnpm dev:playground
   ```
   and open `http://127.0.0.1:4173`.

## License

- Core protocol, SDK, engine, CMP adapters, extension, and web app: **MIT License** ([LICENSE](./LICENSE)).
- WordPress plugin (`packages/wp-plugin`): **GPL-2.0-or-later** (per WordPress.org requirements).
