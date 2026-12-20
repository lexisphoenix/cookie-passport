import SwiftUI
import PassportCore

struct ReceiptsLedgerView: View {
    @ObservedObject var vm: PassportAppViewModel

    var body: some View {
        NavigationStack {
            Group {
                if vm.receipts.isEmpty {
                    ContentUnavailableView(
                        "Sin recibos RGPD todavía",
                        systemImage: "doc.text.magnifyingglass",
                        description: Text("Cuando navegues en Safari con la extensión activa, cada consentimiento auditable aparecerá aquí con revocación en 1 clic.")
                    )
                } else {
                    List {
                        ForEach(vm.receipts) { receipt in
                            VStack(alignment: .leading, spacing: 6) {
                                HStack {
                                    Text(receipt.siteId)
                                        .font(.headline)
                                    Spacer()
                                    if receipt.revokedAt != nil {
                                        Text("Revocado")
                                            .font(.caption.bold())
                                            .padding(.horizontal, 8)
                                            .padding(.vertical, 3)
                                            .background(Color.red.opacity(0.15))
                                            .foregroundStyle(.red)
                                            .clipShape(Capsule())
                                    } else {
                                        Text(receipt.source == "native_sdk" ? "SDK Nativo" : (receipt.cmpName ?? "CMP"))
                                            .font(.caption.bold())
                                            .padding(.horizontal, 8)
                                            .padding(.vertical, 3)
                                            .background(Color.teal.opacity(0.15))
                                            .foregroundStyle(.teal)
                                            .clipShape(Capsule())
                                    }
                                }

                                Text("Analítica: \(receipt.decision.analytics) · Publicidad: \(receipt.decision.marketing) · \(receipt.thirdPartyVendorCount) terceros")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)

                                Text("Recibo: \(receipt.receiptId)")
                                    .font(.caption2.monospaced())
                                    .foregroundStyle(.secondary)

                                if receipt.revokedAt == nil {
                                    Button(role: .destructive) {
                                        vm.revoke(siteId: receipt.siteId)
                                    } label: {
                                        Label("Revocar consentimiento (Art. 7.3)", systemImage: "xmark.circle")
                                            .font(.caption.bold())
                                    }
                                    .padding(.top, 2)
                                }
                            }
                            .padding(.vertical, 4)
                        }
                    }
                }
            }
            .navigationTitle("Recibos RGPD")
            .toolbar {
                Button {
                    vm.reload()
                } label: {
                    Image(systemName: "arrow.clockwise")
                }
            }
        }
    }
}
