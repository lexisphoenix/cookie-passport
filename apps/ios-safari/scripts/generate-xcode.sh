#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$APP_DIR"

echo "1/2 Syncing Safari MV3 Web Extension bundle..."
node scripts/sync-web-resources.mjs

if command -v xcodegen >/dev/null 2>&1; then
  echo "2/2 Generating EUConsentPassport.xcodeproj via XcodeGen..."
  xcodegen generate --spec project.yml
  echo "Done! Open EUConsentPassport.xcodeproj in Xcode and select your Apple Developer Team."
elif xcrun --find safari-web-extension-converter >/dev/null 2>&1; then
  echo "2/2 Generating Xcode project via Apple safari-web-extension-converter..."
  xcrun safari-web-extension-converter Resources/WebExtension \
    --project-location ./XcodeGenerated \
    --app-name "EU Consent Passport" \
    --bundle-identifier eu.consentpassport.app \
    --swift \
    --no-open \
    --force
  echo "Done! Replace the generated SafariWebExtensionHandler.swift with Sources/Extension/SafariWebExtensionHandler.swift and add Sources/PassportCore + Sources/App."
else
  echo "Xcode is not installed on this Mac yet."
  echo "Install Xcode from the Mac App Store (and optionally 'brew install xcodegen'), then re-run:"
  echo "  bash apps/ios-safari/scripts/generate-xcode.sh"
  exit 1
fi
