import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface BorlabsCookieApi {
  setConsent?: (groupId: string, consented: boolean) => void;
  acceptAll?: () => void;
  revokeAll?: () => void;
  Consents?: {
    setConsent?: (groupId: string, consented: boolean) => void;
    acceptAll?: () => void;
    revokeAll?: () => void;
  };
  hideDialog?: () => void;
}

interface BorlabsWindow extends Window {
  BorlabsCookie?: BorlabsCookieApi;
}

export const borlabsAdapter: CmpAdapter = {
  name: "Borlabs Cookie",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as BorlabsWindow;
    const bc = w.BorlabsCookie;
    return Boolean(
      bc &&
        (bc.setConsent ||
          bc.acceptAll ||
          bc.revokeAll ||
          bc.Consents?.setConsent ||
          bc.Consents?.acceptAll)
    );
  },

  inspect(win: Window): SiteDeclaration {
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-borlabs-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: false },
        marketing: { contextual: false, personalized: true }
      },
      thirdPartyVendorCount: 8,
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as BorlabsWindow;
    const bc = w.BorlabsCookie;
    if (!bc || response.status !== "resolved" || !response.decision) return false;
    const d = response.decision;

    const setConsent = bc.setConsent ?? bc.Consents?.setConsent;
    const acceptAll = bc.acceptAll ?? bc.Consents?.acceptAll;
    const revokeAll = bc.revokeAll ?? bc.Consents?.revokeAll;

    if (setConsent) {
      setConsent("essential", true);
      setConsent("external-media", d.functional);
      setConsent("statistics", d.analytics !== "denied");
      setConsent("marketing", d.marketing === "personalized");
      bc.hideDialog?.();
      return true;
    }

    if (d.analytics === "granted" && d.marketing === "personalized" && acceptAll) {
      acceptAll();
      bc.hideDialog?.();
      return true;
    }

    if (revokeAll) {
      revokeAll();
      bc.hideDialog?.();
      return true;
    }

    return false;
  }
};
