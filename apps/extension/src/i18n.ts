export type Lang = "en" | "es" | "fr" | "de" | "it" | "pt";

export const SUPPORTED_LANGS: Array<{ code: Lang; label: string }> = [
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
  { code: "fr", label: "FR" },
  { code: "de", label: "DE" },
  { code: "it", label: "IT" },
  { code: "pt", label: "PT" }
];

const LANG_KEY = "eucp_lang_v1";

export function detectDefaultLang(): Lang {
  const nav =
    typeof navigator !== "undefined" ? (navigator.language || "").toLowerCase() : "en";
  const prefix = nav.slice(0, 2);
  if (
    prefix === "es" ||
    prefix === "fr" ||
    prefix === "de" ||
    prefix === "it" ||
    prefix === "pt"
  ) {
    return prefix;
  }
  return "en";
}

export async function loadLang(): Promise<Lang> {
  try {
    const res = await chrome.storage.local.get([LANG_KEY]);
    const saved = res[LANG_KEY];
    if (
      saved === "en" ||
      saved === "es" ||
      saved === "fr" ||
      saved === "de" ||
      saved === "it" ||
      saved === "pt"
    ) {
      return saved;
    }
  } catch {
    // outside extension context
  }
  return detectDefaultLang();
}

export async function saveLang(lang: Lang): Promise<void> {
  try {
    await chrome.storage.local.set({ [LANG_KEY]: lang });
  } catch {
    // outside extension context
  }
}

export interface TranslationPack {
  brandTitle: string;
  brandTag: string;
  tabSite: string;
  tabLedger: string;
  btnPatterns: string;
  unconfiguredTitle: string;
  unconfiguredDesc: string;
  unconfiguredCta: string;
  browserTab: string;
  channelNative: string;
  channelCmp: (name: string) => string;
  channelPassive: string;
  channelOpenSite: string;
  catEssential: string;
  catFunctional: string;
  catAnalytics: string;
  catMarketing: string;
  stateOn: string;
  stateOff: string;
  stateFirstParty: string;
  stateContextual: string;
  statePersonalized: string;
  metaVendors: string;
  metaValidUntil: string;
  metaPattern: string;
  metaReceipt: string;
  btnTrustAdd: string;
  btnTrustRemove: string;
  btnRevoke: string;
  ledgerEmpty: string;
  statusRevoked: string;
  statusNative: string;
  statusCmp: (name: string) => string;
  statsTotal: (n: number) => string;
  statsSplit: (sdk: number, cmp: number) => string;
  vendorsUnit: string;
  obTitle: string;
  obSubtitle: string;
  presetBalancedName: string;
  presetBalancedBadge: string;
  presetBalancedDesc: string;
  presetStrictName: string;
  presetStrictDesc: string;
  presetOpenName: string;
  presetOpenDesc: string;
  p1Title: string;
  p1Desc: string;
  p1Functional: string;
  p1FunctionalHelp: string;
  p1Analytics: string;
  p1AnalyticsHelp: string;
  p1Marketing: string;
  p1MarketingHelp: string;
  p1Li: string;
  p1LiHelp: string;
  optAllowRec: string;
  optDeny: string;
  optFirstParty: string;
  optGrantAll: string;
  optDenyAnalytics: string;
  optDenyAds: string;
  optContextualAds: string;
  optGrantAds: string;
  optLiObject: string;
  optLiAnalytics: string;
  optLiAllow: string;
  p2Title: string;
  p2Desc: string;
  p2Note: string;
  p2ContextualTitle: string;
  p2ContextualDesc: string;
  p2AcceptTitle: string;
  p2AcceptDesc: string;
  p2RejectTitle: string;
  p2RejectDesc: string;
  p2AskTitle: string;
  p2AskDesc: string;
  p2Ttl: string;
  p2TtlHelp: string;
  days: (n: number) => string;
  p3Title: string;
  p3Desc: string;
  p3Cap: string;
  p3CapHelp: string;
  capOpt: (n: number) => string;
  capUnlimited: string;
  p3Exceed: string;
  p3ExceedHelp: string;
  exceedAsk: string;
  exceedRestrict: string;
  p3Trusted: string;
  p3TrustedHelp: string;
  p3Placeholder: string;
  p3Add: string;
  p3Empty: string;
  syncTitle: string;
  syncDesc: string;
  syncPass: string;
  syncPassHelp: string;
  syncPassPlaceholder: string;
  syncExport: string;
  syncImport: string;
  syncErrShort: string;
  syncExported: string;
  syncErrImport: string;
  syncImported: string;
  saveReady: string;
  saveActive: string;
  saveDone: string;
  saveBtn: string;
}

