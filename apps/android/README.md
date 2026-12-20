# EU Consent Passport — Android (Firefox & Microsoft Edge)

Empaquetado oficial de la extensión **Manifest V3** para navegadores Android con soporte completo de extensiones:

- `dist/eu-consent-passport-firefox-android.xpi` — Listo para **Firefox for Android (128+)** con metadatos `gecko_android` y página de eventos MV3 para AMO (*addons.mozilla.org*).
- `dist/eu-consent-passport-edge-android.zip` — Listo para **Microsoft Edge for Android** (Edge Add-ons Store).

## Sincronización con escritorio e iOS
Desde la pantalla de los **3 Patrones** de la extensión, usa **Sincronización cifrada E2E (AES-256-GCM)** para exportar tu Pasaporte desde PC/Mac e importarlo en Android sin servidores intermedios.

## Nota sobre Google Chrome en Android
Google Chrome en Android no soporta WebExtensions ni permite inyección segura de APIs (`window.euConsentPassport`) desde apps externas. Por ello el soporte nativo en Android se entrega sobre **Firefox** y **Microsoft Edge**.
