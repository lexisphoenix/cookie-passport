import { afterEach, describe, expect, it, vi } from "vitest";
import { PASSPORT_PRESETS } from "@eu-consent-passport/spec";
import {
  SAFARI_NATIVE_APP_ID,
  notifyNativeRevocation,
  pullFromNativeHost,
  pushToNativeHost
} from "./native-sync.js";

describe("Safari native-sync bridge", () => {
  afterEach(() => {
    delete (globalThis as { browser?: unknown }).browser;
  });

  it("no-ops cleanly when running outside Safari native host", async () => {
    expect(await pullFromNativeHost()).toBeNull();
    expect(await pushToNativeHost(PASSPORT_PRESETS.balanced, [])).toBe(false);
    expect(await notifyNativeRevocation("tienda.eu", "2026-12-19T00:00:00Z")).toBe(false);
  });

  it("sends pull/push/revoke messages to the native iOS/macOS host via browser.runtime.sendNativeMessage", async () => {
    const sendNativeMessage = vi.fn(async (_app: string, msg: { action: string }) => {
      if (msg.action === "native_sync_pull") {
        return {
          ok: true,
          passport: PASSPORT_PRESETS.strict_privacy,
          receipts: [],
          updatedAt: "2026-12-19T10:00:00Z"
        };
      }
      return { ok: true };
    });

    (globalThis as { browser?: unknown }).browser = {
      runtime: { sendNativeMessage }
    };

    const pulled = await pullFromNativeHost();
    expect(pulled?.ok).toBe(true);
    expect(pulled?.passport?.presetId).toBe("strict_privacy");
    expect(sendNativeMessage).toHaveBeenCalledWith(SAFARI_NATIVE_APP_ID, {
      action: "native_sync_pull"
    });

    const pushed = await pushToNativeHost(PASSPORT_PRESETS.balanced, [], "2026-12-19T11:00:00Z");
    expect(pushed).toBe(true);

    const revoked = await notifyNativeRevocation("diario.es", "2026-12-19T11:05:00Z");
    expect(revoked).toBe(true);
  });
});
