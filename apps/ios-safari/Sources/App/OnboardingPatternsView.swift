import SwiftUI
import PassportCore

struct OnboardingPatternsView: View {
    @ObservedObject var vm: PassportAppViewModel
    @State private var newDomain = ""
    @State private var savedBanner = false

    var body: some View {
        NavigationStack {
            Form {
                Section("Perfiles rápidos UE") {
                    Picker("Perfil", selection: Binding(
                        get: { vm.passport.presetId },
                        set: { vm.applyPreset($0) }
                    )) {
                        Text("Equilibrado").tag(PassportPresetId.balanced)
                        Text("Privacidad estricta").tag(PassportPresetId.strictPrivacy)
                        Text("Acceso abierto").tag(PassportPresetId.openAccess)
                        if vm.passport.presetId == .custom {
                            Text("Personalizado").tag(PassportPresetId.custom)
                        }
                    }
                    .pickerStyle(.segmented)
                }

                Section {
                    Toggle("Funcionalidad y preferencias", isOn: $vm.passport.standard.functional)

                    Picker("Analítica", selection: $vm.passport.standard.analytics) {
                        Text("Solo propia (1st-party)").tag(AnalyticsPreference.firstPartyOnly)
                        Text("Completa").tag(AnalyticsPreference.grant)
                        Text("Denegar").tag(AnalyticsPreference.deny)
                    }

                    Picker("Publicidad", selection: $vm.passport.standard.marketing) {
                        Text("Rechazar").tag(MarketingPreference.deny)
                        Text("Solo contextual").tag(MarketingPreference.contextualOnly)
                        Text("Personalizada").tag(MarketingPreference.grant)
                    }

                    Picker("Interés legítimo", selection: $vm.passport.standard.legitimateInterest) {
                        Text("Oponerse siempre").tag(LegitimateInterestPolicy.object)
                        Text("Solo analítica").tag(LegitimateInterestPolicy.analyticsOnly)
                        Text("Permitir").tag(LegitimateInterestPolicy.allow)
                    }
                } header: {
                    Text("Patrón 1 · Webs estándar (Acceso libre)")
                } footer: {
                    Text("Las cookies esenciales siempre permanecen activas según la Directiva ePrivacy.")
                }

                Section {
                    Picker("Acuerdo en prensa", selection: $vm.passport.valueExchange.policy) {
                        Text("Solo contextual (tercera vía UE)").tag(ValueExchangePolicy.contextualForFreeAccess)
                        Text("Aceptar para leer gratis").tag(ValueExchangePolicy.acceptForFreeAccess)
                        Text("Rechazar y ver suscripción").tag(ValueExchangePolicy.rejectAndShowAlternatives)
                        Text("Preguntarme una vez por medio").tag(ValueExchangePolicy.askOnce)
                    }

                    Stepper(
                        "Vigencia: \(vm.passport.valueExchange.consentTtlDays) días",
                        value: $vm.passport.valueExchange.consentTtlDays,
                        in: 15...180,
                        step: 15
                    )
                } header: {
                    Text("Patrón 2 · Intercambio de valor (Aceptar o Pagar)")
                }

                Section {
                    Picker("Límite de terceros", selection: Binding(
                        get: { vm.passport.trust.maxThirdPartyVendors ?? -1 },
                        set: { vm.passport.trust.maxThirdPartyVendors = $0 < 0 ? nil : $0 }
                    )) {
                        Text("Hasta 10 terceros").tag(10)
                        Text("Hasta 20 terceros").tag(20)
                        Text("Hasta 50 terceros").tag(50)
                        Text("Sin límite").tag(-1)
                    }

                    Picker("Si supera el límite", selection: $vm.passport.trust.exceedVendorAction) {
                        Text("Preguntarme una vez").tag(ExceedVendorAction.askOnce)
                        Text("Restringir a esenciales + analítica propia").tag(ExceedVendorAction.restrictToEssential)
                    }

                    HStack {
                        TextField("ej. mitienda.eu", text: $newDomain)
                            .autocorrectionDisabled()
                        Button("Añadir") {
                            let clean = normalizeDomain(newDomain)
                            guard !clean.isEmpty else { return }
                            if !vm.passport.trust.trustedDomains.contains(clean) {
                                vm.passport.trust.trustedDomains.append(clean)
                                vm.save()
                            }
                            newDomain = ""
                        }
                    }

                    ForEach(vm.passport.trust.trustedDomains, id: \.self) { domain in
                        Text(domain)
                    }
                    .onDelete { idx in
                        vm.passport.trust.trustedDomains.remove(atOffsets: idx)
                        vm.save()
                    }
                } header: {
                    Text("Patrón 3 · Confianza y límite de terceros")
                }

                Section {
                    Button {
                        vm.save()
                        savedBanner = true
                    } label: {
                        HStack {
                            Spacer()
                            Label("Guardar y sincronizar vía iCloud", systemImage: "icloud.and.arrow.up")
                                .fontWeight(.semibold)
                            Spacer()
                        }
                    }
                    if savedBanner {
                        Text("Pasaporte sincronizado con Safari y tus dispositivos Apple.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
            }
            .navigationTitle("Pasaporte UE")
        }
    }
}
