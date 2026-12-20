import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface CookiebotApi {
  submitCustomConsent?: (preferences: boolean, statistics: boolean, marketing: boolean) => void;
  hide?: () => void;
  hasResponse?: boolean;
}

type CookiebotWindow = Window & {
  Cookiebot?: CookiebotApi;
};

export const cookiebotAdapter: CmpAdapter = {
  name: "Cookiebot",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as CookiebotWindow;
    return Boolean(w.Cookiebot && typeof w.Cookiebot.submitCustomConsent === "function");
  },

  inspect(win: Window): SiteDeclaration {
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-cookiebot-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: true, personalized: true }
      },
      thirdPartyVendorCount: 10,
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as CookiebotWindow;
    const cb = w.Cookiebot;
    if (!cb?.submitCustomConsent || response.status !== "resolved" || !response.decision) {
      return false;
    }

    const d = response.decision;
    const statistics = d.analytics === "granted" || d.analytics === "first_party_only";
    const marketing = d.marketing === "personalized";

    cb.submitCustomConsent(d.functional, statistics, marketing);
    cb.hide?.();
    return true;
  }
};
