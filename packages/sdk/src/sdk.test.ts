import { describe, expect, it, vi, afterEach } from "vitest";
import { PASSPORT_PRESETS, SPEC_VERSION } from "@eu-consent-passport/spec";
import { evaluateDeclaration } from "@eu-consent-passport/engine";
import { initConsentPassport } from "./index.js";

describe("@eu-consent-passport/sdk", () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("falls back cleanly to legacy banner when no Passport agent is installed", async () => {
    const fallback = vi.fn();
    (globalThis as { window?: unknown }).window = {
      location: { hostname: "mitienda.eu" },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    };

    const result = await initConsentPassport({
      policyVersion: "2026-01",
      policyUrl: "https://mitienda.eu/cookies",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: false }
      },
      thirdPartyVendorCount: 2,
      detectTimeoutMs: 5,
      onFallbackToBanner: fallback
    });

    expect(result.handledByPassport).toBe(false);
    expect(result.fallbackReason).toBe("no_agent");
    expect(fallback).toHaveBeenCalledWith("no_agent");
  });

  it("resolves bilaterally and pushes Google Consent Mode v2 when Passport agent is present", async () => {
    const resolved = vi.fn();
    const fallback = vi.fn();
    const gtag = vi.fn();

    (globalThis as { window?: unknown }).window = {
      location: { hostname: "mitienda.eu" },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      gtag,
      euConsentPassport: {
        spec: SPEC_VERSION,
        agent: "test-agent/1.0",
        negotiate: async (decl: Parameters<typeof evaluateDeclaration>[1]) =>
          evaluateDeclaration(PASSPORT_PRESETS.balanced, decl),
        getStatus: async () => null,
        revoke: async () => ({ revoked: true, timestamp: new Date().toISOString() })
      }
    };

    const result = await initConsentPassport({
      policyVersion: "2026-01",
      policyUrl: "https://mitienda.eu/cookies",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: false },
        marketing: { contextual: true, personalized: true }
      },
      thirdPartyVendorCount: 4,
      onConsentResolved: resolved,
      onFallbackToBanner: fallback
    });

    expect(result.handledByPassport).toBe(true);
    expect(fallback).not.toHaveBeenCalled();
    expect(resolved).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith(
      "consent",
      "update",
      expect.objectContaining({
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_personalization: "denied"
      })
    );
  });

  it("forwards resolved ConsentReceipt to Passport Cloud Vault without blocking", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    vi.stubGlobal("fetch", fetchMock);
    try {
      (globalThis as { window?: unknown }).window = {
        location: { hostname: "tienda.eu" },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        euConsentPassport: {
          spec: SPEC_VERSION,
          agent: "test-agent/1.0",
          negotiate: async (decl: Parameters<typeof evaluateDeclaration>[1]) =>
            evaluateDeclaration(PASSPORT_PRESETS.balanced, decl),
          getStatus: async () => null,
          revoke: async () => ({ revoked: true, timestamp: new Date().toISOString() })
        }
      };

      const result = await initConsentPassport({
        policyVersion: "2026-02",
        policyUrl: "https://tienda.eu/cookies",
        requestedPurposes: { functional: true, analytics: { firstParty: true, thirdParty: false } },
        thirdPartyVendorCount: 2,
        passportCloud: {
          endpoint: "https://vault.cookiepassport.eu/",
          apiKey: "pc_test_key"
        }
      });

      expect(result.handledByPassport).toBe(true);
      expect(fetchMock).toHaveBeenCalledWith(
        "https://vault.cookiepassport.eu/v1/receipts",
        expect.objectContaining({
          method: "POST",
          keepalive: true,
          headers: expect.objectContaining({ Authorization: "Bearer pc_test_key" })
        })
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
