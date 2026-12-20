import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface IubendaApi {
  acceptAll?: () => void;
  rejectAll?: () => void;
  setPreferences?: (purposes: Record<string, boolean>) => void;
}

interface IubendaWindow extends Window {
  _iub?: { cs?: { api?: IubendaApi } };
}

export const iubendaAdapter: CmpAdapter = {
  name: "iubenda",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as IubendaWindow;
    return Boolean(w._iub?.cs?.api);
  },

  inspect(win: Window): SiteDeclaration {
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-iubenda-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: true, personalized: true }
      },
      thirdPartyVendorCount: 12,
      tcf: { enabled: true },
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as IubendaWindow;
    const api = w._iub?.cs?.api;
    if (!api || response.status !== "resolved" || !response.decision) return false;
    const d = response.decision;

    if (api.setPreferences) {
      api.setPreferences({
        "1": true,
        "2": d.functional,
        "3": d.functional,
        "4": d.analytics !== "denied",
        "5": d.marketing === "personalized"
      });
      return true;
    }
    if (d.marketing === "personalized" && api.acceptAll) {
      api.acceptAll();
      return true;
    }
    if (api.rejectAll) {
      api.rejectAll();
      return true;
    }
    return false;
  }
};
