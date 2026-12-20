import { normalizeDomain, type ConsentReceipt } from "@eu-consent-passport/spec";
import type { ExtensionStateSnapshot } from "./messages.js";
import { STRINGS, loadLang, saveLang, type Lang } from "./i18n.js";
import {
  COOKIE_FREE_SEAL_SVG,
  ICON_BLOCK,
  ICON_BUBBLE,
  ICON_CHART,
  ICON_CHECK,
  ICON_LOCK,
  ICON_MEGAPHONE_OFF,
  ICON_REVOKE,
  ICON_SHIELD,
  ICON_SLIDERS,
  ICON_STAR,
  ICON_STAR_FILLED
} from "./icons.js";
import { buildSiteBuddyTip, humanPatternLabel } from "./buddy.js";

let currentLang: Lang = "en";
let activeTabId: number | undefined;
let activeSiteId = "";

const brandSeal = document.getElementById("brand-seal") as HTMLDivElement;
const openConfigBtn = document.getElementById("open-config") as HTMLButtonElement;
const siteHostEl = document.getElementById("site-host") as HTMLDivElement;
const siteBadgeEl = document.getElementById("site-badge") as HTMLSpanElement;
const siteChannelEl = document.getElementById("site-channel") as HTMLDivElement;
const buddyBubbleEl = document.getElementById("buddy-bubble") as HTMLDivElement;
const siteCatsEl = document.getElementById("site-cats") as HTMLDivElement;
const siteMetaEl = document.getElementById("site-meta") as HTMLDivElement;
const unconfiguredEl = document.getElementById("unconfigured-banner") as HTMLDivElement;
const btnTrust = document.getElementById("btn-trust") as HTMLButtonElement;
const btnRevoke = document.getElementById("btn-revoke") as HTMLButtonElement;
const ledgerList = document.getElementById("ledger-list") as HTMLDivElement;
const statTotal = document.getElementById("stat-total") as HTMLSpanElement;
const statBreakdown = document.getElementById("stat-breakdown") as HTMLSpanElement;

brandSeal.innerHTML = COOKIE_FREE_SEAL_SVG;

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(currentLang === "es" ? "es-ES" : "en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  } catch {
    return iso;
  }
}

function applyStaticLabels(): void {
  const t = STRINGS[currentLang];
  document.documentElement.lang = currentLang;
  document.getElementById("lbl-brand-title")!.textContent = t.brandTitle;
  document.getElementById("lbl-brand-tag")!.textContent = t.brandTag;
  document.getElementById("tab-site")!.textContent = t.tabSite;
  document.getElementById("tab-ledger")!.textContent = t.tabLedger;
  document.getElementById("lbl-unconf-title")!.textContent = t.unconfiguredTitle;
  document.getElementById("lbl-unconf-desc")!.textContent = t.unconfiguredDesc;
  document.getElementById("cta-onboarding")!.textContent = t.unconfiguredCta;
  openConfigBtn.innerHTML = `${ICON_SLIDERS}<span>${t.btnPatterns}</span>`;
  btnRevoke.innerHTML = `${ICON_REVOKE}<span>${t.btnRevoke}</span>`;

  const langSelect = document.getElementById("lang-select") as HTMLSelectElement | null;
  if (langSelect) langSelect.value = currentLang;
}

function renderCategories(receipt: ConsentReceipt): string {
  const t = STRINGS[currentLang];
  const d = receipt.decision;

  const analyticsCell =
    d.analytics === "granted"
      ? `<span class="cat-val ok">${ICON_CHECK} ${t.stateOn}</span>`
      : d.analytics === "first_party_only"
        ? `<span class="cat-val blue">${ICON_CHECK} ${t.stateFirstParty}</span>`
        : `<span class="cat-val off">${ICON_BLOCK} ${t.stateOff}</span>`;

  const marketingCell =
    d.marketing === "personalized"
      ? `<span class="cat-val gold">${ICON_CHECK} ${t.statePersonalized}</span>`
      : d.marketing === "contextual_only"
        ? `<span class="cat-val blue">${ICON_CHECK} ${t.stateContextual}</span>`
        : `<span class="cat-val off">${ICON_BLOCK} ${t.stateOff}</span>`;

  return `
    <div class="cat-cell"><span class="cat-head">${ICON_LOCK}<span>${t.catEssential}</span></span><span class="cat-val ok">${ICON_CHECK}<span>${t.stateOn}</span></span></div>
    <div class="cat-cell"><span class="cat-head">${ICON_SLIDERS}<span>${t.catFunctional}</span></span><span class="cat-val ${d.functional ? "ok" : "off"}">${d.functional ? ICON_CHECK : ICON_BLOCK}<span>${d.functional ? t.stateOn : t.stateOff}</span></span></div>
    <div class="cat-cell"><span class="cat-head">${ICON_CHART}<span>${t.catAnalytics}</span></span>${analyticsCell}</div>
    <div class="cat-cell"><span class="cat-head">${ICON_MEGAPHONE_OFF}<span>${t.catMarketing}</span></span>${marketingCell}</div>
  `;
}

