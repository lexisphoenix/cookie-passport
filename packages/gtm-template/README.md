# EU Consent Passport — Google Tag Manager Template

Plantilla oficial de **Google Tag Manager (Web)** en formato `.tpl` lista para importar en 1 clic sin escribir código.

## Cómo instalarla en GTM

1. Abre tu contenedor web en [Google Tag Manager](https://tagmanager.google.com).
2. Ve a **Plantillas** → **Plantillas de etiquetas** → **Nueva** → menú `⋮` (arriba derecha) → **Importar** y selecciona `template.tpl`.
3. Crea una nueva etiqueta con **EU Consent Passport v1.0 (Consent Mode v2)**:
   - Configura tu versión de política, URL, modelo de acceso (`free`, `contextual-or-pay`, `consent-or-pay`), propósitos y número real de terceros.
   - Asigna el activador **Inicialización del consentimiento: Todas las páginas** (*Consent Initialization - All Pages*).
4. Conecta tu banner tradicional (Cookiebot, OneTrust, etc.) al evento personalizado de `dataLayer`:
   - `eu_consent_passport_fallback` → Solo carga el banner pesado para visitantes **sin** Pasaporte.
   - `eu_consent_passport_resolved` → El usuario ya resolvió el consentimiento vía Pasaporte en `<10 ms` y **Google Consent Mode v2** ya está actualizado.
