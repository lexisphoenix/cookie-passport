import {
  createInitialPassport,
  normalizeDomain,
  type ConsentReceipt,
  type UserPassport
} from "@eu-consent-passport/spec";
import {
  createDomainOverride,
  evaluateDeclaration,
  getLatestActiveReceipt,
  recordReceipt,
  revokeSiteReceipts
} from "@eu-consent-passport/engine";
import type { ExtensionStateSnapshot, RuntimeRequest } from "./messages.js";
import {
  notifyNativeRevocation,
  pullFromNativeHost,
  pushToNativeHost
} from "./native-sync.js";

const STORAGE_KEYS = {
  PASSPORT: "eucp_passport_v1",
  RECEIPTS: "eucp_receipts_v1",
  STATS: "eucp_stats_v1",
  UPDATED_AT: "eucp_updated_at_v1"
} as const;

interface StoredStats {
  totalNegotiations: number;
  nativeSdkCount: number;
  cmpBridgeCount: number;
}

const DEFAULT_STATS: StoredStats = {
  totalNegotiations: 0,
  nativeSdkCount: 0,
  cmpBridgeCount: 0
};

async function loadState(): Promise<{
  passport: UserPassport;
  receipts: ConsentReceipt[];
  stats: StoredStats;
}> {
  const raw = await chrome.storage.local.get([
    STORAGE_KEYS.PASSPORT,
    STORAGE_KEYS.RECEIPTS,
    STORAGE_KEYS.STATS
  ]);
  const passport = (raw[STORAGE_KEYS.PASSPORT] as UserPassport | undefined) ?? createInitialPassport();
  const receipts = (raw[STORAGE_KEYS.RECEIPTS] as ConsentReceipt[] | undefined) ?? [];
  const stats = (raw[STORAGE_KEYS.STATS] as StoredStats | undefined) ?? { ...DEFAULT_STATS };
  return { passport, receipts, stats };
}

async function syncGpcHeaderRule(passport: UserPassport): Promise<void> {
  try {
    const shouldSendGpc = passport.configured && passport.standard.marketing !== "grant";
    await chrome.declarativeNetRequest.updateEnabledRulesets(
      shouldSendGpc
        ? { enableRulesetIds: ["gpc_header_rule"] }
        : { disableRulesetIds: ["gpc_header_rule"] }
    );
  } catch {
    // Some browsers/contexts may not support dynamic ruleset toggling
  }
}

async function updateTabBadge(tabId: number | undefined, receipt: ConsentReceipt | null): Promise<void> {
  if (tabId === undefined) return;
  try {
    if (!receipt) {
      await chrome.action.setBadgeText({ tabId, text: "" });
      return;
    }
    if (receipt.revokedAt) {
      await chrome.action.setBadgeText({ tabId, text: "!" });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: "#BE123C" });
      return;
    }
    if (receipt.matchedPattern === "value_exchange") {
      await chrome.action.setBadgeText({ tabId, text: "VE" });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: "#B45309" });
      return;
    }
    if (receipt.matchedPattern === "trusted_domain") {
      await chrome.action.setBadgeText({ tabId, text: "★" });
      await chrome.action.setBadgeBackgroundColor({ tabId, color: "#133A7C" });
      return;
    }
    await chrome.action.setBadgeText({ tabId, text: "✓" });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#0F766E" });
  } catch {
    // Tab may have closed
  }
}

async function hydrateFromNativeAppIfNewer(): Promise<void> {
  const nativeState = await pullFromNativeHost();
  if (!nativeState?.passport) return;

  const raw = await chrome.storage.local.get([STORAGE_KEYS.UPDATED_AT]);
  const localUpdatedAt = (raw[STORAGE_KEYS.UPDATED_AT] as string | undefined) ?? "";
  if (!nativeState.updatedAt || nativeState.updatedAt > localUpdatedAt) {
    await chrome.storage.local.set({
      [STORAGE_KEYS.PASSPORT]: nativeState.passport,
      ...(nativeState.receipts ? { [STORAGE_KEYS.RECEIPTS]: nativeState.receipts } : {}),
      [STORAGE_KEYS.UPDATED_AT]: nativeState.updatedAt ?? new Date().toISOString()
    });
    await syncGpcHeaderRule(nativeState.passport);
  }
}

chrome.runtime.onInstalled.addListener(async (details) => {
  await hydrateFromNativeAppIfNewer();
  const { passport } = await loadState();
  await syncGpcHeaderRule(passport);
  if (details.reason === "install" && !passport.configured) {
    await chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
  }
});

chrome.runtime.onStartup?.addListener(() => {
  void hydrateFromNativeAppIfNewer();
});