function renderLedger(receipts: ConsentReceipt[]): void {
  const t = STRINGS[currentLang];
  ledgerList.innerHTML = "";
  if (receipts.length === 0) {
    ledgerList.innerHTML = `<div class="surface ledger-row muted">${t.ledgerEmpty}</div>`;
    return;
  }

  for (const r of receipts.slice(0, 30)) {
    const item = document.createElement("div");
    item.className = "surface ledger-row";
    const statusBadge = r.revokedAt
      ? `<span class="pill pill-danger">${t.statusRevoked}</span>`
      : r.source === "native_sdk"
        ? `<span class="pill pill-ok">${ICON_SHIELD}${t.statusNative}</span>`
        : `<span class="pill pill-blue">${t.statusCmp(r.cmpName ?? "CMP")}</span>`;

    item.innerHTML = `
      <div class="ledger-top">
        <strong>${r.siteId}</strong>
        ${statusBadge}
      </div>
      <div class="muted tabular">${formatDate(r.timestamp)} · ${r.thirdPartyVendorCount} ${t.vendorsUnit} · <span class="mono">${r.receiptId}</span></div>
    `;
    ledgerList.appendChild(item);
  }
}

async function refresh(): Promise<void> {
  const t = STRINGS[currentLang];
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id;
  activeSiteId = tab?.url && tab.url.startsWith("http") ? normalizeDomain(tab.url) : "";

  const state = (await chrome.runtime.sendMessage({
    type: "BG_GET_STATE",
    tabId: activeTabId,
    siteId: activeSiteId || undefined
  })) as ExtensionStateSnapshot;

  unconfiguredEl.classList.toggle("hidden", state.passport.configured);
  siteHostEl.textContent = activeSiteId || t.browserTab;

  const isTrusted =
    Boolean(activeSiteId) &&
    state.passport.trust.trustedDomains.some((d) => normalizeDomain(d) === activeSiteId);
  btnTrust.innerHTML = `${isTrusted ? ICON_STAR_FILLED : ICON_STAR}<span>${isTrusted ? t.btnTrustRemove : t.btnTrustAdd}</span>`;
  btnTrust.disabled = !activeSiteId;

  const receipt = state.activeReceipt;
  if (receipt) {
    const isCookieFree = receipt.decision.marketing === "denied";
    siteBadgeEl.className = isCookieFree ? "pill pill-ok" : "pill pill-gold";
    siteBadgeEl.innerHTML = `${ICON_SHIELD}${isCookieFree ? "Cookie-Free" : t.stateContextual}`;
    siteChannelEl.textContent =
      receipt.source === "native_sdk"
        ? t.channelNative
        : t.channelCmp(receipt.cmpName ?? "CMP");

    const tip = buildSiteBuddyTip(receipt, currentLang);
    buddyBubbleEl.className = `buddy-bubble ${tip.tone}`;
    buddyBubbleEl.innerHTML = `<span class="buddy-ico">${ICON_BUBBLE}</span><span>${tip.text}</span>`;

    siteCatsEl.innerHTML = renderCategories(receipt);
    siteCatsEl.classList.remove("hidden");

    siteMetaEl.innerHTML = `
      <div>${t.metaVendors}<strong>${receipt.thirdPartyVendorCount.toLocaleString(currentLang === "es" ? "es-ES" : "en-US")}</strong></div>
      <div>${t.metaValidUntil}<strong>${formatDate(receipt.expiresAt)}</strong></div>
      <div>${t.metaPattern}<strong>${humanPatternLabel(receipt.matchedPattern, currentLang)}</strong></div>
      <div>${t.metaReceipt}<strong class="mono">${receipt.receiptId.slice(0, 14)}…</strong></div>
    `;
    siteMetaEl.classList.remove("hidden");
    btnRevoke.classList.remove("hidden");
  } else {
    siteBadgeEl.className = "pill pill-muted";
    siteBadgeEl.textContent = "Sec-GPC";
    siteChannelEl.textContent = activeSiteId ? t.channelPassive : t.channelOpenSite;
    buddyBubbleEl.classList.add("hidden");
    siteCatsEl.classList.add("hidden");
    siteMetaEl.classList.add("hidden");
    btnRevoke.classList.add("hidden");
  }

  statTotal.textContent = t.statsTotal(state.stats.totalNegotiations);
  statBreakdown.textContent = t.statsSplit(state.stats.nativeSdkCount, state.stats.cmpBridgeCount);
  renderLedger(state.receipts);
}

document.getElementById("lang-select")?.addEventListener("change", async (e) => {
  const next = (e.target as HTMLSelectElement).value as Lang;
  if (next === currentLang) return;
  currentLang = next;
  await saveLang(next);
  applyStaticLabels();
  await refresh();
});

document.querySelectorAll<HTMLButtonElement>(".tab").forEach((tabBtn) => {
  tabBtn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    tabBtn.classList.add("active");
    const target = tabBtn.dataset.tab;
    document.getElementById("panel-site")!.classList.toggle("hidden", target !== "site");
    document.getElementById("panel-ledger")!.classList.toggle("hidden", target !== "ledger");
  });
});

openConfigBtn.addEventListener("click", () => {
  void chrome.runtime.sendMessage({ type: "BG_OPEN_ONBOARDING" });
});

document.getElementById("cta-onboarding")!.addEventListener("click", () => {
  void chrome.runtime.sendMessage({ type: "BG_OPEN_ONBOARDING" });
});

btnTrust.addEventListener("click", async () => {
  if (!activeSiteId) return;
  await chrome.runtime.sendMessage({
    type: "BG_TOGGLE_TRUSTED_DOMAIN",
    siteId: activeSiteId
  });
  await refresh();
});

btnRevoke.addEventListener("click", async () => {
  if (!activeSiteId) return;
  await chrome.runtime.sendMessage({
    type: "BG_REVOKE_DOMAIN",
    siteId: activeSiteId,
    tabId: activeTabId
  });
  await refresh();
});

void (async () => {
  currentLang = await loadLang();
  applyStaticLabels();
  await refresh();
})();
