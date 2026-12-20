import type { ConsentDecision, PromptReason, SiteDeclaration } from "@eu-consent-passport/spec";
import { detectDefaultLang } from "./i18n.js";
import { COOKIE_FREE_SEAL_SVG } from "./icons.js";

export interface PromptChoice {
  action: "save_decision" | "open_onboarding" | "fallback";
  decision?: ConsentDecision;
  ttlDays?: number;
}

/**
 * Renders a uniform, dark-pattern-free native decision bar inside a closed Shadow DOM
 * so host websites cannot inspect, style-hijack, or auto-click the user's consent prompt.
 */
export function showNativePromptBar(
  declaration: SiteDeclaration,
  reason: PromptReason,
  defaultTtlDays = 60
): Promise<PromptChoice> {
  return new Promise((resolve) => {
    const existing = document.getElementById("eucp-native-prompt-host");
    if (existing) existing.remove();

    const es = detectDefaultLang() === "es";

    const host = document.createElement("div");
    host.id = "eucp-native-prompt-host";
    host.style.cssText =
      "position:fixed;bottom:16px;right:16px;z-index:2147483647;max-width:420px;width:calc(100vw - 32px);";

    const shadow = host.attachShadow({ mode: "closed" });

    const cleanup = (choice: PromptChoice) => {
      host.remove();
      resolve(choice);
    };

    const accessLabel =
      declaration.accessModel === "consent-or-pay"
        ? es ? "Aceptar o Pagar" : "Consent or Pay"
        : declaration.accessModel === "contextual-or-pay"
          ? es ? "Contextual o Pagar" : "Contextual or Pay"
          : es ? "Acceso libre" : "Free access";

    const title =
      reason === "passport_not_configured"
        ? es ? "Activa tu Pasaporte Cookie-Free UE" : "Set up your Cookie-Free EU Passport"
        : reason === "value_exchange_ask_once"
          ? es ? `${declaration.siteId} propone intercambio de valor` : `${declaration.siteId} uses a value-exchange model`
          : es ? `${declaration.siteId} declara ${declaration.thirdPartyVendorCount} terceros` : `${declaration.siteId} declares ${declaration.thirdPartyVendorCount} vendors`;

    const subtitle =
      reason === "passport_not_configured"
        ? es
          ? "Configura tus 3 reglas europeas una vez en 45 segundos."
          : "Configure your 3 European cookie rules once in 45 seconds."
        : reason === "value_exchange_ask_once"
          ? es
            ? `Modelo: ${accessLabel} · ${declaration.thirdPartyVendorCount} terceros. Tu elección se guarda ${defaultTtlDays} días y es revocable en 1 clic.`
            : `Model: ${accessLabel} · ${declaration.thirdPartyVendorCount} vendors. Remembered for ${defaultTtlDays} days; revocable in 1 click.`
          : es
            ? "Supera tu límite de terceros configurado. Elige cómo tratar este dominio."
            : "Exceeds your configured vendor cap. Choose how to handle this domain.";

    const style = document.createElement("style");
    style.textContent = `
      .card {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: #ffffff;
        color: #0f172a;
        border: 1px solid #d5dbe5;
        border-radius: 12px;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
        padding: 16px;
        font-size: 13px;
        line-height: 1.45;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      .brand {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #133a7c;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 99px;
        background: #133a7c;
      }
      .close {
        background: none;
        border: none;
        color: #64748b;
        cursor: pointer;
        font-size: 16px;
        padding: 2px 6px;
      }
      h3 {
        margin: 0 0 6px;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
      }
      p {
        margin: 0 0 12px;
        color: #475569;
        font-size: 12.5px;
      }
      .actions {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      button.choice {
        width: 100%;
        padding: 9px 12px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #0f172a;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        text-align: left;
        transition: background 0.12s, border-color 0.12s;
      }
      button.choice:hover {
        background: #eef2f8;
        border-color: #133a7c;
      }
      button.primary {
        background: #133a7c;
        color: #ffffff;
        border-color: #133a7c;
      }
      button.primary:hover {
        background: #0e2d63;
      }
    `;

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="top">
        <span class="brand">${COOKIE_FREE_SEAL_SVG.replace('width="32" height="32"', 'width="22" height="22"')}<span>EU Consent Passport</span></span>
        <button class="close" aria-label="Close">×</button>
      </div>
      <h3></h3>
      <p></p>
      <div class="actions"></div>
    `;
    card.querySelector("h3")!.textContent = title;
    card.querySelector("p")!.textContent = subtitle;
    card.querySelector(".close")!.addEventListener("click", () => cleanup({ action: "fallback" }));

    const actions = card.querySelector(".actions")!;
    const addBtn = (label: string, primary: boolean, onClick: () => void) => {
      const btn = document.createElement("button");
      btn.className = primary ? "choice primary" : "choice";
      btn.textContent = label;
      btn.addEventListener("click", onClick);
      actions.appendChild(btn);
    };

    if (reason === "passport_not_configured") {
      addBtn("Configurar mi Pasaporte ahora (45 s)", true, () =>
        cleanup({ action: "open_onboarding" })
      );
      addBtn("Usar el aviso original de esta web", false, () => cleanup({ action: "fallback" }));
    } else if (reason === "value_exchange_ask_once") {
      if (declaration.requestedPurposes.marketing?.contextual) {
        addBtn(`Aceptar solo publicidad contextual (${defaultTtlDays} días)`, true, () =>
          cleanup({
            action: "save_decision",
            ttlDays: defaultTtlDays,
            decision: {
              essential: true,
              functional: true,
              analytics: declaration.requestedPurposes.analytics?.firstParty
                ? "first_party_only"
                : "denied",
              marketing: "contextual_only",
              legitimateInterestObjected: true
            }
          })
        );
      }
      addBtn(`Aceptar publicidad para leer gratis (${defaultTtlDays} días)`, false, () =>
        cleanup({
          action: "save_decision",
          ttlDays: defaultTtlDays,
          decision: {
            essential: true,
            functional: true,
            analytics: "granted",
            marketing: "personalized",
            legitimateInterestObjected: false
          }
        })
      );
      addBtn("Rechazar publicidad y ver suscripción / alternativas", false, () =>
        cleanup({
          action: "save_decision",
          ttlDays: defaultTtlDays,
          decision: {
            essential: true,
            functional: true,
            analytics: "denied",
            marketing: "denied",
            legitimateInterestObjected: true
          }
        })
      );
    } else {
      addBtn("Permitir solo esenciales + analítica propia (sin terceros)", true, () =>
        cleanup({
          action: "save_decision",
          ttlDays: 90,
          decision: {
            essential: true,
            functional: true,
            analytics: declaration.requestedPurposes.analytics?.firstParty
              ? "first_party_only"
              : "denied",
            marketing: "denied",
            legitimateInterestObjected: true
          }
        })
      );
      addBtn("Aceptar analítica y funcionalidad en este sitio", false, () =>
        cleanup({
          action: "save_decision",
          ttlDays: 90,
          decision: {
            essential: true,
            functional: true,
            analytics: "granted",
            marketing: "denied",
            legitimateInterestObjected: true
          }
        })
      );
      addBtn("Rechazar todo excepto esenciales", false, () =>
        cleanup({
          action: "save_decision",
          ttlDays: 90,
          decision: {
            essential: true,
            functional: false,
            analytics: "denied",
            marketing: "denied",
            legitimateInterestObjected: true
          }
        })
      );
    }

    shadow.appendChild(style);
    shadow.appendChild(card);

    const mount = () => {
      (document.body || document.documentElement).appendChild(host);
    };
    if (document.body || document.documentElement) {
      mount();
    } else {
      document.addEventListener("DOMContentLoaded", mount, { once: true });
    }
  });
}
