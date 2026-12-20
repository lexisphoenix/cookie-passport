import type { ConsentReceipt, UserPassport } from "@eu-consent-passport/spec";
import type { Lang } from "./i18n.js";

/**
 * Human-readable labels for matchedPattern (replaces raw slugs like "vendor_cap_restricted").
 */
export function humanPatternLabel(pattern: string, lang: Lang): string {
  const es = lang === "es";
  const fr = lang === "fr";
  const de = lang === "de";
  switch (pattern) {
    case "vendor_cap_restricted":
      return es ? "Protegido (límite terceros)" : fr ? "Protégé (seuil tiers)" : de ? "Geschützt (Vendor-Limit)" : "Protected (vendor cap)";
    case "value_exchange":
      return es ? "Acuerdo prensa / valor" : fr ? "Accord média" : de ? "Medien-Vereinbarung" : "Media agreement";
    case "trusted_domain":
      return es ? "Sitio de confianza" : fr ? "Site de confiance" : de ? "Vertrauenswürdig" : "Trusted site";
    case "domain_override":
      return es ? "Regla para este sitio" : fr ? "Règle dédiée" : de ? "Eigene Regel" : "Custom site rule";
    default:
      return es ? "Estándar UE" : fr ? "Standard UE" : de ? "EU-Standard" : "EU Standard";
  }
}

/**
 * Generates the warm, plain-language "Cookie Buddy" speech bubble explaining
 * what actually happened on this website — no legalese, like a friend watching your back.
 */
export function buildSiteBuddyTip(receipt: ConsentReceipt, lang: Lang): { tone: "ok" | "warn" | "info"; text: string } {
  const v = receipt.thirdPartyVendorCount;
  const d = receipt.decision;
  const es = lang === "es";

  if (receipt.matchedPattern === "vendor_cap_restricted" && v > 50) {
    return {
      tone: "warn",
      text: es
        ? `Ojo aquí: ${receipt.siteId} quería compartir datos con ${v.toLocaleString("es-ES")} empresas. Como supera tu límite, bloqueamos toda la publicidad y dejamos solo lo básico.`
        : `Heads up: ${receipt.siteId} wanted to share data with ${v.toLocaleString("en-US")} companies. Since that's over your cap, we blocked all ad tracking and kept only the basics.`
    };
  }

  if (d.marketing === "personalized") {
    return {
      tone: "warn",
      text: es
        ? `Aceptaste publicidad en ${receipt.siteId} para entrar sin muro de pago (con ${v} socios). Si cambias de idea, puedes revocarlo en 1 clic aquí abajo.`
        : `You allowed ads on ${receipt.siteId} to read without a paywall (${v} vendors). Changed your mind? Hit revoke below in 1 click.`
    };
  }

  if (d.marketing === "contextual_only") {
    return {
      tone: "info",
      text: es
        ? `Buen trato: permitimos anuncios según el tema de la página para apoyar a ${receipt.siteId}, pero sin perfilarte ni seguirte por internet.`
        : `Fair deal: we allowed topic-based ads to support ${receipt.siteId}, without profiling or following you across the web.`
    };
  }

  if (d.analytics === "first_party_only") {
    return {
      tone: "ok",
      text: es
        ? `Todo limpio: bloqueamos anuncios y rastreadores de terceros (${v} declarados), pero dejamos analítica propia para que ${receipt.siteId} sepa qué mejorar.`
        : `All clean: we blocked ads and third-party trackers (${v} declared), while allowing basic 1st-party stats so ${receipt.siteId} can improve.`
    };
  }

  if (d.analytics === "denied") {
    return {
      tone: "ok",
      text: es
        ? `Modo blindado: ${receipt.siteId} solo tiene las cookies estrictamente técnicas para que la página funcione. Cero analítica y cero publicidad.`
        : `Shields up: ${receipt.siteId} only gets strictly essential cookies to make the page work. Zero analytics, zero ads.`
    };
  }

  return {
    tone: "info",
    text: es
      ? `Listo sin banners: ${receipt.siteId} recibió tus preferencias oficiales y un recibo RGPD válido.`
      : `Handled with zero banners: ${receipt.siteId} received your official rules and a valid GDPR receipt.`
  };
}

