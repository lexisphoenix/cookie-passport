import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface AxeptioSdk {
  setChoices?: (choices: Record<string, boolean>) => void;
  acceptAll?: () => void;
  denyAll?: () => void;
  complete?: () => void;
}

interface AxeptioWindow extends Window {
  axeptioSDK?: AxeptioSdk;
  _axcb?: Array<(sdk: AxeptioSdk) => void>;
}

export const axeptioAdapter: CmpAdapter = {
  name: "Axeptio",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as AxeptioWindow;
    return Boolean(
      (w.axeptioSDK && (w.axeptioSDK.setChoices || w.axeptioSDK.acceptAll || w.axeptioSDK.denyAll)) ||
        Array.isArray(w._axcb)
    );
  },

  inspect(win: Window): SiteDeclaration {
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-axeptio-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: true, personalized: true }
      },
      thirdPartyVendorCount: 12,
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as AxeptioWindow;
    if (response.status !== "resolved" || !response.decision) return false;
    const d = response.decision;

    const applyToSdk = (sdk: AxeptioSdk): boolean => {
      if (d.analytics === "granted" && d.marketing === "personalized" && d.functional && sdk.acceptAll) {
        sdk.acceptAll();
        return true;
      }
      if (d.analytics === "denied" && d.marketing === "denied" && !d.functional && sdk.denyAll) {
        sdk.denyAll();
        return true;
      }
      if (sdk.setChoices) {
        sdk.setChoices({
          essential: true,
          functional: d.functional,
          analytics: d.analytics !== "denied",
          google_analytics: d.analytics !== "denied",
          marketing: d.marketing === "personalized",
          advertising: d.marketing === "personalized"
        });
        sdk.complete?.();
        return true;
      }
      if (sdk.denyAll) {
        sdk.denyAll();
        return true;
      }
      return false;
    };

    if (w.axeptioSDK) {
      return applyToSdk(w.axeptioSDK);
    }

    if (Array.isArray(w._axcb)) {
      w._axcb.push((sdk) => {
        applyToSdk(sdk);
      });
      return true;
    }

    return false;
  }
};
