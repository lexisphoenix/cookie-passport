# RFC-001: EU Consent Passport Protocol (`eu-consent-passport/1.0`)

- **Status**: Draft Implementation (v0.1)
- **Jurisdiction Focus**: European Union (GDPR Art. 4(11), Art. 7, Art. 21(5), ePrivacy Directive Art. 5(3), EDPB Opinion 08/2024)
- **Interoperability**: IAB Europe TCF v2.2, Google Consent Mode v2, Global Privacy Control (GPC), ADPC-aligned Pull-with-Declaration

## 1. Abstract

`EU Consent Passport` defines a lightweight, bilateral browser-to-website consent negotiation protocol. Instead of websites rendering repetitive modal banners—or extensions simulating fragile DOM button clicks—the user configures three clear European consent patterns once in their user agent (extension or browser). Websites declare their exact consent requirements via a compact `SiteDeclaration`, and the user agent returns a scoped, auditable `ConsentResponse` containing both standardized technical signals (`googleConsentModeV2`, `tcfV22`) and a GDPR Art. 7(1) `ConsentReceipt`.

## 2. Design Principles

1. **Bilateral Honesty**: Consent granted via the Passport is genuine, persistent for its declared TTL, and revocable in one click. The protocol does not rely on adversarial workarounds (such as silently deleting cookies after claiming acceptance).
2. **Anti-Fingerprinting (Pull-with-Declaration)**: The user agent never broadcasts fine-grained preference bits in HTTP headers on every navigation. The website must first present its `SiteDeclaration`; the agent evaluates it locally and returns only the minimal decision scoped to that declaration.
3. **GDPR Specificity**: Consent is always tied to a concrete `siteId`, `policyVersion`, declared `requestedPurposes`, `accessModel`, and `thirdPartyVendorCount`. If the site's policy version changes or exceeds the user's vendor cap, the agent re-evaluates or prompts cleanly.
4. **Value-Exchange Transparency**: Publishers operating ad-funded access (`consent-or-pay` or `contextual-or-pay`) declare their access model explicitly so users can choose between honest ad-supported free access, contextual-only ads (EDPB's third option), or viewing paid subscription options.

## 3. Browser Global Interface (`window.euConsentPassport`)

Compliant user agents expose a frozen read-only object at `document_start`:

```ts
interface WindowConsentPassportApi {
  readonly spec: "eu-consent-passport/1.0";
  readonly agent: string;
  negotiate(declaration: SiteDeclaration): Promise<ConsentResponse>;
  getStatus(siteId: string): Promise<ConsentReceipt | null>;
  revoke(siteId: string): Promise<{ revoked: boolean; timestamp: string }>;
}
```

## 4. Fallback & Progressive Enhancement

Websites integrating `@eu-consent-passport/sdk` invoke `initConsentPassport(options)` during page startup:
- If `window.euConsentPassport` is present, negotiation resolves typically in `<10 ms`, allowing the site to initialize analytics/ads immediately without rendering a modal banner.
- If absent (or if the user has not yet configured their Passport), `onFallbackToBanner()` is triggered cleanly so the site loads its existing CMP or standard banner with zero breakage.
