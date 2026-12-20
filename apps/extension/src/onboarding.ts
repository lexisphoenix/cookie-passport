import {
  PASSPORT_PRESETS,
  normalizeDomain,
  type AnalyticsPreference,
  type ExceedVendorAction,
  type LegitimateInterestPolicy,
  type MarketingPreference,
  type PresetId,
  type UserPassport,
  type ValueExchangePolicy
} from "@eu-consent-passport/spec";
import {
  decryptPassportBundle,
  encryptPassportBundle,
  type EncryptedPassportBundle
} from "@eu-consent-passport/engine";
import type { ExtensionStateSnapshot } from "./messages.js";
import { STRINGS, loadLang, saveLang, type Lang } from "./i18n.js";
import {
  COOKIE_FREE_SEAL_LG,
  ICON_BUBBLE,
  ICON_CHART,
  ICON_CLOCK,
  ICON_KEY,
  ICON_MEGAPHONE_OFF,
  ICON_NEWSPAPER,
  ICON_SCALE,
  ICON_SHIELD,
  ICON_SLIDERS,
  ICON_STAR,
  ICON_USERS
} from "./icons.js";
import { buildOnboardingBuddyTips } from "./buddy.js";

let currentLang: Lang = "en";
let currentPassport: UserPassport = structuredClone(PASSPORT_PRESETS.balanced);

const p1Functional = document.getElementById("p1-functional") as HTMLSelectElement;
const p1Analytics = document.getElementById("p1-analytics") as HTMLSelectElement;
const p1Marketing = document.getElementById("p1-marketing") as HTMLSelectElement;
const p1Li = document.getElementById("p1-li") as HTMLSelectElement;
const p2Ttl = document.getElementById("p2-ttl") as HTMLSelectElement;
const p3Cap = document.getElementById("p3-cap") as HTMLSelectElement;
const p3Exceed = document.getElementById("p3-exceed") as HTMLSelectElement;
const p3Input = document.getElementById("p3-domain-input") as HTMLInputElement;
const p3Add = document.getElementById("p3-add-domain") as HTMLButtonElement;
const p3List = document.getElementById("p3-trusted-list") as HTMLDivElement;
const saveBtn = document.getElementById("save-btn") as HTMLButtonElement;
const saveStatus = document.getElementById("save-status") as HTMLDivElement;
const syncPass = document.getElementById("sync-passphrase") as HTMLInputElement;
const syncExportBtn = document.getElementById("sync-export") as HTMLButtonElement;
const syncImportFile = document.getElementById("sync-import-file") as HTMLInputElement;
const syncMsg = document.getElementById("sync-msg") as HTMLSpanElement;

document.getElementById("ob-seal")!.innerHTML = COOKIE_FREE_SEAL_LG;

const ICON_MAP: Record<string, string> = {
  sliders: ICON_SLIDERS,
  chart: ICON_CHART,
  ads: ICON_MEGAPHONE_OFF,
  scale: ICON_SCALE,
  news: ICON_NEWSPAPER,
  clock: ICON_CLOCK,
  users: ICON_USERS,
  shield: ICON_SHIELD,
  star: ICON_STAR,
  key: ICON_KEY
};
document.querySelectorAll<HTMLElement>("[data-ico]").forEach((el) => {
  const key = el.dataset.ico ?? "";
  if (ICON_MAP[key]) el.innerHTML = ICON_MAP[key];
});

function setOptions(select: HTMLSelectElement, opts: Array<[string, string]>): void {
  select.innerHTML = opts
    .map(([v, label]) => `<option value="${v}">${label}</option>`)
    .join("");
}

