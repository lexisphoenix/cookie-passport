import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

type GoogleFcWindow = Window & {
  googlefc?: Record<string, unknown>;
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
  __tcfapi?: (
    cmd: string,
    version: number,
    cb: (data: unknown, success: boolean) => void
  ) => void;
};

export const googleConsentModeAdapter: CmpAdapter = {
  name: "Google Consent Mode / TCF",
  tier: "tag_fallback",

  detect(win: Window): boolean {
    const w = win as GoogleFcWindow;
    return Boolean(w.googlefc || typeof w.gtag === "function");
  },

  inspect(win: Window): SiteDeclaration {
    const w = win as GoogleFcWindow;
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-gcm-v2-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: true, personalized: true }
      },
      thirdPartyVendorCount: typeof w.__tcfapi === "function" ? 25 : 3,
      tcf: { enabled: typeof w.__tcfapi === "function" },
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as GoogleFcWindow;
    if (response.status !== "resolved" || !response.googleConsentModeV2) {
      return false;
    }
    if (typeof w.gtag === "function") {
      w.gtag("consent", "update", response.googleConsentModeV2);
      return true;
    }
    if (Array.isArray(w.dataLayer)) {
      w.dataLayer.push(["consent", "update", response.googleConsentModeV2]);
      return true;
    }
    return false;
  }
};
