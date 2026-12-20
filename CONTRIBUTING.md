# Contributing to Cookie Passport

Thank you for helping build an open, honest cookie consent standard for Europe and the open web.

## High-Impact Areas

1. **Programmatic CMP Adapters (`packages/cmp-adapters`)**: Add official JavaScript API adapters (zero DOM-click simulation!) for additional European CMPs (e.g., Sourcepoint, Quantcast/InMobi Choice, Borlabs, Axeptio, Klaro, Osano).
2. **Translations (`apps/extension/src/i18n.ts` & `_locales/`)**: Add more European languages (Dutch, Polish, Swedish, Danish, Finnish, Czech, Greek, etc.).
3. **Open Standard Interoperability (`packages/spec` & `docs/RFC-001-eu-consent-passport.md`)**: Align with ADPC, IAB TCF v2.2, IAB GPP, and German PIMS (§ 26 TDDDG).
4. **CMS & Tag Integrations**: Shopify, PrestaShop, Drupal, and Cloudflare Zaraz connectors.

## Local Development

```bash
pnpm install
pnpm build
pnpm test
```

Please keep PRs focused, include unit tests in Vitest, and never introduce telemetry or third-party tracking into the extension or website.
