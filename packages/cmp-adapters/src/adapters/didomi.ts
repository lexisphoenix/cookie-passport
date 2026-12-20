import { SPEC_VERSION, type ConsentDecision, type ConsentResponse, type SiteDeclaration } from "@eu-consent-passport/spec";
import type { CmpAdapter } from "../types.js";

interface DidomiTransaction {
  enablePurposes?: (...ids: string[]) => DidomiTransaction;
  disablePurposes?: (...ids: string[]) => DidomiTransaction;
  enableVendors?: (...ids: string[]) => DidomiTransaction;
  disableVendors?: (...ids: string[]) => DidomiTransaction;
  commit?: () => void;
}

interface DidomiApi {
  getRequiredVendorIds?: () => string[];
  getRequiredPurposeIds?: () => string[];
  getUserStatus?: () => {
    purposes?: { consent?: { enabled?: string[]; disabled?: string[] } };
  };
  openTransaction?: () => DidomiTransaction;
  setUserAgreeToAll?: () => void;
  setUserDisagreeToAll?: () => void;
  setUserStatus?: (status: {
    purposes: {
      consent: { enabled: string[]; disabled: string[] };
      legitimate_interest: { enabled: string[]; disabled: string[] };
    };
    vendors?: {
      consent: { enabled: string[]; disabled: string[] };
      legitimate_interest: { enabled: string[]; disabled: string[] };
    };
  }) => void;
  notice?: {
    hide?: () => void;
    isVisible?: () => boolean;
  };
}

type DidomiWindow = Window & {
  Didomi?: DidomiApi;
  didomiConfig?: {
    notice?: { type?: string; content?: unknown };
    app?: { privacyPolicyURL?: string };
    integrations?: Record<string, unknown>;
  };
};

