import {
  SPEC_VERSION,
  type ConsentReceipt,
  type ConsentResponse,
  type SiteDeclaration,
  type WindowConsentPassportApi
} from "@eu-consent-passport/spec";
import { runCmpBridgeOnce } from "@eu-consent-passport/cmp-adapters";
import {
  BRIDGE_CHANNEL,
  type IsolatedToMainMessage,
  type MainToIsolatedMessage
} from "./messages.js";

const AGENT_ID = "eu-consent-passport-extension/0.1.0";

const pending = new Map<
  string,
  { resolve: (value: unknown) => void; reject: (err: Error) => void }
>();

let nativeSdkNegotiated = false;

function nextRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function sendToIsolated<T>(
  payload:
    | { action: "NEGOTIATE"; declaration: SiteDeclaration; cmpName?: string }
    | { action: "GET_STATUS"; siteId: string }
    | { action: "REVOKE"; siteId: string }
): Promise<T> {
  const requestId = nextRequestId();
  return new Promise<T>((resolve, reject) => {
    pending.set(requestId, {
      resolve: (val) => resolve(val as T),
      reject
    });
    const msg: MainToIsolatedMessage = {
      channel: BRIDGE_CHANNEL,
      direction: "main_to_isolated",
      requestId,
      ...payload
    };
    window.postMessage(msg, "*");
  });
}

window.addEventListener("message", (event: MessageEvent) => {
  if (event.source !== window) return;
  const data = event.data as IsolatedToMainMessage | undefined;
  if (!data || data.channel !== BRIDGE_CHANNEL || data.direction !== "isolated_to_main") {
    return;
  }

  if ("event" in data && data.event === "REVOKED_PUSH") {
    window.dispatchEvent(
      new CustomEvent("eu-consent-passport:revoked", {
        detail: { siteId: data.siteId, timestamp: data.timestamp }
      })
    );
    return;
  }

  if ("requestId" in data) {
    const entry = pending.get(data.requestId);
    if (!entry) return;
    pending.delete(data.requestId);
    if (data.ok) {
      entry.resolve(data.payload);
    } else {
      entry.reject(new Error(data.error || "Passport bridge error"));
    }
  }
});

// Layer 1: Expose the frozen standard API at document_start
const api: WindowConsentPassportApi = Object.freeze({
  spec: SPEC_VERSION,
  agent: AGENT_ID,
  async negotiate(declaration: SiteDeclaration): Promise<ConsentResponse> {
    nativeSdkNegotiated = true;
    return sendToIsolated<ConsentResponse>({
      action: "NEGOTIATE",
      declaration
    });
  },
  async getStatus(siteId: string): Promise<ConsentReceipt | null> {
    return sendToIsolated<ConsentReceipt | null>({
      action: "GET_STATUS",
      siteId
    });
  },
  async revoke(siteId: string): Promise<{ revoked: boolean; timestamp: string }> {
    return sendToIsolated<{ revoked: boolean; timestamp: string }>({
      action: "REVOKE",
      siteId
    });
  }
});

if (!window.euConsentPassport) {
  Object.defineProperty(window, "euConsentPassport", {
    value: api,
    writable: false,
    configurable: false,
    enumerable: true
  });
  window.dispatchEvent(
    new CustomEvent("eu-consent-passport:ready", {
      detail: { spec: SPEC_VERSION, agent: AGENT_ID }
    })
  );
}

// Layer 2: Programmatic CMP Bridge (activates only if the site didn't use the native SDK)
let cmpPrimaryResolved = false;
let cmpTagFallbackResolved = false;
let cmpBridgeInFlight = false;

async function tryCmpBridge(includeTagFallbacks = false): Promise<void> {
  if (cmpPrimaryResolved || nativeSdkNegotiated || cmpBridgeInFlight) return;
  if (includeTagFallbacks && cmpTagFallbackResolved) return;

  cmpBridgeInFlight = true;
  try {
    const res = await runCmpBridgeOnce(
      window,
      (declaration, cmpName) =>
        sendToIsolated<ConsentResponse>({
          action: "NEGOTIATE",
          declaration,
          cmpName
        }),
      { includeTagFallbacks }
    );
    if (res) {
      if (res.tier === "primary") {
        cmpPrimaryResolved = true;
      } else {
        cmpTagFallbackResolved = true;
      }
      window.dispatchEvent(
        new CustomEvent("eu-consent-passport:cmp-resolved", {
          detail: res
        })
      );
    }
  } finally {
    cmpBridgeInFlight = false;
  }
}

// Hook standard CMP readiness queues without DOM scraping or fake clicks
const winAny = window as unknown as Record<string, unknown>;

const didomiQueue = (winAny.didomiOnReady as Array<() => void> | undefined) ?? [];
didomiQueue.push(() => {
  void tryCmpBridge(false);
});
winAny.didomiOnReady = didomiQueue;

window.addEventListener("CookiebotOnLoad", () => void tryCmpBridge(false), { once: true });
window.addEventListener("UC_UI_INITIALIZED", () => void tryCmpBridge(false), { once: true });

// Primary CMP checks across realistic EU network timings (stops immediately once resolved)
for (const delay of [200, 700, 1600, 3000, 4800]) {
  setTimeout(() => {
    void tryCmpBridge(false);
  }, delay);
}

// Late tag-only fallback (Google Consent Mode / gtag) ONLY if no Primary CMP appeared
setTimeout(() => {
  if (!cmpPrimaryResolved) {
    void tryCmpBridge(true);
  }
}, 3600);
