# EU Consent Passport — Plugin de WordPress y WooCommerce

Plugin oficial ligero (GPL-2.0+) para instalar **EU Consent Passport v1.0** en cualquier WordPress o WooCommerce en menos de 2 minutos.

## Qué incluye
- Inyección temprana del SDK (`1.2 KB` gzip) en `<head>` antes de GA4 / píxeles.
- Página de ajustes en **Ajustes → EU Consent Passport** para declarar modelo de acceso (`free`, `contextual-or-pay`, `consent-or-pay`), propósitos y número real de terceros.
- Soporte nativo de **Google Consent Mode v2** (con estado inicial `denied` para la UE) y de la **WP Consent API** (compatible con WooCommerce y Google Site Kit).
- **Banner *fallback* ultraligero** para visitantes sin Pasaporte (o modo puente si prefieres mantener tu CMP actual).
- Endpoint REST opcional (`/wp-json/eu-consent-passport/v1/receipt`) o conexión con **Passport Cloud** para auditar recibos RGPD Art. 7.1.

## Instalación
1. Ejecuta `pnpm build` desde la raíz del monorepo.
2. Sube `packages/wp-plugin/dist/eu-consent-passport.zip` desde **WordPress → Plugins → Añadir nuevo → Subir plugin**.
3. Configura tus propósitos en **Ajustes → EU Consent Passport**.