const EN: TranslationPack = {
  brandTitle: "EU Consent Passport",
  brandTag: "Cookie-Free Control",
  tabSite: "This site",
  tabLedger: "GDPR Receipts",
  btnPatterns: "3 Rules",
  unconfiguredTitle: "Set up your Cookie-Free Passport",
  unconfiguredDesc: "GDPR requires your explicit choice. Set your 3 EU rules once in under 60 seconds.",
  unconfiguredCta: "Configure my Passport",
  browserTab: "Browser tab",
  channelNative: "Resolved via Open Standard SDK — 0 banners shown",
  channelCmp: (name) => `Resolved via official ${name} API — 0 fake clicks`,
  channelPassive: "No standard CMP detected on this page (passive mode, Sec-GPC active if set).",
  channelOpenSite: "Visit any website to inspect your live GDPR consent receipt.",
  catEssential: "Essential",
  catFunctional: "Functional",
  catAnalytics: "Analytics",
  catMarketing: "Ads",
  stateOn: "Allowed",
  stateOff: "Blocked",
  stateFirstParty: "1st-party only",
  stateContextual: "Contextual only",
  statePersonalized: "Personalized",
  metaVendors: "Declared vendors",
  metaValidUntil: "Valid until",
  metaPattern: "Applied rule",
  metaReceipt: "GDPR receipt",
  btnTrustAdd: "Trust this site",
  btnTrustRemove: "Trusted site (remove)",
  btnRevoke: "Revoke consent on this site (GDPR Art. 7.3)",
  ledgerEmpty: "No receipts recorded yet. Browse a compatible site to see your auditable GDPR receipts.",
  statusRevoked: "Revoked",
  statusNative: "Open SDK",
  statusCmp: (name) => `CMP: ${name}`,
  statsTotal: (n) => `${n} negotiations`,
  statsSplit: (sdk, cmp) => `SDK: ${sdk} · CMP: ${cmp}`,
  vendorsUnit: "vendors",
  obTitle: "Browse Cookie-Free on your own terms",
  obSubtitle: "Set your 3 European consent rules once. Your browser hands sites an honest, auditable GDPR decision — no repetitive popups, no fake clicks.",
  presetBalancedName: "Cookie-Free Balanced",
  presetBalancedBadge: "Recommended",
  presetBalancedDesc: "Supports sites with 1st-party analytics, blocks ad profiling. Contextual ads on press.",
  presetStrictName: "Strict Cookie-Free",
  presetStrictDesc: "Essentials and functional cookies only. Blocks analytics, ads, and legitimate interest.",
  presetOpenName: "Open Access",
  presetOpenDesc: "Allows analytics and accepts press paywalls honestly so articles open immediately.",
  p1Title: "Standard EU websites (free access)",
  p1Desc: "E-commerce, SaaS, blogs and institutions. Essential technical cookies stay enabled per ePrivacy.",
  p1Functional: "Preferences & functionality",
  p1FunctionalHelp: "Language, shopping cart, media players and layout settings.",
  p1Analytics: "Analytics & site measurement",
  p1AnalyticsHelp: "Helps sites improve with clean metrics without ad tracking.",
  p1Marketing: "Advertising & profiling",
  p1MarketingHelp: "Personalized or contextual ads on free-access websites.",
  p1Li: "Legitimate interest (GDPR Art. 21.5)",
  p1LiHelp: "Automated objection to legitimate interest processing.",
  optAllowRec: "Allow (recommended)",
  optDeny: "Block",
  optFirstParty: "1st-party analytics only",
  optGrantAll: "Allow full analytics",
  optDenyAnalytics: "Block analytics",
  optDenyAds: "Block all ads",
  optContextualAds: "Contextual ads only (no profiling)",
  optGrantAds: "Allow personalized ads",
  optLiObject: "Always object",
  optLiAnalytics: "Allow for analytics only",
  optLiAllow: "Allow",
  p2Title: "Consent-or-Pay press & digital media",
  p2Desc: "Honest bilateral agreement aligned with EDPB Opinion 08/2024.",
  p2Note: "Note: Strict Consent-or-Pay publishers (e.g. ABC, 20minutos, Le Monde, Spiegel) do not offer a contextual-only tier yet. Choose «Accept ads to read free» if you want those walls dismissed automatically.",
  p2ContextualTitle: "Contextual ads only (EU third way)",
  p2ContextualDesc: "Accepts topic-based ads without cross-site profiling when offered.",
  p2AcceptTitle: "Accept ads to read free (time-limited)",
  p2AcceptDesc: "Grants real advertising consent for a fixed duration so free journalism opens cleanly.",
  p2RejectTitle: "Reject ads & view subscription",
  p2RejectDesc: "Declines ad cookies and displays the publisher's payment or subscription option.",
  p2AskTitle: "Ask me once per publisher",
  p2AskDesc: "Shows one clean, dark-pattern-free bar the first time you visit each publisher.",
  p2Ttl: "Consent duration on media sites",
  p2TtlHelp: "Passport automatically re-evaluates after this period.",
  days: (n) => `${n} days`,
  p3Title: "Trust boundaries & third-party vendor cap",
  p3Desc: "Separate a clean site using 4 tools from an AdTech network sharing data with 800 vendors.",
  p3Cap: "Max declared third-party vendors",
  p3CapHelp: "Triggers your safety rule when a free site exceeds this threshold.",
  capOpt: (n) => `Up to ${n} vendors`,
  capUnlimited: "No limit",
  p3Exceed: "When a site exceeds the limit",
  p3ExceedHelp: "How your Passport responds on heavy third-party sites.",
  exceedAsk: "Ask me once with a clean bar",
  exceedRestrict: "Restrict to essentials + 1st-party analytics",
  p3Trusted: "Trusted domains",
  p3TrustedHelp: "Sites where you explicitly authorize full functionality and analytics.",
  p3Placeholder: "e.g. myshop.eu",
  p3Add: "Add",
  p3Empty: "No trusted domains yet (you can also toggle any site in 1 click from the toolbar icon).",
  syncTitle: "Zero-server encrypted sync (Desktop ↔ iOS ↔ Android)",
  syncDesc: "Export an AES-256-GCM encrypted Passport file for Firefox/Edge Android or another browser. Apple devices sync automatically via iCloud.",
  syncPass: "Encryption passphrase (min. 6 chars)",
  syncPassHelp: "Only you know this key; your rules are never stored in plain text.",
  syncPassPlaceholder: "Secret sync passphrase",
  syncExport: "Export encrypted Passport",
  syncImport: "Import encrypted file",
  syncErrShort: "Enter a passphrase of at least 6 characters.",
  syncExported: "Encrypted Passport file downloaded.",
  syncErrImport: "Could not decrypt: check your passphrase or file.",
  syncImported: "Passport imported and activated.",
  saveReady: "Ready to activate your Cookie-Free EU Passport in this browser.",
  saveActive: "Passport active — changes apply immediately on new visits.",
  saveDone: "Passport saved and active. You are ready to browse Cookie-Free.",
  saveBtn: "Save & activate Passport"
};

