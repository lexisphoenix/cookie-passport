import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface QuantcastChoiceApi {
  (
    command: string,
    version: number,
    callback?: (result: unknown, success?: boolean) => void,
    parameter?: unknown
  ): void;
}

interface QuantcastWindow extends Window {
  __tcfapi?: QuantcastChoiceApi;
  __cmp?: (...args: unknown[]) => void;
  __qcCmp?: {
    setConsent?: (consent: {
      purposes: Record<number, boolean>;
      legitimateInterests: Record<number, boolean>;
    }) => void;
    acceptAll?: () => void;
    rejectAll?: () => void;
  };
  quantcastChoice?: {
    setConsent?: (consent: {
      purposes: Record<number, boolean>;
      legitimateInterests: Record<number, boolean>;
    }) => void;
    acceptAll?: () => void;
    rejectAll?: () => void;
  };
  _qevents?: unknown[];
}

export const quantcastChoiceAdapter: CmpAdapter = {
  name: "Quantcast / InMobi Choice",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as QuantcastWindow;
    return Boolean(
      w.__qcCmp ||
        w.quantcastChoice ||
        (typeof w.__tcfapi === "function" && (Array.isArray(w._qevents) || typeof w.__cmp === "function"))
    );
  },

  inspect(win: Window): SiteDeclaration {
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-quantcast-choice-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: true, personalized: true },
        legitimateInterestClaimed: true
      },
      thirdPartyVendorCount: 0,
      tcf: { enabled: true, cmpId: 10 },
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as QuantcastWindow;
    if (response.status !== "resolved" || !response.decision) return false;
    const d = response.decision;
    const api = w.__qcCmp ?? w.quantcastChoice;

    if (api) {
      if (d.analytics === "granted" && d.marketing === "personalized" && d.functional && api.acceptAll) {
        api.acceptAll();
        return true;
      }
      if (d.analytics === "denied" && d.marketing === "denied" && !d.functional && api.rejectAll) {
        api.rejectAll();
        return true;
      }
      if (api.setConsent && response.tcfV22) {
        api.setConsent({
          purposes: response.tcfV22.purposeConsents,
          legitimateInterests: response.tcfV22.purposeLegitimateInterests
        });
        return true;
      }
    }

    // Fallback to Choice's official __tcfapi non-standard consent command when available
    if (typeof w.__tcfapi === "function") {
      const command =
        d.analytics === "granted" && d.marketing === "personalized"
          ? "setConsentAll"
          : d.analytics === "denied" && d.marketing === "denied" && !d.functional
            ? "rejectAll"
            : "setCustomConsent";

      w.__tcfapi(
        command,
        2,
        () => {},
        response.tcfV22
          ? {
              purposeConsents: response.tcfV22.purposeConsents,
              purposeLegitimateInterests: response.tcfV22.purposeLegitimateInterests
            }
          : undefined
      );
      return true;
    }

    return false;
  }
};
