import SwiftUI

struct SafariSetupGuideView: View {
    var body: some View {
        NavigationStack {
            List {
                Section("Cómo activar en iPhone / iPad (iOS 17+)") {
                    stepRow(number: "1", title: "Abre Ajustes de iOS", detail: "Ve a Apps → Safari → Extensiones.")
                    stepRow(number: "2", title: "Activa EU Consent Passport", detail: "Habilita el interruptor de la extensión.")
                    stepRow(number: "3", title: "Permite en todos los sitios web", detail: "En Permisos, selecciona «Permitir» para que el Pasaporte negocie antes de mostrar banners.")
                    stepRow(number: "4", title: "Sincronización automática", detail: "Tus 3 patrones y recibos se sincronizan por iCloud entre iPhone, iPad y Mac.")
                }

                Section("Cómo activar en macOS Safari") {
                    stepRow(number: "1", title: "Abre Safari → Ajustes → Extensiones", detail: "Marca la casilla de EU Consent Passport.")
                    stepRow(number: "2", title: "Pulsa «Permitir siempre en todos los sitios»", detail: "Listo: el estándar bilateral queda activo sin clics falsos.")
                }
            }
            .navigationTitle("Activar en Safari")
        }
    }

    private func stepRow(number: String, title: String, detail: String) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Text(number)
                .font(.caption.bold())
                .frame(width: 24, height: 24)
                .background(Color(red: 0.075, green: 0.227, blue: 0.486))
                .foregroundStyle(.white)
                .clipShape(Circle())
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.bold())
                Text(detail).font(.caption).foregroundStyle(.secondary)
            }
        }
        .padding(.vertical, 4)
    }
}
