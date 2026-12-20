import type { ConsentReceipt, UserPassport } from "@eu-consent-passport/spec";

export const SAFARI_NATIVE_APP_ID = "eu.consentpassport.app";

export type NativeSyncMessage =
  | { action: "native_sync_pull" }
  | {
      action: "native_sync_push";
      passport: UserPassport;
      receipts: ConsentReceipt[];
      updatedAt: string;
    }
  | {
      action: "native_revoke_domain";
      siteId: string;
      timestamp: string;
    };

export interface NativeSyncPullResponse {
  ok: boolean;
  passport?: UserPassport;
  receipts?: ConsentReceipt[];
  updatedAt?: string;
}

type RuntimeWithNative = typeof chrome.runtime & {
  sendNativeMessage?: (
    application: string,
    message: unknown
  ) => Promise<unknown>;
};

function getNativeSender(): ((app: string, msg: unknown) => Promise<unknown>) | null {
  const globalAny = globalThis as unknown as {
    browser?: { runtime?: RuntimeWithNative };
    chrome?: { runtime?: RuntimeWithNative };
  };

  // Safari exposes Promise-based browser.runtime.sendNativeMessage
  if (typeof globalAny.browser?.runtime?.sendNativeMessage === "function") {
    return (app, msg) => globalAny.browser!.runtime!.sendNativeMessage!(app, msg);
  }

  // Fallback for Chrome callback-based sendNativeMessage if ever enabled
  if (typeof globalAny.chrome?.runtime?.sendNativeMessage === "function") {
    return (app, msg) =>
      new Promise((resolve, reject) => {
        try {
          (
            globalAny.chrome!.runtime!.sendNativeMessage as unknown as (
              app: string,
              msg: unknown,
              cb: (res: unknown) => void
            ) => void
          )(app, msg, (res) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(res);
            }
          });
        } catch (err) {
          reject(err);
        }
      });
  }

  return null;
}

/**
 * Pulls the latest iCloud / App Group synced Passport & Receipts from the native iOS/macOS app.
 * No-ops gracefully when running on desktop Chrome/Firefox without a native host.
 */
export async function pullFromNativeHost(): Promise<NativeSyncPullResponse | null> {
  const send = getNativeSender();
  if (!send) return null;
  try {
    const res = (await send(SAFARI_NATIVE_APP_ID, {
      action: "native_sync_pull"
    } satisfies NativeSyncMessage)) as NativeSyncPullResponse | undefined;
    return res && res.ok ? res : null;
  } catch {
    return null;
  }
}

/**
 * Pushes updated Passport & GDPR Receipt ledger to the native iOS/macOS app for iCloud KV sync.
 */
export async function pushToNativeHost(
  passport: UserPassport,
  receipts: ConsentReceipt[],
  updatedAt: string = new Date().toISOString()
): Promise<boolean> {
  const send = getNativeSender();
  if (!send) return false;
  try {
    const res = (await send(SAFARI_NATIVE_APP_ID, {
      action: "native_sync_push",
      passport,
      receipts: receipts.slice(0, 100),
      updatedAt
    } satisfies NativeSyncMessage)) as { ok?: boolean } | undefined;
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export async function notifyNativeRevocation(
  siteId: string,
  timestamp: string
): Promise<boolean> {
  const send = getNativeSender();
  if (!send) return false;
  try {
    const res = (await send(SAFARI_NATIVE_APP_ID, {
      action: "native_revoke_domain",
      siteId,
      timestamp
    } satisfies NativeSyncMessage)) as { ok?: boolean } | undefined;
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}