const ES: TranslationPack = {
  brandTitle: "EU Consent Passport",
  brandTag: "Control Cookie-Free",
  tabSite: "Este sitio",
  tabLedger: "Recibos RGPD",
  btnPatterns: "3 Patrones",
  unconfiguredTitle: "Activa tu Pasaporte Cookie-Free",
  unconfiguredDesc: "El RGPD requiere tu elección explícita. Configura tus 3 reglas UE una vez en menos de 60 segundos.",
  unconfiguredCta: "Configurar mi Pasaporte",
  browserTab: "Pestaña del navegador",
  channelNative: "Resuelto vía Estándar Abierto SDK — 0 banners mostrados",
  channelCmp: (name) => `Resuelto vía API oficial de ${name} — 0 clics falsos`,
  channelPassive: "Sin CMP estándar detectado en esta página (modo pasivo, Sec-GPC activo si procede).",
  channelOpenSite: "Abre cualquier sitio web para ver tu recibo de consentimiento RGPD.",
  catEssential: "Esenciales",
  catFunctional: "Funcionalidad",
  catAnalytics: "Analítica",
  catMarketing: "Publicidad",
  stateOn: "Permitidas",
  stateOff: "Bloqueadas",
  stateFirstParty: "Solo propia",
  stateContextual: "Solo contextual",
  statePersonalized: "Personalizada",
  metaVendors: "Terceros declarados",
  metaValidUntil: "Vigencia hasta",
  metaPattern: "Regla aplicada",
  metaReceipt: "Recibo RGPD",
  btnTrustAdd: "Confiar en este sitio",
  btnTrustRemove: "Sitio de confianza (quitar)",
  btnRevoke: "Revocar consentimiento en este sitio (RGPD Art. 7.3)",
  ledgerEmpty: "Todavía no hay recibos registrados. Navega por una web compatible para ver tus recibos RGPD.",
  statusRevoked: "Revocado",
  statusNative: "SDK Abierto",
  statusCmp: (name) => `CMP: ${name}`,
  statsTotal: (n) => `${n} negociaciones`,
  statsSplit: (sdk, cmp) => `SDK: ${sdk} · CMP: ${cmp}`,
  vendorsUnit: "terceros",
  obTitle: "Navega Cookie-Free bajo tus propias reglas",
  obSubtitle: "Configura tus 3 patrones europeos una sola vez. Tu navegador entrega una decisión RGPD honesta y auditable — sin banners repetidos ni clics falsos.",
  presetBalancedName: "Cookie-Free Equilibrado",
  presetBalancedBadge: "Recomendado",
  presetBalancedDesc: "Apoya a las webs con analítica propia, bloquea perfilado publicitario. Contextual en prensa.",
  presetStrictName: "Cookie-Free Estricto",
  presetStrictDesc: "Solo esenciales y funcionalidad. Bloquea analítica, publicidad e interés legítimo.",
  presetOpenName: "Acceso Abierto",
  presetOpenDesc: "Permite analítica y acepta muros de prensa de forma honesta para leer sin cortes.",
  p1Title: "Webs estándar UE (acceso libre)",
  p1Desc: "Tiendas, SaaS, blogs e instituciones. Las cookies técnicas esenciales siguen activas por ePrivacy.",
  p1Functional: "Preferencias y funcionalidad",
  p1FunctionalHelp: "Idioma, carrito de compra, reproductores y ajustes visuales.",
  p1Analytics: "Analítica y mejora del sitio",
  p1AnalyticsHelp: "Ayuda a la web con métricas limpias sin rastreo publicitario.",
  p1Marketing: "Publicidad y perfilado",
  p1MarketingHelp: "Anuncios personalizados o contextuales en webs de acceso libre.",
  p1Li: "Interés legítimo (RGPD Art. 21.5)",
  p1LiHelp: "Oposición automatizada a usos basados en interés legítimo.",
  optAllowRec: "Permitir (recomendado)",
  optDeny: "Bloquear",
  optFirstParty: "Solo analítica propia (1st-party)",
  optGrantAll: "Permitir analítica completa",
  optDenyAnalytics: "Bloquear analítica",
  optDenyAds: "Bloquear publicidad",
  optContextualAds: "Solo contextual (sin perfilado)",
  optGrantAds: "Permitir publicidad personalizada",
  optLiObject: "Oponerse siempre",
  optLiAnalytics: "Permitir solo para analítica",
  optLiAllow: "Permitir",
  p2Title: "Medios «Aceptar o Pagar» (intercambio de valor)",
  p2Desc: "Acuerdo bilateral honesto alineado con el Dictamen 08/2024 del CEPD europeo.",
  p2Note: "Nota: Los medios estrictos de «Aceptar o Pagar» (ej. ABC, 20minutos, Hoy) todavía no ofrecen publicidad solo contextual; si eliges «Solo contextual» verás su aviso de suscripción. Selecciona «Aceptar publicidad para leer gratis» si quieres entrar sin muro.",
  p2ContextualTitle: "Solo publicidad contextual (tercera vía UE)",
  p2ContextualDesc: "Acepta anuncios según el contenido sin perfilado entre sitios cuando el medio lo ofrezca.",
  p2AcceptTitle: "Aceptar publicidad para leer gratis",
  p2AcceptDesc: "Consentimiento real con vigencia acotada para sostener el medio gratuito sin muros.",
  p2RejectTitle: "Rechazar publicidad y ver suscripción",
  p2RejectDesc: "Declina cookies publicitarias y muestra limpiamente las opciones de pago del medio.",
  p2AskTitle: "Preguntarme una vez por medio",
  p2AskDesc: "Muestra una barra limpia sin patrones oscuros solo la primera vez en cada dominio.",
  p2Ttl: "Vigencia del consentimiento en medios",
  p2TtlHelp: "El Pasaporte reevalúa automáticamente al cumplirse este plazo.",
  days: (n) => `${n} días`,
  p3Title: "Confianza y límite de terceros",
  p3Desc: "Distingue una web limpia con 4 herramientas de una red que comparte datos con 800 socios.",
  p3Cap: "Límite máximo de terceros declarados",
  p3CapHelp: "Activa tu regla de protección cuando una web libre supera este umbral.",
  capOpt: (n) => `Hasta ${n} terceros`,
  capUnlimited: "Sin límite",
  p3Exceed: "Si una web supera el límite",
  p3ExceedHelp: "Cómo responde tu Pasaporte ante sitios con cientos de socios.",
  exceedAsk: "Preguntarme una vez con barra limpia",
  exceedRestrict: "Restringir a esenciales + analítica propia",
  p3Trusted: "Dominios de confianza",
  p3TrustedHelp: "Sitios donde autorizas funcionalidad y analítica completa.",
  p3Placeholder: "ej. mitienda.eu",
  p3Add: "Añadir",
  p3Empty: "Sin dominios de confianza aún (también puedes marcar cualquier sitio en 1 clic desde el icono).",
  syncTitle: "Sincronización cifrada E2E sin servidores (PC ↔ iOS ↔ Android)",
  syncDesc: "Exporta un archivo cifrado AES-256-GCM para Firefox/Edge Android u otro navegador. En Apple se sincroniza automáticamente con iCloud.",
  syncPass: "Clave de cifrado (mín. 6 caracteres)",
  syncPassHelp: "Solo tú conoces esta clave; tus reglas nunca se guardan en texto plano.",
  syncPassPlaceholder: "Clave secreta de sincronización",
  syncExport: "Exportar Pasaporte cifrado",
  syncImport: "Importar archivo cifrado",
  syncErrShort: "Introduce una clave de al menos 6 caracteres.",
  syncExported: "Archivo cifrado descargado correctamente.",
  syncErrImport: "No se pudo descifrar: revisa la clave o el archivo.",
  syncImported: "Pasaporte importado y activado.",
  saveReady: "Listo para activar tu Pasaporte Cookie-Free UE en este navegador.",
  saveActive: "Pasaporte activo — los cambios se aplican en tus próximas visitas.",
  saveDone: "Pasaporte guardado y activo. Ya puedes navegar Cookie-Free.",
  saveBtn: "Guardar y activar Pasaporte"
};

