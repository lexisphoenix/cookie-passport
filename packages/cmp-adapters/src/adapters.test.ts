import { describe, expect, it, vi } from "vitest";
import { PASSPORT_PRESETS } from "@eu-consent-passport/spec";
import { evaluateDeclaration } from "@eu-consent-passport/engine";
import { runCmpBridgeOnce } from "./index.js";

describe("@eu-consent-passport/cmp-adapters", () => {
  it("resolves Didomi with real IAB TCF purpose slugs and openTransaction()", async () => {
    const enablePurposes = vi.fn().mockReturnThis();
    const disablePurposes = vi.fn().mockReturnThis();
    const disableVendors = vi.fn().mockReturnThis();
    const commit = vi.fn();
    const hide = vi.fn();

    const mockWin = {
      location: { hostname: "medio-europeo.es", origin: "https://medio-europeo.es" },
      Didomi: {
        getRequiredVendorIds: () => ["v1", "v2", "v3"],
        getRequiredPurposeIds: () => [
          "cookies",
          "select_basic_ads",
          "create_ads_profile",
          "measure_content_performance",
          "improve_products"
        ],
        openTransaction: () => ({
          enablePurposes,
          disablePurposes,
          disableVendors,
          commit
        }),
        notice: { hide }
      }
    } as unknown as Window;

    const result = await runCmpBridgeOnce(mockWin, async (decl, cmpName) =>
      evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );

    expect(result?.cmpName).toBe("Didomi");
    expect(result?.tier).toBe("primary");
    expect(result?.applied).toBe(true);
    expect(enablePurposes).toHaveBeenCalledWith(
      "cookies",
      "measure_content_performance",
      "improve_products"
    );
    expect(disablePurposes).toHaveBeenCalledWith("select_basic_ads", "create_ads_profile");
    expect(commit).toHaveBeenCalledTimes(1);
    expect(hide).toHaveBeenCalledTimes(1);
  });

  it("detects Spanish Consent-or-Pay Didomi walls (like 20minutos.es) and applies Pattern 2", async () => {
    const setUserAgreeToAll = vi.fn();
    const hide = vi.fn();

    const mockWin = {
      location: { hostname: "www.20minutos.es", origin: "https://www.20minutos.es" },
      document: {
        querySelector: () => ({
          textContent: "Acepta para leer gratis y sin límites. Rechazar y pagar."
        })
      },
      Didomi: {
        getRequiredVendorIds: () => Array.from({ length: 890 }, (_, i) => `v${i}`),
        setUserAgreeToAll,
        notice: { hide }
      }
    } as unknown as Window;

    const result = await runCmpBridgeOnce(mockWin, async (decl, cmpName) => {
      expect(decl.accessModel).toBe("consent-or-pay");
      return evaluateDeclaration(PASSPORT_PRESETS.open_access, decl, { cmpName });
    });

    expect(result?.cmpName).toBe("Didomi");
    expect(result?.applied).toBe(true);
    expect(setUserAgreeToAll).toHaveBeenCalledTimes(1);
  });

  it("does NOT let gtag hijack primary CMP detection on early checks (elmundo.es / abc.es fix)", async () => {
    const gtag = vi.fn();
    const mockWin = {
      location: { hostname: "www.elmundo.es", origin: "https://www.elmundo.es" },
      gtag
    } as unknown as Window;

    // Early check (primary CMPs only) must return null so Didomi can load cleanly
    const early = await runCmpBridgeOnce(
      mockWin,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName }),
      { includeTagFallbacks: false }
    );
    expect(early).toBeNull();
    expect(gtag).not.toHaveBeenCalled();

    // Late check (with tag fallbacks) applies Google Consent Mode v2 cleanly
    const late = await runCmpBridgeOnce(
      mockWin,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName }),
      { includeTagFallbacks: true }
    );
    expect(late?.cmpName).toBe("Google Consent Mode / TCF");
    expect(late?.tier).toBe("tag_fallback");
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it("resolves Cookiebot, OneTrust, Complianz, and iubenda via official APIs", async () => {
    const submitCustomConsent = vi.fn();
    const cbRes = await runCmpBridgeOnce(
      {
        location: { hostname: "saas.eu", origin: "https://saas.eu" },
        Cookiebot: { submitCustomConsent, hide: vi.fn() }
      } as unknown as Window,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );
    expect(cbRes?.cmpName).toBe("Cookiebot");
    expect(submitCustomConsent).toHaveBeenCalledWith(true, true, false);

    const UpdateConsent = vi.fn();
    const otRes = await runCmpBridgeOnce(
      {
        location: { hostname: "retail.eu", origin: "https://retail.eu" },
        OneTrust: { UpdateConsent, Close: vi.fn() }
      } as unknown as Window,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );
    expect(otRes?.cmpName).toBe("OneTrust");
    expect(UpdateConsent).toHaveBeenCalledWith("Category", "C0001:1,C0002:1,C0003:1,C0004:0");

    const cmplz_set_consent = vi.fn();
    const cmplzRes = await runCmpBridgeOnce(
      {
        location: { hostname: "blog.eu", origin: "https://blog.eu" },
        cmplz_set_consent,
        cmplz_set_banner_status: vi.fn()
      } as unknown as Window,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );
    expect(cmplzRes?.cmpName).toBe("Complianz");
    expect(cmplz_set_consent).toHaveBeenCalledWith("statistics", "allow");
    expect(cmplz_set_consent).toHaveBeenCalledWith("marketing", "deny");
  });

  it("resolves Sourcepoint, Quantcast/InMobi Choice, Borlabs Cookie, and Axeptio via official APIs", async () => {
    const postCustomConsent = vi.fn();
    const spRes = await runCmpBridgeOnce(
      {
        location: { hostname: "verlag.de", origin: "https://verlag.de" },
        _sp_: { gdpr: { postCustomConsent } }
      } as unknown as Window,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );
    expect(spRes?.cmpName).toBe("Sourcepoint");
    expect(spRes?.applied).toBe(true);
    expect(postCustomConsent).toHaveBeenCalledTimes(1);

    const qcSetConsent = vi.fn();
    const qcRes = await runCmpBridgeOnce(
      {
        location: { hostname: "portal.eu", origin: "https://portal.eu" },
        __qcCmp: { setConsent: qcSetConsent }
      } as unknown as Window,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );
    expect(qcRes?.cmpName).toBe("Quantcast / InMobi Choice");
    expect(qcRes?.applied).toBe(true);
    expect(qcSetConsent).toHaveBeenCalledTimes(1);

    const borlabsSet = vi.fn();
    const borlabsRes = await runCmpBridgeOnce(
      {
        location: { hostname: "shop.de", origin: "https://shop.de" },
        BorlabsCookie: { setConsent: borlabsSet, hideDialog: vi.fn() }
      } as unknown as Window,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );
    expect(borlabsRes?.cmpName).toBe("Borlabs Cookie");
    expect(borlabsRes?.applied).toBe(true);
    expect(borlabsSet).toHaveBeenCalledWith("statistics", true);
    expect(borlabsSet).toHaveBeenCalledWith("marketing", false);

    const axeptioChoices = vi.fn();
    const axRes = await runCmpBridgeOnce(
      {
        location: { hostname: "boutique.fr", origin: "https://boutique.fr" },
        axeptioSDK: { setChoices: axeptioChoices, complete: vi.fn() }
      } as unknown as Window,
      async (decl, cmpName) => evaluateDeclaration(PASSPORT_PRESETS.balanced, decl, { cmpName })
    );
    expect(axRes?.cmpName).toBe("Axeptio");
    expect(axRes?.applied).toBe(true);
    expect(axeptioChoices).toHaveBeenCalledWith(
      expect.objectContaining({ essential: true, analytics: true, marketing: false })
    );
  });
});
