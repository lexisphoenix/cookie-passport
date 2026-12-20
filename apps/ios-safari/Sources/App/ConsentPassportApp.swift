import SwiftUI
import PassportCore

@MainActor
final class PassportAppViewModel: ObservableObject {
    @Published var passport: UserPassport
    @Published var receipts: [ConsentReceipt]
    @Published var lastSyncedAt: String

    private let storage: PassportSyncStorage

    init(storage: PassportSyncStorage = PassportSyncStorage()) {
        self.storage = storage
        let state = storage.loadLatest()
        self.passport = state.passport
        self.receipts = state.receipts
        self.lastSyncedAt = state.updatedAt

        NotificationCenter.default.addObserver(
            forName: NSUbiquitousKeyValueStore.didChangeExternallyNotification,
            object: NSUbiquitousKeyValueStore.default,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor in
                self?.reload()
            }
        }
    }

    func reload() {
        let state = storage.loadLatest()
        self.passport = state.passport
        self.receipts = state.receipts
        self.lastSyncedAt = state.updatedAt
    }

    func applyPreset(_ id: PassportPresetId) {
        var next = UserPassport.preset(id)
        next.trust.trustedDomains = passport.trust.trustedDomains
        next.trust.domainOverrides = passport.trust.domainOverrides
        self.passport = next
        save()
    }

    func save() {
        passport.configured = true
        let now = ISO8601DateFormatter().string(from: Date())
        lastSyncedAt = now
        storage.save(
            SyncedPassportState(passport: passport, receipts: receipts, updatedAt: now)
        )
    }

    func revoke(siteId: String) {
        let updated = storage.revokeDomain(siteId)
        self.passport = updated.passport
        self.receipts = updated.receipts
        self.lastSyncedAt = updated.updatedAt
    }
}

@main
struct ConsentPassportApp: App {
    @StateObject private var vm = PassportAppViewModel()

    var body: some Scene {
        WindowGroup {
            TabView {
                OnboardingPatternsView(vm: vm)
                    .tabItem {
                        Label("Pasaporte", systemImage: "checkmark.shield")
                    }

                ReceiptsLedgerView(vm: vm)
                    .tabItem {
                        Label("Recibos RGPD", systemImage: "doc.text.magnifyingglass")
                    }

                SafariSetupGuideView()
                    .tabItem {
                        Label("Activar Safari", systemImage: "safari")
                    }
            }
            .tint(Color(red: 0.075, green: 0.227, blue: 0.486))
        }
    }
}