const FR: TranslationPack = {
  ...EN,
  brandTag: "Navigation Cookie-Free",
  tabSite: "Ce site",
  tabLedger: "Reçus RGPD",
  btnPatterns: "3 Règles",
  unconfiguredTitle: "Activez votre Passeport Cookie-Free",
  unconfiguredDesc: "Le RGPD exige un choix explicite. Configurez vos 3 règles UE une seule fois.",
  unconfiguredCta: "Configurer mon Passeport",
  channelNative: "Résolu via le standard ouvert SDK — 0 bannière",
  channelCmp: (name) => `Résolu via l’API officielle ${name} — 0 faux clic`,
  catEssential: "Essentiels",
  catFunctional: "Fonctionnels",
  catAnalytics: "Mesure",
  catMarketing: "Publicité",
  stateOn: "Autorisés",
  stateOff: "Bloqués",
  stateFirstParty: "Interne seul",
  stateContextual: "Contextuel",
  statePersonalized: "Personnalisé",
  btnTrustAdd: "Faire confiance à ce site",
  btnTrustRemove: "Site de confiance (retirer)",
  btnRevoke: "Révoquer mon consentement (RGPD Art. 7.3)",
  obTitle: "Naviguez Cookie-Free selon vos propres règles",
  obSubtitle: "Configurez vos 3 règles européennes une fois. Votre navigateur transmet un choix RGPD honnête et auditable — sans bannières ni faux clics.",
  presetBalancedName: "Cookie-Free Équilibré",
  presetBalancedBadge: "Recommandé",
  presetStrictName: "Cookie-Free Strict",
  presetOpenName: "Accès Libre",
  p1Title: "Sites européens standard (accès libre)",
  p2Title: "Médias « Accepter ou Payer »",
  p3Title: "Confiance et limite de tiers",
  saveBtn: "Enregistrer et activer"
};

