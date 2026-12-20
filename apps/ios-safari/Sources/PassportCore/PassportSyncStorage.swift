import Foundation

/// Abstraction over Key-Value backing stores (App Group UserDefaults, iCloud NSUbiquitousKeyValueStore, or in-memory test mock).
public protocol KeyValueBackingStore: Sendable {
    func data(forKey key: String) -> Data?
    func set(_ data: Data, forKey key: String)
    func synchronize()
}

public final class UserDefaultsBackingStore: KeyValueBackingStore, @unchecked Sendable {
    private let defaults: UserDefaults

    public init(suiteName: String? = PassportSyncStorage.appGroupSuite) {
        self.defaults = (suiteName.flatMap { UserDefaults(suiteName: $0) }) ?? .standard
    }

    public func data(forKey key: String) -> Data? {
        defaults.data(forKey: key)
    }

    public func set(_ data: Data, forKey key: String) {
        defaults.set(data, forKey: key)
    }

    public func synchronize() {
        defaults.synchronize()
    }
}

public final class ICloudKVBackingStore: KeyValueBackingStore, @unchecked Sendable {
    private let kvStore: NSUbiquitousKeyValueStore

    public init(kvStore: NSUbiquitousKeyValueStore = .default) {
        self.kvStore = kvStore
    }

    public func data(forKey key: String) -> Data? {
        kvStore.data(forKey: key)
    }

    public func set(_ data: Data, forKey key: String) {
        kvStore.set(data, forKey: key)
    }

    public func synchronize() {
        _ = kvStore.synchronize()
    }
}

/// Shared storage coordinator between the SwiftUI companion app, the Safari Web Extension, and iCloud.
public final class PassportSyncStorage: @unchecked Sendable {
    public static let appGroupSuite = "group.eu.consentpassport.shared"
    public static let storageKey = "eucp_synced_state_v1"

    private let localStore: KeyValueBackingStore
    private let cloudStore: KeyValueBackingStore?
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    public init(
        localStore: KeyValueBackingStore = UserDefaultsBackingStore(),
        cloudStore: KeyValueBackingStore? = ICloudKVBackingStore()
    ) {
        self.localStore = localStore
        self.cloudStore = cloudStore
    }

    public func loadLatest() -> SyncedPassportState {
        cloudStore?.synchronize()

        let localState = localStore.data(forKey: Self.storageKey)
            .flatMap { try? decoder.decode(SyncedPassportState.self, from: $0) }
        let cloudState = cloudStore?.data(forKey: Self.storageKey)
            .flatMap { try? decoder.decode(SyncedPassportState.self, from: $0) }

        switch (localState, cloudState) {
        case let (.some(local), .some(cloud)):
            let winner = cloud.updatedAt > local.updatedAt ? cloud : local
            if winner == cloud {
                persistLocalOnly(cloud)
            }
            return winner
        case let (.some(local), .none):
            return local
        case let (.none, .some(cloud)):
            persistLocalOnly(cloud)
            return cloud
        case (.none, .none):
            var initial = UserPassport.preset(.balanced)
            initial.configured = false
            return SyncedPassportState(
                passport: initial,
                receipts: [],
                updatedAt: ""
            )
        }
    }

    @discardableResult
    public func save(_ state: SyncedPassportState) -> Bool {
        var capped = state
        if capped.receipts.count > 100 {
            capped.receipts = Array(capped.receipts.prefix(100))
        }
        guard let encoded = try? encoder.encode(capped) else { return false }
        localStore.set(encoded, forKey: Self.storageKey)
        localStore.synchronize()
        cloudStore?.set(encoded, forKey: Self.storageKey)
        cloudStore?.synchronize()
        return true
    }

    @discardableResult
    public func revokeDomain(_ siteId: String, timestamp: String = ISO8601DateFormatter().string(from: Date())) -> SyncedPassportState {
        var current = loadLatest()
        let target = normalizeDomain(siteId)

        current.receipts = current.receipts.map { receipt in
            if normalizeDomain(receipt.siteId) == target && receipt.revokedAt == nil {
                var next = receipt
                next.revokedAt = timestamp
                return next
            }
            return receipt
        }
        current.passport.trust.trustedDomains.removeAll { normalizeDomain($0) == target }
        current.passport.trust.domainOverrides.removeValue(forKey: target)
        current.updatedAt = timestamp
        save(current)
        return current
    }

    private func persistLocalOnly(_ state: SyncedPassportState) {
        guard let encoded = try? encoder.encode(state) else { return }
        localStore.set(encoded, forKey: Self.storageKey)
        localStore.synchronize()
    }
}