function applyLanguage(): void {
  const t = STRINGS[currentLang];
  document.documentElement.lang = currentLang;
  document.getElementById("ob-brand-title")!.textContent = t.brandTitle;
  document.getElementById("ob-brand-tag")!.textContent = t.brandTag;
  document.getElementById("ob-title")!.textContent = t.obTitle;
  document.getElementById("ob-subtitle")!.textContent = t.obSubtitle;

  document.getElementById("preset-balanced-name")!.textContent = t.presetBalancedName;
  document.getElementById("preset-balanced-badge")!.textContent = t.presetBalancedBadge;
  document.getElementById("preset-balanced-desc")!.textContent = t.presetBalancedDesc;
  document.getElementById("preset-strict-name")!.textContent = t.presetStrictName;
  document.getElementById("preset-strict-desc")!.textContent = t.presetStrictDesc;
  document.getElementById("preset-open-name")!.textContent = t.presetOpenName;
  document.getElementById("preset-open-desc")!.textContent = t.presetOpenDesc;

  document.getElementById("p1-title")!.textContent = t.p1Title;
  document.getElementById("p1-desc")!.textContent = t.p1Desc;
  document.getElementById("p1-func-lbl")!.textContent = t.p1Functional;
  document.getElementById("p1-func-help")!.textContent = t.p1FunctionalHelp;
  document.getElementById("p1-ana-lbl")!.textContent = t.p1Analytics;
  document.getElementById("p1-ana-help")!.textContent = t.p1AnalyticsHelp;
  document.getElementById("p1-mkt-lbl")!.textContent = t.p1Marketing;
  document.getElementById("p1-mkt-help")!.textContent = t.p1MarketingHelp;
  document.getElementById("p1-li-lbl")!.textContent = t.p1Li;
  document.getElementById("p1-li-help")!.textContent = t.p1LiHelp;

  setOptions(p1Functional, [
    ["true", t.optAllowRec],
    ["false", t.optDeny]
  ]);
  setOptions(p1Analytics, [
    ["first_party_only", t.optFirstParty],
    ["grant", t.optGrantAll],
    ["deny", t.optDenyAnalytics]
  ]);
  setOptions(p1Marketing, [
    ["deny", t.optDenyAds],
    ["contextual_only", t.optContextualAds],
    ["grant", t.optGrantAds]
  ]);
  setOptions(p1Li, [
    ["object", t.optLiObject],
    ["analytics_only", t.optLiAnalytics],
    ["allow", t.optLiAllow]
  ]);

  document.getElementById("p2-title")!.textContent = t.p2Title;
  document.getElementById("p2-desc")!.textContent = t.p2Desc;
  document.getElementById("p2-ctx-t")!.textContent = t.p2ContextualTitle;
  document.getElementById("p2-ctx-d")!.textContent = t.p2ContextualDesc;
  document.getElementById("p2-acc-t")!.textContent = t.p2AcceptTitle;
  document.getElementById("p2-acc-d")!.textContent = t.p2AcceptDesc;
  document.getElementById("p2-rej-t")!.textContent = t.p2RejectTitle;
  document.getElementById("p2-rej-d")!.textContent = t.p2RejectDesc;
  document.getElementById("p2-ask-t")!.textContent = t.p2AskTitle;
  document.getElementById("p2-ask-d")!.textContent = t.p2AskDesc;
  document.getElementById("p2-ttl-lbl")!.textContent = t.p2Ttl;
  document.getElementById("p2-ttl-help")!.textContent = t.p2TtlHelp;

  setOptions(p2Ttl, [
    ["30", t.days(30)],
    ["60", t.days(60)],
    ["90", t.days(90)],
    ["180", t.days(180)]
  ]);

  document.getElementById("p3-title")!.textContent = t.p3Title;
  document.getElementById("p3-desc")!.textContent = t.p3Desc;
  document.getElementById("p3-cap-lbl")!.textContent = t.p3Cap;
  document.getElementById("p3-cap-help")!.textContent = t.p3CapHelp;
  document.getElementById("p3-exc-lbl")!.textContent = t.p3Exceed;
  document.getElementById("p3-exc-help")!.textContent = t.p3ExceedHelp;
  document.getElementById("p3-trust-lbl")!.textContent = t.p3Trusted;
  document.getElementById("p3-trust-help")!.textContent = t.p3TrustedHelp;
  p3Input.placeholder = t.p3Placeholder;
  p3Add.textContent = t.p3Add;

  setOptions(p3Cap, [
    ["10", t.capOpt(10)],
    ["20", t.capOpt(20)],
    ["50", t.capOpt(50)],
    ["unlimited", t.capUnlimited]
  ]);
  setOptions(p3Exceed, [
    ["ask_once", t.exceedAsk],
    ["restrict_to_essential", t.exceedRestrict]
  ]);

  document.getElementById("sync-title")!.textContent = t.syncTitle;
  document.getElementById("sync-desc")!.textContent = t.syncDesc;
  document.getElementById("sync-pass-lbl")!.textContent = t.syncPass;
  document.getElementById("sync-pass-help")!.textContent = t.syncPassHelp;
  syncPass.placeholder = t.syncPassPlaceholder;
  syncExportBtn.textContent = t.syncExport;
  document.getElementById("sync-import-lbl")!.textContent = t.syncImport;

  saveBtn.innerHTML = `${ICON_SHIELD}<span>${t.saveBtn}</span>`;
  saveStatus.textContent = currentPassport.configured ? t.saveActive : t.saveReady;

  document.querySelectorAll<HTMLButtonElement>(".lang-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.lang === currentLang);
  });

  renderPassport(currentPassport);
}

