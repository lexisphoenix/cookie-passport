import type { ConsentResponse, SiteDeclaration } from "@eu-consent-passport/spec";

export interface CmpNegotiateFn {
  (declaration: SiteDeclaration, cmpName: string): Promise<ConsentResponse>;
}

export interface CmpBridgeResult {
  cmpName: string;
  tier: "primary" | "tag_fallback";
  applied: boolean;
  response?: ConsentResponse;
  error?: string;
}

export interface CmpAdapter {
  readonly name: string;
  /** Primary CMPs manage the site's actual consent banner/TCF string; tag_fallback only runs if no primary CMP loads */
  readonly tier: "primary" | "tag_fallback";
  /** Detect whether this CMP is present or initializing on the current window */
  detect(win: Window): boolean;
  /** Build a truthful SiteDeclaration from the CMP's runtime config */
  inspect(win: Window): SiteDeclaration;
  /** Apply the resolved Passport decision via the CMP's official programmatic JS API (never DOM clicks) */
  apply(win: Window, response: ConsentResponse): Promise<boolean>;
}
