import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface ComplianzWindow extends Window {
  cmplz_set_banner_status?: (status: string) => void;
  cmplz_accept_all?: () => void;
  cmplz_deny_all?: () => void;
  cmplz_set_consent?: (category: string, value: "allow" | "deny") => void;
}

export const complianzAdapter: CmpAdapter = {
  name: "Complianz",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as ComplianzWindow;
    return Boolean(w.cmplz_set_consent || w.cmplz_accept_all || w.cmplz_deny_all);
  },

  inspect(win: Window): SiteDeclaration {
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-complianz-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: false },
        marketing: { contextual: false, personalized: true }
      },
      thirdPartyVendorCount: 6,
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as ComplianzWindow;
    if (response.status !== "resolved" || !response.decision) return false;
    const d = response.decision;

    if (w.cmplz_set_consent) {
      w.cmplz_set_consent("functional", "allow");
      w.cmplz_set_consent("preferences", d.functional ? "allow" : "deny");
      w.cmplz_set_consent("statistics", d.analytics !== "denied" ? "allow" : "deny");
      w.cmplz_set_consent("marketing", d.marketing === "personalized" ? "allow" : "deny");
      w.cmplz_set_banner_status?.("dismissed");
      return true;
    }

    if (d.marketing === "personalized" && w.cmplz_accept_all) {
      w.cmplz_accept_all();
      return true;
    }
    if (w.cmplz_deny_all) {
      w.cmplz_deny_all();
      return true;
    }
    return false;
  }
};
