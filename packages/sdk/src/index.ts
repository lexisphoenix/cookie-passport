import {
  SPEC_VERSION,
  type AccessModel,
  type ConsentResponse,
  type GoogleConsentModeV2,
  type SiteDeclaration
} from "@eu-consent-passport/spec";

export interface InitPassportOptions {
  siteId?: string;
  policyVersion: string;
  policyUrl: string;
  accessModel?: AccessModel;
  requestedPurposes: SiteDeclaration["requestedPurposes"];
  thirdPartyVendorCount: number;
  tcf?: SiteDeclaration["tcf"];
  /** Milliseconds to wait for window.euConsentPassport ready event before falling back (default: 60ms) */
  detectTimeoutMs?: number;
  /** Automatically dispatch Google Consent Mode v2 update via gtag/dataLayer (default: true) */
  autoGoogleConsentMode?: boolean;
  /** Optional Passport Cloud Audit Vault endpoint for GDPR Art. 7.1 archival (non-blocking) */
  passportCloud?: {
    endpoint: string;
    apiKey?: string;
  };
  onConsentResolved?: (response: ConsentResponse) => void;
  onFallbackToBanner?: (reason: "no_agent" | "not_configured" | "invalid_declaration") => void;
  onConsentRevoked?: (detail: { siteId: string; timestamp: string }) => void;
}

export interface SdkResult {
  handledByPassport: boolean;
  latencyMs: number;
  response?: ConsentResponse;
  fallbackReason?: "no_agent" | "not_configured" | "invalid_declaration";
}

type WindowWithGtag = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

export function isPassportAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.euConsentPassport?.negotiate === "function" &&
    window.euConsentPassport.spec === SPEC_VERSION
  );
}

export function applyGoogleConsentModeV2(gcm: GoogleConsentModeV2): void {
  if (typeof window === "undefined") return;
  const win = window as WindowWithGtag;
  if (typeof win.gtag === "function") {
    win.gtag("consent", "update", gcm);
    return;
  }
  win.dataLayer = win.dataLayer || [];
  win.dataLayer.push(["consent", "update", gcm]);
}

function waitForPassportAgent(timeoutMs: number): Promise<boolean> {
  if (isPassportAvailable()) return Promise.resolve(true);
  if (typeof window === "undefined" || timeoutMs <= 0) return Promise.resolve(false);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (available: boolean) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("eu-consent-passport:ready", onReady);
      clearTimeout(timer);
      resolve(available);
    };
    const onReady = () => finish(isPassportAvailable());
    window.addEventListener("eu-consent-passport:ready", onReady, { once: true });
    const timer = setTimeout(() => finish(isPassportAvailable()), timeoutMs);
  });
}

/**
 * Primary entrypoint for websites adopting the EU Consent Passport v1.0 standard.
 * Resolves user consent bilaterally without rendering a modal banner when a Passport agent is present,
 * and falls back cleanly to the website's legacy banner otherwise.
 */
export async function initConsentPassport(options: InitPassportOptions): Promise<SdkResult> {
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();
  const elapsed = () =>
    Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now()) - start) * 100) /
    100;

  const siteId =
    options.siteId || (typeof window !== "undefined" ? window.location.hostname : "unknown");

  if (typeof window !== "undefined" && options.onConsentRevoked) {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ siteId: string; timestamp: string }>).detail;
      if (!detail || detail.siteId === siteId || siteId.endsWith(detail.siteId)) {
        options.onConsentRevoked?.(detail ?? { siteId, timestamp: new Date().toISOString() });
      }
    };
    window.addEventListener("eu-consent-passport:revoked", handler);
  }

  const available = await waitForPassportAgent(options.detectTimeoutMs ?? 60);
  if (!available || !window.euConsentPassport) {
    options.onFallbackToBanner?.("no_agent");
    return {
      handledByPassport: false,
      latencyMs: elapsed(),
      fallbackReason: "no_agent"
    };
  }

  const declaration: SiteDeclaration = {
    spec: SPEC_VERSION,
    siteId,
    policyVersion: options.policyVersion,
    policyUrl: options.policyUrl,
    accessModel: options.accessModel ?? "free",
    requestedPurposes: options.requestedPurposes,
    thirdPartyVendorCount: options.thirdPartyVendorCount,
    ...(options.tcf ? { tcf: options.tcf } : {}),
    source: "native_sdk"
  };

  const response = await window.euConsentPassport.negotiate(declaration);

  if (response.status === "resolved") {
    if ((options.autoGoogleConsentMode ?? true) && response.googleConsentModeV2) {
      applyGoogleConsentModeV2(response.googleConsentModeV2);
    }
    if (options.passportCloud?.endpoint && response.receipt && typeof fetch === "function") {
      const url = options.passportCloud.endpoint.replace(/\/$/, "") + "/v1/receipts";
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (options.passportCloud.apiKey) {
        headers["Authorization"] = `Bearer ${options.passportCloud.apiKey}`;
      }
      fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(response.receipt),
        keepalive: true
      }).catch(() => {});
    }
    options.onConsentResolved?.(response);
    return {
      handledByPassport: true,
      latencyMs: elapsed(),
      response
    };
  }

  const fallbackReason =
    response.status === "invalid_declaration" ? "invalid_declaration" : "not_configured";
  options.onFallbackToBanner?.(fallbackReason);
  return {
    handledByPassport: false,
    latencyMs: elapsed(),
    response,
    fallbackReason
  };
}

export async function revokePassportConsent(
  siteId?: string
): Promise<{ revoked: boolean; timestamp: string }> {
  if (!isPassportAvailable() || !window.euConsentPassport) {
    return { revoked: false, timestamp: new Date().toISOString() };
  }
  const target = siteId || window.location.hostname;
  return window.euConsentPassport.revoke(target);
}

export { SPEC_VERSION };
export type {
  AccessModel,
  ConsentDecision,
  ConsentReceipt,
  ConsentResponse,
  GoogleConsentModeV2,
  SiteDeclaration
} from "@eu-consent-passport/spec";
