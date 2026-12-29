import type { CmpAdapter, CmpBridgeResult, CmpNegotiateFn } from "./types.js";
import { didomiAdapter } from "./adapters/didomi.js";
import { oneTrustAdapter } from "./adapters/onetrust.js";
import { cookiebotAdapter } from "./adapters/cookiebot.js";
import { usercentricsAdapter } from "./adapters/usercentrics.js";
import { sourcepointAdapter } from "./adapters/sourcepoint.js";
import { quantcastChoiceAdapter } from "./adapters/quantcast.js";
import { complianzAdapter } from "./adapters/complianz.js";
import { borlabsAdapter } from "./adapters/borlabs.js";
import { axeptioAdapter } from "./adapters/axeptio.js";
import { iubendaAdapter } from "./adapters/iubenda.js";
import { googleConsentModeAdapter } from "./adapters/google-fc.js";

export const PRIMARY_CMP_ADAPTERS: CmpAdapter[] = [
  didomiAdapter,
  oneTrustAdapter,
  cookiebotAdapter,
  usercentricsAdapter,
  sourcepointAdapter,
  quantcastChoiceAdapter,
  complianzAdapter,
  borlabsAdapter,
  axeptioAdapter,
  iubendaAdapter
];

export const TAG_FALLBACK_ADAPTERS: CmpAdapter[] = [googleConsentModeAdapter];

export const DEFAULT_CMP_ADAPTERS: CmpAdapter[] = [
  ...PRIMARY_CMP_ADAPTERS,
  ...TAG_FALLBACK_ADAPTERS
];

export interface RunCmpBridgeOptions {
  /** Include tag-only fallbacks like gtag/Consent Mode (should only be true after giving primary CMPs time to load) */
  includeTagFallbacks?: boolean;
  adapters?: CmpAdapter[];
}

/**
 * Attempts to detect and negotiate programmatically with a known EU CMP on the page.
 * Never clicks DOM elements; strictly invokes official CMP JavaScript APIs.
 */
export async function runCmpBridgeOnce(
  win: Window,
  negotiate: CmpNegotiateFn,
  options?: RunCmpBridgeOptions | CmpAdapter[]
): Promise<CmpBridgeResult | null> {
  const opts: RunCmpBridgeOptions = Array.isArray(options)
    ? { adapters: options, includeTagFallbacks: true }
    : options ?? { includeTagFallbacks: false };

  const pool =
    opts.adapters ??
    (opts.includeTagFallbacks ? DEFAULT_CMP_ADAPTERS : PRIMARY_CMP_ADAPTERS);

  for (const adapter of pool) {
    if (!adapter.detect(win)) continue;
    try {
      const declaration = adapter.inspect(win);
      const response = await negotiate(declaration, adapter.name);
      if (response.status !== "resolved") {
        return { cmpName: adapter.name, tier: adapter.tier, applied: false, response };
      }
      const applied = await adapter.apply(win, response);
      return { cmpName: adapter.name, tier: adapter.tier, applied, response };
    } catch (err) {
      return {
        cmpName: adapter.name,
        tier: adapter.tier,
        applied: false,
        error: err instanceof Error ? err.message : String(err)
      };
    }
  }
  return null;
}

export {
  didomiAdapter,
  oneTrustAdapter,
  cookiebotAdapter,
  usercentricsAdapter,
  sourcepointAdapter,
  quantcastChoiceAdapter,
  complianzAdapter,
  borlabsAdapter,
  axeptioAdapter,
  iubendaAdapter,
  googleConsentModeAdapter
};
export * from "./types.js";
