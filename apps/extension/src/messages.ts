import type {
  ConsentDecision,
  ConsentReceipt,
  ConsentResponse,
  SiteDeclaration,
  UserPassport
} from "@eu-consent-passport/spec";

export const BRIDGE_CHANNEL = "EU_CONSENT_PASSPORT_BRIDGE_V1" as const;

export type MainToIsolatedMessage =
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: "main_to_isolated";
      requestId: string;
      action: "NEGOTIATE";
      declaration: SiteDeclaration;
      cmpName?: string;
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: "main_to_isolated";
      requestId: string;
      action: "GET_STATUS";
      siteId: string;
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: "main_to_isolated";
      requestId: string;
      action: "REVOKE";
      siteId: string;
    };

export type IsolatedToMainMessage =
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: "isolated_to_main";
      requestId: string;
      ok: boolean;
      payload?: unknown;
      error?: string;
    }
  | {
      channel: typeof BRIDGE_CHANNEL;
      direction: "isolated_to_main";
      event: "REVOKED_PUSH";
      siteId: string;
      timestamp: string;
    };

export type RuntimeRequest =
  | { type: "BG_GET_STATE"; tabId?: number; siteId?: string }
  | { type: "BG_SAVE_PASSPORT"; passport: UserPassport }
  | { type: "BG_NEGOTIATE"; declaration: SiteDeclaration; cmpName?: string }
  | { type: "BG_GET_SITE_STATUS"; siteId: string }
  | {
      type: "BG_SAVE_DOMAIN_DECISION";
      declaration: SiteDeclaration;
      decision: ConsentDecision;
      ttlDays?: number;
      cmpName?: string;
    }
  | { type: "BG_REVOKE_DOMAIN"; siteId: string; tabId?: number }
  | { type: "BG_TOGGLE_TRUSTED_DOMAIN"; siteId: string }
  | { type: "BG_OPEN_ONBOARDING" };

export interface ExtensionStateSnapshot {
  passport: UserPassport;
  receipts: ConsentReceipt[];
  activeReceipt: ConsentReceipt | null;
  stats: {
    totalNegotiations: number;
    nativeSdkCount: number;
    cmpBridgeCount: number;
  };
}

export type NegotiateBackgroundResult = {
  response: ConsentResponse;
  passport: UserPassport;
};