const DE: TranslationPack = {
  ...EN,
  brandTag: "Cookie-Free Kontrolle",
  tabSite: "Diese Seite",
  tabLedger: "DSGVO-Belege",
  btnPatterns: "3 Regeln",
  unconfiguredTitle: "Cookie-Free Pass einrichten",
  unconfiguredDesc: "Die DSGVO verlangt eine klare Wahl. Richten Sie Ihre 3 EU-Regeln einmalig ein.",
  unconfiguredCta: "Pass einrichten",
  channelNative: "Über Open-Standard-SDK gelöst — 0 Banner",
  channelCmp: (name) => `Über offizielle ${name}-API gelöst — 0 Fake-Klicks`,
  catEssential: "Essenziell",
  catFunctional: "Funktional",
  catAnalytics: "Analyse",
  catMarketing: "Werbung",
  stateOn: "Erlaubt",
  stateOff: "Blockiert",
  stateFirstParty: "Nur 1st-Party",
  stateContextual: "Kontextuell",
  statePersonalized: "Personalisiert",
  btnTrustAdd: "Dieser Website vertrauen",
  btnTrustRemove: "Vertrauenswürdig (entfernen)",
  btnRevoke: "Einwilligung widerrufen (DSGVO Art. 7.3)",
  obTitle: "Cookie-Free surfen nach Ihren eigenen Regeln",
  obSubtitle: "Legen Sie Ihre 3 EU-Regeln einmal fest. Ihr Browser übermittelt eine ehrliche, prüfbare DSGVO-Entscheidung — ohne Popups und Fake-Klicks.",
  presetBalancedName: "Cookie-Free Ausgewogen",
  presetBalancedBadge: "Empfohlen",
  presetStrictName: "Strikt Cookie-Free",
  presetOpenName: "Offener Zugang",
  p1Title: "Standard-Websites in der EU (freier Zugang)",
  p2Title: "PUR-Abo / Medien (Akzeptieren oder Zahlen)",
  p3Title: "Vertrauen & Drittanbieter-Limit",
  saveBtn: "Speichern & aktivieren"
};