function renderPassport(p: UserPassport): void {
  const t = STRINGS[currentLang];
  p1Functional.value = String(p.standard.functional);
  p1Analytics.value = p.standard.analytics;
  p1Marketing.value = p.standard.marketing;
  p1Li.value = p.standard.legitimateInterest;
  p2Ttl.value = String(p.valueExchange.consentTtlDays);
  p3Cap.value = p.trust.maxThirdPartyVendors === null ? "unlimited" : String(p.trust.maxThirdPartyVendors);
  p3Exceed.value = p.trust.exceedVendorAction;

  document.querySelectorAll<HTMLButtonElement>(".preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === p.presetId);
  });

  document.querySelectorAll<HTMLLabelElement>(".radio-card").forEach((card) => {
    const input = card.querySelector("input") as HTMLInputElement;
    const match = input.value === p.valueExchange.policy;
    input.checked = match;
    card.classList.toggle("selected", match);
  });

  const tips = buildOnboardingBuddyTips(p, currentLang);
  const p1Buddy = document.getElementById("p1-buddy");
  const p2Buddy = document.getElementById("p2-buddy");
  const p3Buddy = document.getElementById("p3-buddy");
  if (p1Buddy) p1Buddy.innerHTML = `<span class="note-ico">${ICON_BUBBLE}</span><span>${tips.p1}</span>`;
  if (p2Buddy) p2Buddy.innerHTML = `<span class="note-ico">${ICON_BUBBLE}</span><span>${tips.p2}</span>`;
  if (p3Buddy) p3Buddy.innerHTML = `<span class="note-ico">${ICON_BUBBLE}</span><span>${tips.p3}</span>`;

  p3List.innerHTML = "";
  if (p.trust.trustedDomains.length === 0) {
    const empty = document.createElement("span");
    empty.className = "field-help";
    empty.textContent = t.p3Empty;
    p3List.appendChild(empty);
  } else {
    for (const domain of p.trust.trustedDomains) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = domain;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.textContent = "×";
      rm.setAttribute("aria-label", `Remove ${domain}`);
      rm.addEventListener("click", () => {
        currentPassport.trust.trustedDomains = currentPassport.trust.trustedDomains.filter(
          (d) => d !== domain
        );
        renderPassport(currentPassport);
      });
      chip.appendChild(rm);
      p3List.appendChild(chip);
    }
  }
}

function readFormIntoPassport(markCustom = true): void {
  const checkedPolicy = document.querySelector<HTMLInputElement>(
    'input[name="p2-policy"]:checked'
  )?.value as ValueExchangePolicy | undefined;

  currentPassport = {
    ...currentPassport,
    presetId: markCustom ? "custom" : currentPassport.presetId,
    standard: {
      ...currentPassport.standard,
      functional: p1Functional.value === "true",
      analytics: p1Analytics.value as AnalyticsPreference,
      marketing: p1Marketing.value as MarketingPreference,
      legitimateInterest: p1Li.value as LegitimateInterestPolicy
    },
    valueExchange: {
      policy: checkedPolicy ?? currentPassport.valueExchange.policy,
      consentTtlDays: Number(p2Ttl.value) || 60
    },
    trust: {
      ...currentPassport.trust,
      maxThirdPartyVendors: p3Cap.value === "unlimited" ? null : Number(p3Cap.value),
      exceedVendorAction: p3Exceed.value as ExceedVendorAction
    }
  };
}