chrome.runtime.onMessage.addListener((message: RuntimeRequest, sender, sendResponse) => {
  (async () => {
    const tabId = sender.tab?.id;

    switch (message.type) {
      case "BG_GET_STATE": {
        const { passport, receipts, stats } = await loadState();
        let siteId = message.siteId;
        if (!siteId && message.tabId !== undefined) {
          try {
            const tab = await chrome.tabs.get(message.tabId);
            if (tab.url) siteId = normalizeDomain(tab.url);
          } catch {
            // ignore
          }
        }
        const activeReceipt = siteId ? getLatestActiveReceipt(receipts, siteId) : null;
        const snapshot: ExtensionStateSnapshot = {
          passport,
          receipts,
          activeReceipt,
          stats
        };
        sendResponse(snapshot);
        return;
      }

      case "BG_SAVE_PASSPORT": {
        const { receipts } = await loadState();
        const nextPassport: UserPassport = { ...message.passport, configured: true };
        const updatedAt = new Date().toISOString();
        await chrome.storage.local.set({
          [STORAGE_KEYS.PASSPORT]: nextPassport,
          [STORAGE_KEYS.UPDATED_AT]: updatedAt
        });
        await syncGpcHeaderRule(nextPassport);
        void pushToNativeHost(nextPassport, receipts, updatedAt);
        sendResponse({ ok: true, passport: nextPassport });
        return;
      }

      case "BG_NEGOTIATE": {
        const { passport, receipts, stats } = await loadState();
        const response = evaluateDeclaration(passport, message.declaration, {
          cmpName: message.cmpName
        });

        if (response.status === "resolved" && response.receipt) {
          const nextReceipts = recordReceipt(receipts, response.receipt);
          const nextStats: StoredStats = {
            totalNegotiations: stats.totalNegotiations + 1,
            nativeSdkCount:
              stats.nativeSdkCount + (response.receipt.source === "native_sdk" ? 1 : 0),
            cmpBridgeCount:
              stats.cmpBridgeCount + (response.receipt.source === "cmp_bridge" ? 1 : 0)
          };
          const updatedAt = new Date().toISOString();
          await chrome.storage.local.set({
            [STORAGE_KEYS.RECEIPTS]: nextReceipts,
            [STORAGE_KEYS.STATS]: nextStats,
            [STORAGE_KEYS.UPDATED_AT]: updatedAt
          });
          await updateTabBadge(tabId, response.receipt);
          void pushToNativeHost(passport, nextReceipts, updatedAt);
        }

        sendResponse({ response, passport });
        return;
      }

      case "BG_GET_SITE_STATUS": {
        const { receipts } = await loadState();
        sendResponse(getLatestActiveReceipt(receipts, message.siteId));
        return;
      }

      case "BG_SAVE_DOMAIN_DECISION": {
        const { passport, receipts, stats } = await loadState();
        const normalized = normalizeDomain(message.declaration.siteId);
        const ttlDays = message.ttlDays ?? passport.valueExchange.consentTtlDays ?? 90;
        const override = createDomainOverride(
          normalized,
          message.decision,
          ttlDays,
          message.declaration.policyVersion
        );

        const nextPassport: UserPassport = {
          ...passport,
          configured: true,
          trust: {
            ...passport.trust,
            domainOverrides: {
              ...passport.trust.domainOverrides,
              [normalized]: override
            }
          }
        };

        const response = evaluateDeclaration(nextPassport, message.declaration, {
          cmpName: message.cmpName
        });

        const nextReceipts =
          response.status === "resolved" && response.receipt
            ? recordReceipt(receipts, response.receipt)
            : receipts;

        const nextStats: StoredStats =
          response.status === "resolved" && response.receipt
            ? {
                totalNegotiations: stats.totalNegotiations + 1,
                nativeSdkCount:
                  stats.nativeSdkCount + (response.receipt.source === "native_sdk" ? 1 : 0),
                cmpBridgeCount:
                  stats.cmpBridgeCount + (response.receipt.source === "cmp_bridge" ? 1 : 0)
              }
            : stats;

        await chrome.storage.local.set({
          [STORAGE_KEYS.PASSPORT]: nextPassport,
          [STORAGE_KEYS.RECEIPTS]: nextReceipts,
          [STORAGE_KEYS.STATS]: nextStats
        });
        await updateTabBadge(tabId, response.receipt ?? null);
        sendResponse({ response, passport: nextPassport });
        return;
      }

      case "BG_REVOKE_DOMAIN": {
        const { passport, receipts } = await loadState();
        const normalized = normalizeDomain(message.siteId);
        const { ledger, revokedCount, timestamp } = revokeSiteReceipts(receipts, normalized);

        const nextOverrides = { ...passport.trust.domainOverrides };
        delete nextOverrides[normalized];

        const nextPassport: UserPassport = {
          ...passport,
          trust: {
            ...passport.trust,
            trustedDomains: passport.trust.trustedDomains.filter(
              (d) => normalizeDomain(d) !== normalized
            ),
            domainOverrides: nextOverrides
          }
        };

        await chrome.storage.local.set({
          [STORAGE_KEYS.PASSPORT]: nextPassport,
          [STORAGE_KEYS.RECEIPTS]: ledger,
          [STORAGE_KEYS.UPDATED_AT]: timestamp
        });
        void notifyNativeRevocation(normalized, timestamp);
        void pushToNativeHost(nextPassport, ledger, timestamp);

        const targetTabId = message.tabId ?? tabId;
        await updateTabBadge(targetTabId, null);

        if (targetTabId !== undefined) {
          try {
            await chrome.tabs.sendMessage(targetTabId, {
              type: "TAB_REVOKED_PUSH",
              siteId: normalized,
              timestamp
            });
          } catch {
            // Content script may not be active on chrome:// pages
          }
        }

        sendResponse({ revoked: revokedCount > 0 || true, timestamp });
        return;
      }

      case "BG_TOGGLE_TRUSTED_DOMAIN": {
        const { passport } = await loadState();
        const normalized = normalizeDomain(message.siteId);
        const exists = passport.trust.trustedDomains.some(
          (d) => normalizeDomain(d) === normalized
        );
        const trustedDomains = exists
          ? passport.trust.trustedDomains.filter((d) => normalizeDomain(d) !== normalized)
          : [...passport.trust.trustedDomains, normalized];

        const nextPassport: UserPassport = {
          ...passport,
          trust: {
            ...passport.trust,
            trustedDomains
          }
        };
        await chrome.storage.local.set({ [STORAGE_KEYS.PASSPORT]: nextPassport });
        sendResponse({ trusted: !exists, passport: nextPassport });
        return;
      }

      case "BG_OPEN_ONBOARDING": {
        await chrome.tabs.create({ url: chrome.runtime.getURL("onboarding.html") });
        sendResponse({ ok: true });
        return;
      }
    }
  })();

  return true;
});
