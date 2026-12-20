import { describe, expect, it } from "vitest";
import { SAMPLE_AUDITS, analyzeHtmlForCookieFriction } from "./analyzer.js";

describe("Cookie Friction Auditor analyzer", () => {
  it("detects WordPress + Cookiebot and recommends the WP Plugin", () => {
    const sample = SAMPLE_AUDITS.wp_ecommerce;
    const report = analyzeHtmlForCookieFriction(sample.url, sample.html);

    expect(report.siteId).toBe("artesania-mediterranea.es");
    expect(report.platform).toBe("wordpress");
    expect(report.detectedCmps.map((c) => c.name)).toContain("Cookiebot");
    expect(report.hasGtm).toBe(true);
    expect(report.recommendedIntegration).toBe("wp_plugin");
    expect(report.frictionGrade).toBe("C");
  });

  it("detects heavy Didomi + TCF + GTM publisher and recommends GTM Template", () => {
    const sample = SAMPLE_AUDITS.eu_publisher;
    const report = analyzeHtmlForCookieFriction(sample.url, sample.html);

    expect(report.detectedCmps.map((c) => c.name)).toContain("Didomi");
    expect(report.hasTcf).toBe(true);
    expect(report.recommendedIntegration).toBe("gtm_template");
    expect(report.estimatedCmpWeightKb).toBeGreaterThanOrEqual(180);
  });

  it("awards grade A to sites already implementing EU Consent Passport", () => {
    const sample = SAMPLE_AUDITS.passport_ready;
    const report = analyzeHtmlForCookieFriction(sample.url, sample.html);

    expect(report.hasEuConsentPassport).toBe(true);
    expect(report.frictionGrade).toBe("A");
    expect(report.recommendedIntegration).toBe("already_ready");
  });
});
