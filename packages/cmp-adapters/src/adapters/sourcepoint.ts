import { SPEC_VERSION, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface SourcepointGdprApi {
  postCustomConsent?: (
    callback: (data?: unknown, success?: boolean) => void,
    vendors: string[],
    categories: string[],
    legIntCategories: string[]
  ) => void;
  postRejectAll?: (callback?: (data?: unknown, success?: boolean) => void) => void;
  postAcceptAll?: (callback?: (data?: unknown, success?: boolean) => void) => void;
  getCustomVendorConsents?: (callback: (data?: { grants?: Record<string, unknown> }) => void) => void;
}

interface SourcepointWindow extends Window {
  _sp_?: {
    config?: {
      accountId?: number;
      baseEndpoint?: string;
      gdpr?: {
        consentOrPay?: boolean;
        targetingParams?: Record<string, unknown>;
      };
    };
    gdpr?: SourcepointGdprApi;
  };
}

const PAYWALL_REGEX =
  /consent or pay|pay or okay|pur-abo|weiter mit werbung|rechazar y pagar|subscribe to reject|accepter et continuer/i;

function isSourcepointPaywall(win: SourcepointWindow): boolean {
  if (win._sp_?.config?.gdpr?.consentOrPay) return true;
  try {
    const targeting = JSON.stringify(win._sp_?.config?.gdpr?.targetingParams ?? "");
    if (/paywall|pur|consentorpay/i.test(targeting)) return true;
  } catch {
    // ignore circular config
  }
  if (typeof win.document !== "undefined") {
    const text = win.document.body?.innerText?.slice(0, 2000) ?? "";
    if (text && PAYWALL_REGEX.test(text)) return true;
  }
  return false;
}

export const sourcepointAdapter: CmpAdapter = {
  name: "Sourcepoint",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as SourcepointWindow;
    const gdpr = w._sp_?.gdpr;
    return Boolean(
      gdpr && (gdpr.postCustomConsent || gdpr.postRejectAll || gdpr.postAcceptAll)
    );
  },

  inspect(win: Window): SiteDeclaration {
    const w = win as SourcepointWindow;
    const isPaywall = isSourcepointPaywall(w);

    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-sourcepoint-live",
      policyUrl: win.location.origin,
      accessModel: isPaywall ? "consent-or-pay" : "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: !isPaywall, personalized: true },
        legitimateInterestClaimed: true
      },
      thirdPartyVendorCount: 0,
      tcf: { enabled: true },
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as SourcepointWindow;
    const gdpr = w._sp_?.gdpr;
    if (!gdpr || response.status !== "resolved" || !response.decision) return false;

    const d = response.decision;
    const isPaywall = response.receipt?.accessModel === "consent-or-pay";

    if (d.analytics === "granted" && d.marketing === "personalized" && d.functional) {
      if (gdpr.postAcceptAll) {
        gdpr.postAcceptAll(() => {});
        return true;
      }
    }

    // On consent-or-pay walls, respect user refusal honestly without forcing DOM dismissal
    if (isPaywall && d.marketing === "denied") {
      return true;
    }

    if (d.analytics === "denied" && d.marketing === "denied" && !d.functional) {
      if (gdpr.postRejectAll) {
        gdpr.postRejectAll(() => {});
        return true;
      }
    }

    if (gdpr.postCustomConsent) {
      const categories: string[] = [];
      if (d.functional) categories.push("functional");
      if (d.analytics !== "denied") categories.push("analytics");
      if (d.marketing === "contextual_only") categories.push("contextual_ads");
      if (d.marketing === "personalized") categories.push("personalized_ads");

      const legIntCategories = d.legitimateInterestObjected ? [] : categories;
      const vendors = d.marketing === "personalized" ? ["all"] : [];

      gdpr.postCustomConsent(() => {}, vendors, categories, legIntCategories);
      return true;
    }

    if (d.marketing !== "personalized" && gdpr.postRejectAll) {
      gdpr.postRejectAll(() => {});
      return true;
    }

    return false;
  }
};
