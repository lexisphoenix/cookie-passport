import {
  BRIDGE_CHANNEL,
  type IsolatedToMainMessage,
  type MainToIsolatedMessage,
  type NegotiateBackgroundResult
} from "./messages.js";
import { showNativePromptBar } from "./prompt-bar.js";

function replyToMain(message: IsolatedToMainMessage): void {
  window.postMessage(message, "*");
}

window.addEventListener("message", async (event: MessageEvent) => {
  if (event.source !== window) return;
  const data = event.data as MainToIsolatedMessage | undefined;
  if (!data || data.channel !== BRIDGE_CHANNEL || data.direction !== "main_to_isolated") {
    return;
  }

  try {
    if (data.action === "NEGOTIATE") {
      const bgRes = (await chrome.runtime.sendMessage({
        type: "BG_NEGOTIATE",
        declaration: data.declaration,
        cmpName: data.cmpName
      })) as NegotiateBackgroundResult;

      if (bgRes.response.status === "prompt_required" && bgRes.response.promptReason) {
        const choice = await showNativePromptBar(
          data.declaration,
          bgRes.response.promptReason,
          bgRes.passport.valueExchange.consentTtlDays
        );

        if (choice.action === "open_onboarding") {
          await chrome.runtime.sendMessage({ type: "BG_OPEN_ONBOARDING" });
          replyToMain({
            channel: BRIDGE_CHANNEL,
            direction: "isolated_to_main",
            requestId: data.requestId,
            ok: true,
            payload: bgRes.response
          });
          return;
        }

        if (choice.action === "save_decision" && choice.decision) {
          const saved = (await chrome.runtime.sendMessage({
            type: "BG_SAVE_DOMAIN_DECISION",
            declaration: data.declaration,
            decision: choice.decision,
            ttlDays: choice.ttlDays,
            cmpName: data.cmpName
          })) as NegotiateBackgroundResult;

          replyToMain({
            channel: BRIDGE_CHANNEL,
            direction: "isolated_to_main",
            requestId: data.requestId,
            ok: true,
            payload: saved.response
          });
          return;
        }
      }

      replyToMain({
        channel: BRIDGE_CHANNEL,
        direction: "isolated_to_main",
        requestId: data.requestId,
        ok: true,
        payload: bgRes.response
      });
      return;
    }

    if (data.action === "GET_STATUS") {
      const receipt = await chrome.runtime.sendMessage({
        type: "BG_GET_SITE_STATUS",
        siteId: data.siteId
      });
      replyToMain({
        channel: BRIDGE_CHANNEL,
        direction: "isolated_to_main",
        requestId: data.requestId,
        ok: true,
        payload: receipt
      });
      return;
    }

    if (data.action === "REVOKE") {
      const result = await chrome.runtime.sendMessage({
        type: "BG_REVOKE_DOMAIN",
        siteId: data.siteId
      });
      replyToMain({
        channel: BRIDGE_CHANNEL,
        direction: "isolated_to_main",
        requestId: data.requestId,
        ok: true,
        payload: result
      });
      return;
    }
  } catch (err) {
    replyToMain({
      channel: BRIDGE_CHANNEL,
      direction: "isolated_to_main",
      requestId: data.requestId,
      ok: false,
      error: err instanceof Error ? err.message : String(err)
    });
  }
});

// Listen for revocation events initiated from the extension popup
chrome.runtime.onMessage.addListener((message: { type?: string; siteId?: string; timestamp?: string }) => {
  if (message.type === "TAB_REVOKED_PUSH" && message.siteId) {
    replyToMain({
      channel: BRIDGE_CHANNEL,
      direction: "isolated_to_main",
      event: "REVOKED_PUSH",
      siteId: message.siteId,
      timestamp: message.timestamp ?? new Date().toISOString()
    });
  }
});