const IT: TranslationPack = {
  ...EN,
  brandTag: "Controllo Cookie-Free",
  tabSite: "Questo sito",
  tabLedger: "Ricevute GDPR",
  btnPatterns: "3 Regole",
  unconfiguredTitle: "Attiva il Passaporto Cookie-Free",
  unconfiguredDesc: "Il GDPR richiede una scelta esplicita. Configura le tue 3 regole UE una volta sola.",
  unconfiguredCta: "Configura Passaporto",
  channelNative: "Risolto via SDK standard aperto — 0 banner",
  channelCmp: (name) => `Risolto via API ufficiale ${name} — 0 clic falsi`,
  catEssential: "Essenziali",
  catFunctional: "Funzionali",
  catAnalytics: "Analitica",
  catMarketing: "Pubblicità",
  stateOn: "Consentiti",
  stateOff: "Bloccati",
  stateFirstParty: "Solo 1st-party",
  stateContextual: "Contestuale",
  statePersonalized: "Personalizzata",
  btnTrustAdd: "Fidati di questo sito",
  btnTrustRemove: "Sito fidato (rimuovi)",
  btnRevoke: "Revoca consenso su questo sito (GDPR Art. 7.3)",
  obTitle: "Naviga Cookie-Free alle tue condizioni",
  obSubtitle: "Imposta le tue 3 regole europee una sola volta. Il browser consegna una scelta GDPR onesta e verificabile — senza banner né clic falsi.",
  presetBalancedName: "Cookie-Free Bilanciato",
  presetBalancedBadge: "Consigliato",
  presetStrictName: "Cookie-Free Rigoroso",
  presetOpenName: "Accesso Aperto",
  p1Title: "Siti UE standard (accesso gratuito)",
  p2Title: "Media «Accetta o Paga»",
  p3Title: "Fiducia e limite fornitori terzi",
  saveBtn: "Salva e attiva Passaporto"
};

