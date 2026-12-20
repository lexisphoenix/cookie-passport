(function () {
  var cfg = window.EUCP_WP_CONFIG;
  if (!cfg || !window.EUConsentPassportSDK) return;

  // 1. Set EU-compliant Google Consent Mode v2 defaults before negotiation
  if (cfg.gcmDefaultDenied) {
    window.dataLayer = window.dataLayer || [];
    function gtag() {
      window.dataLayer.push(arguments);
    }
    window.gtag = window.gtag || gtag;
    window.gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
      functionality_storage: "denied",
      personalization_storage: "denied",
      security_storage: "granted",
      wait_for_update: 500
    });
  }

  function syncWpConsentApi(decision) {
    if (typeof window.wp_set_consent !== "function") return;
    window.wp_set_consent("functional", decision.functional ? "allow" : "deny");
    window.wp_set_consent("preferences", decision.functional ? "allow" : "deny");
    window.wp_set_consent(
      "statistics",
      decision.analytics !== "denied" ? "allow" : "deny"
    );
    window.wp_set_consent(
      "statistics-anonymous",
      decision.analytics !== "denied" ? "allow" : "deny"
    );
    window.wp_set_consent(
      "marketing",
      decision.marketing === "personalized" ? "allow" : "deny"
    );
  }

  function renderLightweightFallbackBanner() {
    if (!cfg.enableFallbackBanner) return;
    if (localStorage.getItem("eucp_wp_fallback_v1") === cfg.policyVersion) return;

    var mount = function () {
      var bar = document.createElement("div");
      bar.id = "eucp-fallback-banner";
      bar.style.cssText =
        "position:fixed;bottom:16px;left:16px;right:16px;max-width:680px;margin:0 auto;z-index:999999;background:#0f172a;color:#f8fafc;padding:16px 20px;border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.22);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:13px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;";

      bar.innerHTML =
        '<div style="flex:1;min-width:220px;">' +
        '<strong>Preferencias de cookies</strong><br/>' +
        '<span style="opacity:.85;">Usamos cookies técnicas y analítica para mejorar este sitio. <a href="' +
        cfg.policyUrl +
        '" style="color:#93c5fd;text-decoration:underline;">Más info</a>.</span>' +
        "</div>" +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" data-act="deny" style="padding:8px 12px;border-radius:8px;border:1px solid #475569;background:transparent;color:#f8fafc;cursor:pointer;font-weight:600;">Solo esenciales</button>' +
        '<button type="button" data-act="analytics" style="padding:8px 12px;border-radius:8px;border:none;background:#0f766e;color:#fff;cursor:pointer;font-weight:600;">Solo analítica</button>' +
        '<button type="button" data-act="all" style="padding:8px 12px;border-radius:8px;border:none;background:#133a7c;color:#fff;cursor:pointer;font-weight:600;">Aceptar todo</button>' +
        "</div>";

      bar.addEventListener("click", function (ev) {
        var act = ev.target && ev.target.getAttribute && ev.target.getAttribute("data-act");
        if (!act) return;
        var decision = {
          essential: true,
          functional: act !== "deny",
          analytics: act === "deny" ? "denied" : act === "analytics" ? "first_party_only" : "granted",
          marketing: act === "all" ? "personalized" : "denied",
          legitimateInterestObjected: act !== "all"
        };
        if (window.EUConsentPassportSDK.applyGoogleConsentModeV2) {
          window.EUConsentPassportSDK.applyGoogleConsentModeV2({
            security_storage: "granted",
            functionality_storage: decision.functional ? "granted" : "denied",
            personalization_storage: decision.marketing === "personalized" ? "granted" : "denied",
            analytics_storage: decision.analytics !== "denied" ? "granted" : "denied",
            ad_storage: decision.marketing === "personalized" ? "granted" : "denied",
            ad_user_data: decision.marketing === "personalized" ? "granted" : "denied",
            ad_personalization: decision.marketing === "personalized" ? "granted" : "denied"
          });
        }
        syncWpConsentApi(decision);
        localStorage.setItem("eucp_wp_fallback_v1", cfg.policyVersion);
        bar.remove();
      });

      document.body.appendChild(bar);
    };

    if (document.body) mount();
    else document.addEventListener("DOMContentLoaded", mount, { once: true });
  }

  window.EUConsentPassportSDK.initConsentPassport({
    siteId: cfg.siteId,
    policyVersion: cfg.policyVersion,
    policyUrl: cfg.policyUrl,
    accessModel: cfg.accessModel,
    requestedPurposes: cfg.requestedPurposes,
    thirdPartyVendorCount: cfg.thirdPartyVendorCount,
    onConsentResolved: function (res) {
      if (res.decision) syncWpConsentApi(res.decision);
      window.dispatchEvent(new CustomEvent("eucp:wp:resolved", { detail: res }));

      if (cfg.receiptVaultUrl && res.receipt && navigator.sendBeacon) {
        try {
          navigator.sendBeacon(
            cfg.receiptVaultUrl,
            new Blob([JSON.stringify(res.receipt)], { type: "application/json" })
          );
        } catch (e) {
          // Non-blocking audit beacon
        }
      }
    },
    onFallbackToBanner: function (reason) {
      window.dispatchEvent(new CustomEvent("eucp:wp:fallback", { detail: { reason: reason } }));
      renderLightweightFallbackBanner();
    },
    onConsentRevoked: function () {
      localStorage.removeItem("eucp_wp_fallback_v1");
      renderLightweightFallbackBanner();
    }
  });
})();
