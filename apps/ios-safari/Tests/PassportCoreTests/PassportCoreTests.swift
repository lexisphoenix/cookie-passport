import Foundation
import Testing
@testable import PassportCore

final class InMemoryKVStore: KeyValueBackingStore, @unchecked Sendable {
    private let lock = NSLock()
    private var dict: [String: Data] = [:]

    func data(forKey key: String) -> Data? {
        lock.lock()
        defer { lock.unlock() }
        return dict[key]
    }

    func set(_ data: Data, forKey key: String) {
        lock.lock()
        defer { lock.unlock() }
        dict[key] = data
    }

    func synchronize() {}
}

@Test("Decodes exact JSON produced by TypeScript @eu-consent-passport/spec")
func decodesTypeScriptSpecJson() throws {
    let tsJson = """
    {
      "version": "1.0",
      "configured": true,
      "presetId": "balanced",
      "standard": {
        "functional": true,
        "analytics": "first_party_only",
        "marketing": "deny",
        "legitimateInterest": "object",
        "defaultTtlDays": 180
      },
      "valueExchange": {
        "policy": "contextual_for_free_access",
        "consentTtlDays": 60
      },
      "trust": {
        "maxThirdPartyVendors": 20,
        "exceedVendorAction": "ask_once",
        "trustedDomains": ["tienda-europa.eu"],
        "domainOverrides": {}
      }
    }
    """

    let decoded = try JSONDecoder().decode(UserPassport.self, from: Data(tsJson.utf8))
    #expect(decoded.configured == true)
    #expect(decoded.presetId == .balanced)
    #expect(decoded.standard.analytics == .firstPartyOnly)
    #expect(decoded.valueExchange.policy == .contextualForFreeAccess)
    #expect(decoded.trust.maxThirdPartyVendors == 20)
    #expect(decoded.trust.trustedDomains == ["tienda-europa.eu"])
}

@Test("Syncs newer state from iCloud over stale local App Group state")
func iCloudWinsWhenNewer() {
    let local = InMemoryKVStore()
    let cloud = InMemoryKVStore()

    let storageA = PassportSyncStorage(localStore: local, cloudStore: nil)
    storageA.save(
        SyncedPassportState(
            passport: .preset(.balanced),
            receipts: [],
            updatedAt: "2026-12-19T09:00:00Z"
        )
    )

    let cloudWriter = PassportSyncStorage(localStore: InMemoryKVStore(), cloudStore: cloud)
    cloudWriter.save(
        SyncedPassportState(
            passport: .preset(.strictPrivacy),
            receipts: [],
            updatedAt: "2026-12-19T10:30:00Z"
        )
    )

    let synced = PassportSyncStorage(localStore: local, cloudStore: cloud)
    let loaded = synced.loadLatest()
    #expect(loaded.passport.presetId == .strictPrivacy)
    #expect(loaded.updatedAt == "2026-12-19T10:30:00Z")
}

@Test("NativeMessageRouter handles Safari pull, push, and GDPR Art. 7.3 domain revocation")
func nativeMessageRouterRoundTrip() throws {
    let local = InMemoryKVStore()
    let cloud = InMemoryKVStore()
    let storage = PassportSyncStorage(localStore: local, cloudStore: cloud)
    let router = NativeMessageRouter(storage: storage)

    let receipt = ConsentReceipt(
        receiptId: "eucp_test_001",
        timestamp: "2026-12-19T10:00:00Z",
        siteId: "diario-europa.es",
        policyVersion: "2026-02",
        accessModel: "contextual-or-pay",
        matchedPattern: "value_exchange",
        expiresAt: "2027-02-19T10:00:00Z",
        thirdPartyVendorCount: 140,
        decision: ConsentDecision(
            functional: true,
            analytics: "first_party_only",
            marketing: "contextual_only",
            legitimateInterestObjected: true
        ),
        source: "native_sdk"
    )

    let encoder = JSONEncoder()
    let passportObj = try JSONSerialization.jsonObject(with: encoder.encode(UserPassport.preset(.balanced)))
    let receiptsObj = try JSONSerialization.jsonObject(with: encoder.encode([receipt]))

    let pushReply = router.handle(rawMessage: [
        "action": "native_sync_push",
        "passport": passportObj,
        "receipts": receiptsObj,
        "updatedAt": "2026-12-19T10:05:00Z"
    ])
    #expect(pushReply["ok"] as? Bool == true)

    let pullReply = router.handle(rawMessage: ["action": "native_sync_pull"])
    #expect(pullReply["ok"] as? Bool == true)
    #expect(pullReply["updatedAt"] as? String == "2026-12-19T10:05:00Z")

    let revokeReply = router.handle(rawMessage: [
        "action": "native_revoke_domain",
        "siteId": "www.diario-europa.es",
        "timestamp": "2026-12-19T10:10:00Z"
    ])
    #expect(revokeReply["ok"] as? Bool == true)

    let afterRevoke = storage.loadLatest()
    #expect(afterRevoke.receipts.first?.revokedAt == "2026-12-19T10:10:00Z")
}