const PT: TranslationPack = {
  ...EN,
  brandTag: "Controlo Cookie-Free",
  tabSite: "Este site",
  tabLedger: "Recibos RGPD",
  btnPatterns: "3 Regras",
  unconfiguredTitle: "Ative o Passaporte Cookie-Free",
  unconfiguredDesc: "O RGPD exige escolha explícita. Configure as suas 3 regras UE uma única vez.",
  unconfiguredCta: "Configurar Passaporte",
  channelNative: "Resolvido via SDK aberto — 0 banners",
  channelCmp: (name) => `Resolvido via API oficial ${name} — 0 cliques falsos`,
  catEssential: "Essenciais",
  catFunctional: "Funcionais",
  catAnalytics: "Analítica",
  catMarketing: "Publicidade",
  stateOn: "Permitidos",
  stateOff: "Bloqueados",
  stateFirstParty: "Apenas 1st-party",
  stateContextual: "Contextual",
  statePersonalized: "Personalizada",
  btnTrustAdd: "Confiar neste site",
  btnTrustRemove: "Site de confiança (remover)",
  btnRevoke: "Revogar consentimento neste site (RGPD Art. 7.3)",
  obTitle: "Navegue Cookie-Free nos seus próprios termos",
  obSubtitle: "Defina as suas 3 regras europeias uma vez. O navegador entrega uma decisão RGPD honesta e auditável — sem banners nem cliques falsos.",
  presetBalancedName: "Cookie-Free Equilibrado",
  presetBalancedBadge: "Recomendado",
  presetStrictName: "Cookie-Free Estrito",
  presetOpenName: "Acesso Aberto",
  p1Title: "Websites UE padrão (acesso livre)",
  p2Title: "Meios «Aceitar ou Pagar»",
  p3Title: "Confiança e limite de terceiros",
  saveBtn: "Guardar e ativar Passaporte"
};

export const STRINGS: Record<Lang, TranslationPack> = { en: EN, es: ES, fr: FR, de: DE, it: IT, pt: PT };
