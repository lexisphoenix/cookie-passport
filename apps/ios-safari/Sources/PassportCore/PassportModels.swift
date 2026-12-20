import Foundation

public enum PassportPresetId: String, Codable, CaseIterable, Sendable {
    case balanced
    case strictPrivacy = "strict_privacy"
    case openAccess = "open_access"
    case custom
}

public enum AnalyticsPreference: String, Codable, CaseIterable, Sendable {
    case grant
    case firstPartyOnly = "first_party_only"
    case deny
}

public enum MarketingPreference: String, Codable, CaseIterable, Sendable {
    case grant
    case contextualOnly = "contextual_only"
    case deny
}

public enum LegitimateInterestPolicy: String, Codable, CaseIterable, Sendable {
    case object
    case analyticsOnly = "analytics_only"
    case allow
}

public enum ValueExchangePolicy: String, Codable, CaseIterable, Sendable {
    case acceptForFreeAccess = "accept_for_free_access"
    case contextualForFreeAccess = "contextual_for_free_access"
    case rejectAndShowAlternatives = "reject_and_show_alternatives"
    case askOnce = "ask_once"
}

public enum ExceedVendorAction: String, Codable, CaseIterable, Sendable {
    case restrictToEssential = "restrict_to_essential"
    case askOnce = "ask_once"
}

public struct ConsentDecision: Codable, Equatable, Sendable {
    public var essential: Bool = true
    public var functional: Bool
    public var analytics: String
    public var marketing: String
    public var legitimateInterestObjected: Bool

    public init(
        essential: Bool = true,
        functional: Bool,
        analytics: String,
        marketing: String,
        legitimateInterestObjected: Bool
    ) {
        self.essential = essential
        self.functional = functional
        self.analytics = analytics
        self.marketing = marketing
        self.legitimateInterestObjected = legitimateInterestObjected
    }
}

public struct DomainOverride: Codable, Equatable, Sendable {
    public var siteId: String
    public var decision: ConsentDecision
    public var policyVersion: String?
    public var updatedAt: String
    public var expiresAt: String

    public init(
        siteId: String,
        decision: ConsentDecision,
        policyVersion: String? = nil,
        updatedAt: String,
        expiresAt: String
    ) {
        self.siteId = siteId
        self.decision = decision
        self.policyVersion = policyVersion
        self.updatedAt = updatedAt
        self.expiresAt = expiresAt
    }
}

public struct StandardPattern: Codable, Equatable, Sendable {
    public var functional: Bool
    public var analytics: AnalyticsPreference
    public var marketing: MarketingPreference
    public var legitimateInterest: LegitimateInterestPolicy
    public var defaultTtlDays: Int

    public init(
        functional: Bool,
        analytics: AnalyticsPreference,
        marketing: MarketingPreference,
        legitimateInterest: LegitimateInterestPolicy,
        defaultTtlDays: Int
    ) {
        self.functional = functional
        self.analytics = analytics
        self.marketing = marketing
        self.legitimateInterest = legitimateInterest
        self.defaultTtlDays = defaultTtlDays
    }
}

public struct ValueExchangePattern: Codable, Equatable, Sendable {
    public var policy: ValueExchangePolicy
    public var consentTtlDays: Int

    public init(policy: ValueExchangePolicy, consentTtlDays: Int) {
        self.policy = policy
        self.consentTtlDays = consentTtlDays
    }
}

public struct TrustPattern: Codable, Equatable, Sendable {
    public var maxThirdPartyVendors: Int?
    public var exceedVendorAction: ExceedVendorAction
    public var trustedDomains: [String]
    public var domainOverrides: [String: DomainOverride]

    public init(
        maxThirdPartyVendors: Int?,
        exceedVendorAction: ExceedVendorAction,
        trustedDomains: [String],
        domainOverrides: [String: DomainOverride]
    ) {
        self.maxThirdPartyVendors = maxThirdPartyVendors
        self.exceedVendorAction = exceedVendorAction
        self.trustedDomains = trustedDomains
        self.domainOverrides = domainOverrides
    }
}

/// Exact 1-to-1 Codable counterpart of `@eu-consent-passport/spec`'s `UserPassport`.
public struct UserPassport: Codable, Equatable, Sendable {
    public var version: String = "1.0"
    public var configured: Bool
    public var presetId: PassportPresetId
    public var standard: StandardPattern
    public var valueExchange: ValueExchangePattern
    public var trust: TrustPattern

