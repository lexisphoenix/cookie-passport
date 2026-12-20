# EU Consent Passport — iOS, iPadOS & macOS (Safari Web Extension)

Contenedor nativo en **Swift 6 + SwiftUI** que empaqueta el mismo motor WebExtension MV3 (`apps/extension/dist-safari`) como **Safari Web Extension** oficial para iPhone, iPad y Mac, con sincronización automática vía **App Groups + iCloud (`NSUbiquitousKeyValueStore`)**.

## Arquitectura nativa

- `Sources/PassportCore/`: Librería Swift 6 verificada con `swift test`:
  - `PassportModels.swift`: modelos `Codable` 1-a-1 con `@eu-consent-passport/spec`.
  - `PassportSyncStorage.swift`: persistencia compartida entre app SwiftUI y extensión Safari (`group.eu.consentpassport.shared`) + sincronización iCloud entre iPhone, iPad y Mac.
  - `NativeMessageRouter.swift`: enrutador de mensajes `browser.runtime.sendNativeMessage` (`native_sync_pull`, `native_sync_push`, `native_revoke_domain`).
- `Sources/Extension/SafariWebExtensionHandler.swift`: puente oficial `NSExtensionRequestHandling` de Apple.
- `Sources/App/`: App compañera SwiftUI (Patrones 1–3, Recibos RGPD Art. 7.1 con revocación en 1 clic Art. 7.3, y guía paso a paso de activación en Safari iOS/macOS).
- `project.yml` + `scripts/generate-xcode.sh`: generación en 1 comando del proyecto `.xcodeproj`.

## Probar la librería Swift en local (sin necesidad de Xcode completo)

```bash
cd apps/ios-safari
swift test
```

## Generar y ejecutar en iPhone / Simulador iOS / Mac Safari (requiere Xcode)

1. Desde la raíz del monorepo, compila todos los paquetes (sincroniza `Resources/WebExtension`):
   ```bash
   pnpm build
   ```
2. Genera el proyecto Xcode (con `brew install xcodegen` o con `xcrun safari-web-extension-converter`):
   ```bash
   bash apps/ios-safari/scripts/generate-xcode.sh
   ```
3. Abre `apps/ios-safari/EUConsentPassport.xcodeproj` en Xcode, selecciona tu *Team* de Apple Developer y pulsa **Run** en tu iPhone o Simulador iOS.
4. En iOS: **Ajustes → Safari → Extensiones → EU Consent Passport → Activar y Permitir en todos los sitios web**.
