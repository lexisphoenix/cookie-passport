# Kit de Publicación — Chrome Web Store (`EU Consent Passport v0.1.0`)

Todos los textos listos para copiar y pegar en el **Chrome Web Store Developer Dashboard**.

---

## 1. Ficha de la tienda (Store Listing)

- **Nombre**: `EU Consent Passport`
- **Resumen corto (máx. 132 caracteres)**:
  `Configura tus cookies UE una vez (3 patrones) y entrégalas por vía estándar y programática sin banners ni clics falsos.`
  *(119 caracteres)*
- **Categoría**: `Privacidad y seguridad` (*Privacy & Security*) / `Productividad` (*Workflow & Planning*)
- **Idioma principal**: `Español` (compatible con toda la UE)

### Descripción detallada

```text
EU Consent Passport te permite configurar tus preferencias de cookies una sola vez (en menos de 60 segundos) y comunicar esa decisión de forma directa, honesta y estandarizada a las webs europeas — sin simular clics falsos ni romper las métricas ni el acceso de las páginas que visitas.

¿Cómo funciona? (3 Patrones pensados para la Unión Europea)

1. Patrón 1 — Webs estándar (acceso libre):
Elige tu equilibrio entre privacidad y apoyo a las webs: funcionalidad, analítica propia (1st-party), analítica completa, publicidad y oposición automatizada al interés legítimo (RGPD Art. 21.5).

2. Patrón 2 — Medios "Aceptar o Pagar" (intercambio de valor):
Define tu acuerdo honesto para prensa y medios europeos alineado con el Dictamen 08/2024 del CEPD: solo publicidad contextual, aceptar publicidad para leer gratis con vigencia acotada, rechazar y ver opciones de suscripción, o decidir una vez por dominio con una barra limpia sin dark patterns.

3. Patrón 3 — Confianza y límite de terceros:
Marca tus dominios de confianza en 1 clic y fija un límite máximo de socios de terceros declarados.

Tecnología bilateral sin clics falsos:
• Estándar abierto EU Consent Passport v1.0 (window.euConsentPassport): negociación Pull-with-Declaration anti-fingerprinting en <10 ms con mapeo automático a Google Consent Mode v2 e IAB Europe TCF v2.2.
• Puente programático CMP: habla directamente con las APIs JavaScript oficiales de los principales CMPs europeos (Didomi, OneTrust, Cookiebot, Usercentrics, Google Consent Mode) sin falsear clics en el DOM.
• Recibos auditables RGPD Art. 7.1 y revocación en 1 clic (Art. 7.3) desde el icono de la extensión.
• Señal Global Privacy Control (Sec-GPC: 1) cuando rechazas publicidad personalizada.
• Sincronización cifrada E2E (AES-256-GCM) sin servidores para llevar tu Pasaporte entre PC, Mac, iOS y Android.

100% local y privado: tus preferencias y recibos se guardan únicamente en tu navegador. Nunca vendemos, rastreamos ni enviamos tu historial de navegación a servidores externos.
```

---

## 2. Privacidad y Justificación de Permisos (Pestaña *Privacy Practices*)

### Propósito único (*Single Purpose Description*)
```text
Permitir al usuario configurar una sola vez sus preferencias de consentimiento de cookies conforme a los estándares de la Unión Europea (RGPD, ePrivacy, IAB TCF v2.2 y Google Consent Mode v2) y comunicar automáticamente dicha decisión por vía programática a los sitios web que visita, con registro local de recibos y revocación en un clic.
```

### Justificación de cada permiso
- **`storage`**:
  `Almacena únicamente en local (chrome.storage.local) la configuración de los 3 patrones del usuario, sus dominios de confianza y el historial local de recibos de consentimiento RGPD (Art. 7.1) para permitir su consulta y revocación.`
- **`tabs`**:
  `Identifica el dominio de la pestaña activa al abrir el popup para mostrar el recibo de consentimiento aplicado en ese sitio y enviar la notificación de revocación inmediata a esa pestaña si el usuario pulsa "Revocar".`
- **`declarativeNetRequest`**:
  `Añade la cabecera estándar de privacidad Sec-GPC: 1 (Global Privacy Control) cuando el usuario ha configurado su Pasaporte para rechazar publicidad personalizada, sin enviar identificadores ni datos personales.`
- **`host_permissions` (`<all_urls>`)**:
  `Necesario para exponer la API estándar window.euConsentPassport en document_start y conectar con las APIs oficiales de CMPs europeos (Didomi, OneTrust, Cookiebot, Usercentrics, Google Consent Mode) en cualquier sitio web que el usuario visite, sin recopilar ni transmitir datos de navegación.`
- **¿Utiliza código remoto? (*Remote code*)**: **No** (todo el código está empaquetado localmente dentro de la extensión).

### Declaración de uso de datos (*Data Usage Certification*)
- Marcar que **NO se recopilan ni transmiten datos de usuario** a servidores del desarrollador.
- Marcar las 3 casillas de certificación de cumplimiento de la política de Chrome Web Store.
- **URL de Política de Privacidad**: `https://cookiepassport.eu/privacy`
- **Sitio web oficial**: `https://cookiepassport.eu` · Estándar RFC: `https://cookiepassport.org/rfc`