document.querySelectorAll<HTMLButtonElement>(".lang-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const next = btn.dataset.lang as Lang;
    if (next === currentLang) return;
    currentLang = next;
    await saveLang(next);
    applyLanguage();
  });
});

document.querySelectorAll<HTMLButtonElement>(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.preset as Exclude<PresetId, "custom">;
    const preset = structuredClone(PASSPORT_PRESETS[id]);
    preset.trust.trustedDomains = [...currentPassport.trust.trustedDomains];
    preset.trust.domainOverrides = { ...currentPassport.trust.domainOverrides };
    currentPassport = preset;
    renderPassport(currentPassport);
  });
});

[p1Functional, p1Analytics, p1Marketing, p1Li, p2Ttl, p3Cap, p3Exceed].forEach((el) => {
  el.addEventListener("change", () => {
    readFormIntoPassport(true);
    renderPassport(currentPassport);
  });
});

document.querySelectorAll<HTMLInputElement>('input[name="p2-policy"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    readFormIntoPassport(true);
    renderPassport(currentPassport);
  });
});

p3Add.addEventListener("click", () => {
  const raw = p3Input.value.trim();
  if (!raw) return;
  const domain = normalizeDomain(raw);
  if (!currentPassport.trust.trustedDomains.includes(domain)) {
    currentPassport.trust.trustedDomains.push(domain);
  }
  p3Input.value = "";
  renderPassport(currentPassport);
});

saveBtn.addEventListener("click", async () => {
  readFormIntoPassport(currentPassport.presetId === "custom");
  currentPassport.configured = true;
  await chrome.runtime.sendMessage({
    type: "BG_SAVE_PASSPORT",
    passport: currentPassport
  });
  saveStatus.innerHTML = `<span class="pill pill-ok">${ICON_SHIELD}${STRINGS[currentLang].saveDone}</span>`;
});

syncExportBtn.addEventListener("click", async () => {
  const t = STRINGS[currentLang];
  const pass = syncPass.value.trim();
  if (pass.length < 6) {
    syncMsg.textContent = t.syncErrShort;
    return;
  }
  readFormIntoPassport(currentPassport.presetId === "custom");
  const bundle = await encryptPassportBundle(currentPassport, pass);
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "eu-consent-passport.encrypted.json";
  a.click();
  URL.revokeObjectURL(url);
  syncMsg.textContent = t.syncExported;
});

syncImportFile.addEventListener("change", async () => {
  const t = STRINGS[currentLang];
  const file = syncImportFile.files?.[0];
  if (!file) return;
  const pass = syncPass.value.trim();
  if (pass.length < 6) {
    syncMsg.textContent = t.syncErrShort;
    syncImportFile.value = "";
    return;
  }
  try {
    const raw = JSON.parse(await file.text()) as EncryptedPassportBundle;
    const restored = await decryptPassportBundle(raw, pass);
    currentPassport = restored;
    renderPassport(currentPassport);
    await chrome.runtime.sendMessage({
      type: "BG_SAVE_PASSPORT",
      passport: currentPassport
    });
    syncMsg.textContent = t.syncImported;
  } catch {
    syncMsg.textContent = t.syncErrImport;
  } finally {
    syncImportFile.value = "";
  }
});

void (async () => {
  currentLang = await loadLang();
  try {
    const state = (await chrome.runtime.sendMessage({
      type: "BG_GET_STATE"
    })) as ExtensionStateSnapshot;
    if (state?.passport) {
      currentPassport = state.passport;
    }
  } catch {
    // outside extension context
  }
  applyLanguage();
})();
