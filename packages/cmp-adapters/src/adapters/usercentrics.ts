import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface UsercentricsApi {
  acceptAllConsents?: () => Promise<void> | void;
  denyAllConsents?: () => Promise<void> | void;
  acceptService?: (serviceId: string) => Promise<void> | void;
  getServicesBaseInfo?: () => Array<{ id: string; categorySlug?: string }>;
  closeCMP?: () => void;
}

type UsercentricsWindow = Window & {
  UC_UI?: UsercentricsApi;
};

export const usercentricsAdapter: CmpAdapter = {
  name: "Usercentrics",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as UsercentricsWindow;
    return Boolean(w.UC_UI && (w.UC_UI.denyAllConsents || w.UC_UI.acceptAllConsents));
  },

  inspect(win: Window): SiteDeclaration {
    const w = win as UsercentricsWindow;
    const services = w.UC_UI?.getServicesBaseInfo?.() ?? [];
    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-usercentrics-live",
      policyUrl: win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: true, personalized: true }
      },
      thirdPartyVendorCount: services.length,
      tcf: { enabled: true },
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as UsercentricsWindow;
    const uc = w.UC_UI;
    if (!uc || response.status !== "resolved" || !response.decision) {
      return false;
    }

    const d = response.decision;
    const analyticsOn = d.analytics === "granted" || d.analytics === "first_party_only";
    const marketingOn = d.marketing === "personalized";

    if (d.functional && analyticsOn && marketingOn && uc.acceptAllConsents) {
      await uc.acceptAllConsents();
      return true;
    }

    if (uc.denyAllConsents) {
      await uc.denyAllConsents();
      if ((d.functional || analyticsOn) && uc.getServicesBaseInfo && uc.acceptService) {
        const services = uc.getServicesBaseInfo();
        for (const svc of services) {
          const cat = (svc.categorySlug ?? "").toLowerCase();
          if (d.functional && cat.includes("functional")) {
            await uc.acceptService(svc.id);
          }
          if (analyticsOn && (cat.includes("analytics") || cat.includes("statistic"))) {
            await uc.acceptService(svc.id);
          }
        }
      }
      uc.closeCMP?.();
      return true;
    }

    return false;
  }
};
