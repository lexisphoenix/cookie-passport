import Foundation

/// Pure JSON message router used by `SafariWebExtensionHandler` to handle
/// `browser.runtime.sendNativeMessage` calls from `apps/extension/src/native-sync.ts`.
public final class NativeMessageRouter: Sendable {
    private let storage: PassportSyncStorage
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    public init(storage: PassportSyncStorage = PassportSyncStorage()) {
        self.storage = storage
    }

    public func handle(rawMessage: [String: Any]) -> [String: Any] {
        guard let action = rawMessage["action"] as? String else {
            return ["ok": false, "error": "Missing action"]
        }

        switch action {
        case "native_sync_pull":
            let state = storage.loadLatest()
            guard
                let data = try? encoder.encode(state),
                var dict = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
            else {
                return ["ok": false, "error": "Failed to encode state"]
            }
            dict["ok"] = true
            return dict

        case "native_sync_push":
            guard
                let passportObj = rawMessage["passport"],
                let receiptsObj = rawMessage["receipts"],
                let updatedAt = rawMessage["updatedAt"] as? String,
                let passportData = try? JSONSerialization.data(withJSONObject: passportObj),
                let receiptsData = try? JSONSerialization.data(withJSONObject: receiptsObj),
                let passport = try? decoder.decode(UserPassport.self, from: passportData),
                let receipts = try? decoder.decode([ConsentReceipt].self, from: receiptsData)
            else {
                return ["ok": false, "error": "Invalid native_sync_push payload"]
            }

            let incoming = SyncedPassportState(
                passport: passport,
                receipts: receipts,
                updatedAt: updatedAt
            )
            let existing = storage.loadLatest()
            if existing.updatedAt.isEmpty || incoming.updatedAt >= existing.updatedAt {
                storage.save(incoming)
            }
            return ["ok": true]

        case "native_revoke_domain":
            guard let siteId = rawMessage["siteId"] as? String else {
                return ["ok": false, "error": "Missing siteId"]
            }
            let ts = (rawMessage["timestamp"] as? String) ?? ISO8601DateFormatter().string(from: Date())
            _ = storage.revokeDomain(siteId, timestamp: ts)
            return ["ok": true, "timestamp": ts]

        default:
            return ["ok": false, "error": "Unknown action: \(action)"]
        }
    }
}
