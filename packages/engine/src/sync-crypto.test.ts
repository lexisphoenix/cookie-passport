import { describe, expect, it } from "vitest";
import { PASSPORT_PRESETS } from "@eu-consent-passport/spec";
import { decryptPassportBundle, encryptPassportBundle } from "./sync-crypto.js";

describe("E2E encrypted cross-device Passport sync", () => {
  it("encrypts and decrypts a UserPassport with AES-256-GCM + PBKDF2", async () => {
    const original = structuredClone(PASSPORT_PRESETS.balanced);
    original.trust.trustedDomains.push("mitienda.eu");

    const bundle = await encryptPassportBundle(original, "clave-segura-ue-2026");
    expect(bundle.cipher).toBe("AES-256-GCM");
    expect(bundle.ciphertext).not.toContain("mitienda.eu");

    const restored = await decryptPassportBundle(bundle, "clave-segura-ue-2026");
    expect(restored).toEqual(original);
  });

  it("rejects wrong passphrase cleanly", async () => {
    const bundle = await encryptPassportBundle(PASSPORT_PRESETS.strict_privacy, "correcta-123");
    await expect(decryptPassportBundle(bundle, "incorrecta-999")).rejects.toThrow();
  });
});
