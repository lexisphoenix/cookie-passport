import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface OneTrustApi {
  AllowAll?: () => void;
  RejectAll?: () => void;
  UpdateConsent?: (type: string, value: string) => void;
  Close?: () => void;
  GetDomainData?: () => {
    Groups?: Array<{ CustomGroupId?: string; Hosts?: unknown[] }>;
    NoticeUrl?: string;
  };
}

type OneTrustWindow = Window & {
  OneTrust?: OneTrustApi;
};

export const oneTrustAdapter: CmpAdapter = {
  name: "OneTrust",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as OneTrustWindow;
    return Boolean(w.OneTrust && (w.OneTrust.UpdateConsent || w.OneTrust.RejectAll));
  },

  inspect(win: Window): SiteDeclaration {
    const w = win as OneTrustWindow;
    const data = w.OneTrust?.GetDomainData?.();
    const vendorCount =
      data?.Groups?.reduce((acc, g) => acc + (g.Hosts?.length ?? 0), 0) ?? 0;

    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-onetrust-live",
      policyUrl: data?.NoticeUrl ?? win.location.origin,
      accessModel: "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: true, personalized: true },
        legitimateInterestClaimed: true
      },
      thirdPartyVendorCount: vendorCount,
      tcf: { enabled: true },
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as OneTrustWindow;
    const ot = w.OneTrust;
    if (!ot || response.status !== "resolved" || !response.decision) {
      return false;
    }

    const d = response.decision;
    const analyticsOn = d.analytics === "granted" || d.analytics === "first_party_only";
    const marketingOn = d.marketing === "personalized";

    if (!d.functional && !analyticsOn && !marketingOn && ot.RejectAll) {
      ot.RejectAll();
      return true;
    }

    if (d.functional && analyticsOn && marketingOn && ot.AllowAll) {
      ot.AllowAll();
      return true;
    }

    if (ot.UpdateConsent) {
      // Standard OneTrust category IDs: C0001 Essential, C0002 Performance/Analytics, C0003 Functional, C0004 Targeting
      const payload = [
        "C0001:1",
        `C0002:${analyticsOn ? 1 : 0}`,
        `C0003:${d.functional ? 1 : 0}`,
        `C0004:${marketingOn ? 1 : 0}`
      ].join(",");
      ot.UpdateConsent("Category", payload);
      ot.Close?.();
      return true;
    }

    return false;
  }
};