    public init(
        version: String = "1.0",
        configured: Bool,
        presetId: PassportPresetId,
        standard: StandardPattern,
        valueExchange: ValueExchangePattern,
        trust: TrustPattern
    ) {
        self.version = version
        self.configured = configured
        self.presetId = presetId
        self.standard = standard
        self.valueExchange = valueExchange
        self.trust = trust
    }

    public static func preset(_ id: PassportPresetId) -> UserPassport {
        switch id {
        case .balanced, .custom:
            return UserPassport(
                configured: true,
                presetId: .balanced,
                standard: StandardPattern(
                    functional: true,
                    analytics: .firstPartyOnly,
                    marketing: .deny,
                    legitimateInterest: .object,
                    defaultTtlDays: 180
                ),
                valueExchange: ValueExchangePattern(
                    policy: .contextualForFreeAccess,
                    consentTtlDays: 60
                ),
                trust: TrustPattern(
                    maxThirdPartyVendors: 20,
                    exceedVendorAction: .askOnce,
                    trustedDomains: [],
                    domainOverrides: [:]
                )
            )
        case .strictPrivacy:
            return UserPassport(
                configured: true,
                presetId: .strictPrivacy,
                standard: StandardPattern(
                    functional: true,
                    analytics: .deny,
                    marketing: .deny,
                    legitimateInterest: .object,
                    defaultTtlDays: 90
                ),
                valueExchange: ValueExchangePattern(
                    policy: .rejectAndShowAlternatives,
                    consentTtlDays: 30
                ),
                trust: TrustPattern(
                    maxThirdPartyVendors: 5,
                    exceedVendorAction: .restrictToEssential,
                    trustedDomains: [],
                    domainOverrides: [:]
                )
            )
        case .openAccess:
            return UserPassport(
                configured: true,
                presetId: .openAccess,
                standard: StandardPattern(
                    functional: true,
                    analytics: .grant,
                    marketing: .contextualOnly,
                    legitimateInterest: .analyticsOnly,
                    defaultTtlDays: 180
                ),
                valueExchange: ValueExchangePattern(
                    policy: .acceptForFreeAccess,
                    consentTtlDays: 90
                ),
                trust: TrustPattern(
                    maxThirdPartyVendors: nil,
                    exceedVendorAction: .restrictToEssential,
                    trustedDomains: [],
                    domainOverrides: [:]
                )
            )
        }
    }
}

public struct ConsentReceipt: Codable, Equatable, Identifiable, Sendable {
    public var id: String { receiptId }
    public var receiptId: String
    public var timestamp: String
    public var siteId: String
    public var policyVersion: String
    public var accessModel: String
    public var matchedPattern: String
    public var expiresAt: String
    public var thirdPartyVendorCount: Int
    public var decision: ConsentDecision
    public var source: String
    public var cmpName: String?
    public var revokedAt: String?

    public init(
        receiptId: String,
        timestamp: String,
        siteId: String,
        policyVersion: String,
        accessModel: String,
        matchedPattern: String,
        expiresAt: String,
        thirdPartyVendorCount: Int,
        decision: ConsentDecision,
        source: String,
        cmpName: String? = nil,
        revokedAt: String? = nil
    ) {
        self.receiptId = receiptId
        self.timestamp = timestamp
        self.siteId = siteId
        self.policyVersion = policyVersion
        self.accessModel = accessModel
        self.matchedPattern = matchedPattern
        self.expiresAt = expiresAt
        self.thirdPartyVendorCount = thirdPartyVendorCount
        self.decision = decision
        self.source = source
        self.cmpName = cmpName
        self.revokedAt = revokedAt
    }
}

public struct SyncedPassportState: Codable, Equatable, Sendable {
    public var passport: UserPassport
    public var receipts: [ConsentReceipt]
    public var updatedAt: String

    public init(passport: UserPassport, receipts: [ConsentReceipt], updatedAt: String) {
        self.passport = passport
        self.receipts = receipts
        self.updatedAt = updatedAt
    }
}

public func normalizeDomain(_ input: String) -> String {
    let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    let withProto = trimmed.contains("://") ? trimmed : "https://\(trimmed)"
    if let host = URL(string: withProto)?.host {
        return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
    }
    let clean = trimmed.hasPrefix("www.") ? String(trimmed.dropFirst(4)) : trimmed
    return clean.split(separator: "/").first.map(String.init) ?? clean
}