/**
 * Plain-language live explanation inside the 3-pattern configurator so users
 * immediately understand the real-world consequence of their choices.
 */
export function buildOnboardingBuddyTips(passport: UserPassport, lang: Lang): {
  p1: string;
  p2: string;
  p3: string;
} {
  const es = lang === "es";

  let p1: string;
  if (passport.standard.marketing === "grant") {
    p1 = es
      ? "Ojo: al permitir publicidad personalizada, las tiendas y webs podrán seguirte entre sitios para mostrarte anuncios a medida."
      : "Heads up: allowing personalized ads lets shops and sites follow your browsing across the web to build an ad profile.";
  } else if (passport.standard.analytics === "first_party_only") {
    p1 = es
      ? "Buen equilibrio: la web sabe cuánta gente entra y qué botones fallan (sin vender tus datos), y tú navegas sin anuncios rastreadores."
      : "Sweet spot: sites get clean stats on what works (without selling your data), and you stay free of ad trackers.";
  } else if (passport.standard.analytics === "deny") {
    p1 = es
      ? "Privacidad máxima: ninguna web de acceso libre podrá medir tu visita ni mostrarte anuncios personalizados."
      : "Maximum privacy: free websites won't track your visit or serve personalized ads — strictly essential cookies only.";
  } else {
    p1 = es
      ? "Compartes analítica completa con las webs que visitas, manteniendo bloqueada la publicidad personalizada."
      : "You share full analytics to help websites measure traffic while keeping personalized ad profiling blocked.";
  }

  let p2: string;
  switch (passport.valueExchange.policy) {
    case "accept_for_free_access":
      p2 = es
        ? "En cristiano: podrás entrar en periódicos como El Mundo, ABC o 20minutos sin ver el muro de pago, aceptando sus anuncios durante el plazo elegido. Revocable en 1 clic."
        : "Plain and simple: news sites with Consent-or-Pay walls open automatically for free in exchange for ads during your chosen duration. Revocable in 1 click.";
      break;
    case "contextual_for_free_access":
      p2 = es
        ? "Tercera vía UE: si un medio ofrece anuncios contextuales (sin espiarte), los aceptamos. Ojo: si un diario solo da a elegir «Aceptar todo o pagar» (como ABC o 20minutos), te dejará ver su aviso para que decidas tú."
        : "EU third way: if a publisher offers topic-based ads without tracking, we accept. Heads up: strict Accept-or-Pay walls (like ABC or Spiegel) will still show their choice unless you pick «Accept to read free».";
      break;
    case "reject_and_show_alternatives":
      p2 = es
        ? "Firme contra el rastreo: rechazamos cookies publicitarias en prensa y te mostramos directamente la opción de suscripción o pase del medio."
        : "Firm on privacy: we decline ad cookies on press sites and let you view their paid subscription option cleanly.";
      break;
    default:
      p2 = es
        ? "Tú decides medio a medio: la primera vez que entres en un diario te sacamos una mini-barra clara sin trucos y recordamos tu elección."
        : "You decide publisher by publisher: the first time you visit a paper, we show one clean bar with zero dark patterns and remember your choice.";
  }

  let p3: string;
  if (passport.trust.maxThirdPartyVendors === null) {
    p3 = es
      ? "Cuidado: algunas webs europeas meten más de 900 empresas publicitarias. Sin límite de terceros, no saltará ninguna alerta automática."
      : "Watch out: some European sites bundle 900+ ad partners. Without a vendor cap, your Passport won't step in automatically on them.";
  } else {
    p3 = es
      ? `Red de seguridad activa: si una web libre intenta colar más de ${passport.trust.maxThirdPartyVendors} empresas externas (como muchos portales con 800+ socios), intervenimos por ti.`
      : `Safety net on: if a free site tries to load more than ${passport.trust.maxThirdPartyVendors} third-party companies (many bundle 800+), we step in for you.`;
  }

  return { p1, p2, p3 };
}