const PAY_OR_OKAY_REGEX =
  /rechazar y pagar|aceptar y continuar|acepta para leer gratis|para seguir navegando sin cookies|configura tu navegaci[oó]n|consent or pay|pay or okay|pay or accept|subscribe to reject|s['’]abonner|accepter et continuer|pur-abo|weiter mit werbung|rifiuta e abbonati/i;

const STANDARD_DIDOMI_PURPOSES = [
  "cookies",
  "select_basic_ads",
  "create_ads_profile",
  "select_personalized_ads",
  "create_content_profile",
  "select_personalized_content",
  "measure_ad_performance",
  "measure_content_performance",
  "market_research",
  "improve_products",
  "select_basic_content"
];

function detectDidomiPaywall(win: DidomiWindow): boolean {
  const noticeType = win.didomiConfig?.notice?.type?.toLowerCase() ?? "";
  if (noticeType.includes("paywall") || noticeType.includes("consent-or-pay")) {
    return true;
  }

  try {
    const cfgStr = JSON.stringify(win.didomiConfig?.notice?.content ?? "");
    if (PAY_OR_OKAY_REGEX.test(cfgStr)) return true;
  } catch {
    // ignore circular config
  }

  if (typeof win.document !== "undefined") {
    const host =
      win.document.querySelector("#didomi-host") ||
      win.document.querySelector("#didomi-popup") ||
      win.document.querySelector(".didomi-popup-container") ||
      win.document.querySelector(".didomi-notice-popup") ||
      win.document.querySelector("[class*='paywall'], [id*='paywall'], [role='dialog']");
    const text = host?.textContent ?? "";
    if (text && PAY_OR_OKAY_REGEX.test(text)) {
      return true;
    }
    const bodyText = win.document.body?.innerText?.slice(0, 2400) ?? "";
    if (bodyText && PAY_OR_OKAY_REGEX.test(bodyText)) {
      return true;
    }
  }

  return false;
}

function shouldGrantDidomiPurpose(purposeId: string, d: ConsentDecision): boolean {
  const id = purposeId.toLowerCase();
  const analyticsOn = d.analytics === "granted" || d.analytics === "first_party_only";
  const contextualAds = d.marketing === "contextual_only" || d.marketing === "personalized";
  const personalizedAds = d.marketing === "personalized";
  const anyNonEssential = d.functional || analyticsOn || contextualAds || personalizedAds;

  if (id === "cookies" || id === "cookies_1" || id.includes("device_storage")) {
    return anyNonEssential;
  }
  if (id === "select_basic_ads" || id === "cookies_2") {
    return contextualAds;
  }
  if (
    id === "create_ads_profile" ||
    id === "select_personalized_ads" ||
    id === "cookies_3" ||
    id === "cookies_4" ||
    id.includes("personalized_ads") ||
    id.includes("ads_profile")
  ) {
    return personalizedAds;
  }
  if (
    id === "create_content_profile" ||
    id === "select_personalized_content" ||
    id === "cookies_5" ||
    id === "cookies_6"
  ) {
    return d.functional && personalizedAds;
  }
  if (id === "measure_ad_performance" || id === "cookies_7") {
    return contextualAds && analyticsOn;
  }
  if (
    id === "measure_content_performance" ||
    id === "market_research" ||
    id === "improve_products" ||
    id === "cookies_8" ||
    id === "cookies_9" ||
    id === "cookies_10" ||
    id.includes("analytics") ||
    id.includes("measure")
  ) {
    return analyticsOn;
  }
  if (id === "select_basic_content" || id === "cookies_11") {
    return d.functional;
  }
  return false;
}

export const didomiAdapter: CmpAdapter = {
  name: "Didomi",
  tier: "primary",

  detect(win: Window): boolean {
    const w = win as DidomiWindow;
    return Boolean(
      w.Didomi &&
        (w.Didomi.openTransaction ||
          w.Didomi.setUserStatus ||
          w.Didomi.setUserAgreeToAll ||
          w.Didomi.setUserDisagreeToAll)
    );
  },

  inspect(win: Window): SiteDeclaration {
    const w = win as DidomiWindow;
    const vendors = w.Didomi?.getRequiredVendorIds?.() ?? [];
    const isPaywall = detectDidomiPaywall(w);

    return {
      spec: SPEC_VERSION,
      siteId: win.location.hostname,
      policyVersion: "cmp-didomi-live",
      policyUrl: w.didomiConfig?.app?.privacyPolicyURL ?? win.location.origin,
      accessModel: isPaywall ? "consent-or-pay" : "free",
      requestedPurposes: {
        functional: true,
        analytics: { firstParty: true, thirdParty: true },
        marketing: { contextual: !isPaywall, personalized: true },
        legitimateInterestClaimed: true
      },
      thirdPartyVendorCount: vendors.length,
      tcf: { enabled: true },
      source: "cmp_bridge"
    };
  },

  async apply(win: Window, response: ConsentResponse): Promise<boolean> {
    const w = win as DidomiWindow;
    const didomi = w.Didomi;
    if (!didomi || response.status !== "resolved" || !response.decision) {
      return false;
    }

    const d = response.decision;
    const isPaywall = response.receipt?.accessModel === "consent-or-pay";

    // Full consent (e.g. Pattern 2 "Accept for free access" or Trusted domain)
    if (d.analytics === "granted" && d.marketing === "personalized" && d.functional) {
      if (didomi.setUserAgreeToAll) {
        didomi.setUserAgreeToAll();
        didomi.notice?.hide?.();
        return true;
      }
    }

    // Strict paywall where user declined personalized ads: respect site's paywall choice honestly
    if (isPaywall && d.marketing === "denied") {
      // Do not hide paywall forcefully; record user's refusal honestly
      return true;
    }

    // Full rejection on standard free site
    if (d.analytics === "denied" && d.marketing === "denied" && !d.functional) {
      if (didomi.setUserDisagreeToAll) {
        didomi.setUserDisagreeToAll();
        didomi.notice?.hide?.();
        return true;
      }
    }

    // Granular programmatic configuration using the site's real Didomi purpose & vendor IDs
    const requiredPurposes = didomi.getRequiredPurposeIds?.();
    const purposeIds =
      requiredPurposes && requiredPurposes.length > 0
        ? requiredPurposes
        : STANDARD_DIDOMI_PURPOSES;

    const enabledPurposes: string[] = [];
    const disabledPurposes: string[] = [];
    for (const id of purposeIds) {
      if (shouldGrantDidomiPurpose(id, d)) {
        enabledPurposes.push(id);
      } else {
        disabledPurposes.push(id);
      }
    }

    const vendorIds = didomi.getRequiredVendorIds?.() ?? [];
    const allowAllVendors = d.marketing === "personalized";

    // Prefer Didomi's official transaction API when available
    if (didomi.openTransaction) {
      const tx = didomi.openTransaction();
      if (enabledPurposes.length > 0) tx.enablePurposes?.(...enabledPurposes);
      if (disabledPurposes.length > 0) tx.disablePurposes?.(...disabledPurposes);
      if (vendorIds.length > 0) {
        if (allowAllVendors) tx.enableVendors?.(...vendorIds);
        else tx.disableVendors?.(...vendorIds);
      }
      tx.commit?.();
      if (!isPaywall) didomi.notice?.hide?.();
      return true;
    }

    if (didomi.setUserStatus) {
      const enabledLi = d.legitimateInterestObjected ? [] : enabledPurposes;
      const disabledLi = d.legitimateInterestObjected ? purposeIds : disabledPurposes;

      didomi.setUserStatus({
        purposes: {
          consent: { enabled: enabledPurposes, disabled: disabledPurposes },
          legitimate_interest: { enabled: enabledLi, disabled: disabledLi }
        },
        ...(vendorIds.length > 0
          ? {
              vendors: {
                consent: {
                  enabled: allowAllVendors ? vendorIds : [],
                  disabled: allowAllVendors ? [] : vendorIds
                },
                legitimate_interest: {
                  enabled: d.legitimateInterestObjected ? [] : vendorIds,
                  disabled: d.legitimateInterestObjected ? vendorIds : []
                }
              }
            }
          : {})
      });
      if (!isPaywall) didomi.notice?.hide?.();
      return true;
    }

    return false;
  }
};
