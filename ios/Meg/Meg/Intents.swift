import AppIntents

// Action button, Back Tap, Control Center, Siri and Shortcuts: the fastest way to log
// is to never open the app.

struct WaterIntent: AppIntent {
  static var title: LocalizedStringResource = "Logg et glass vann"
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let w = ((try? await Api.day())?.water ?? 0) + 1
    try await Api.patchDay(water: w)
    return .result(dialog: "\(w) glass i dag.")
  }
}

struct UrgeIntent: AppIntent {
  static var title: LocalizedStringResource = "Trang motstått"
  func perform() async throws -> some IntentResult & ProvidesDialog {
    guard let a = try await Api.addictions().first else { return .result(dialog: "Ingen teller ennå. Lag en på meg.northem.group.") }
    try await Api.urge(a.id)
    return .result(dialog: "Logget. \(a.days) dager rene. Hold ut.")
  }
}

struct DumbNowIntent: AppIntent {
  static var title: LocalizedStringResource = "Gjør telefonen dum nå"
  @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
    let st = ScreenTime()
    st.goDumbNow()
    return .result(dialog: "Telefonen er dum til \(st.policy.dumb_until.prefix(5)).")
  }
}

struct MegShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: WaterIntent(), phrases: ["Vann i \(.applicationName)", "Logg vann i \(.applicationName)"], shortTitle: "Vann", systemImageName: "drop.fill")
    AppShortcut(intent: UrgeIntent(), phrases: ["Trang i \(.applicationName)", "Trang motstått i \(.applicationName)"], shortTitle: "Trang motstått", systemImageName: "hand.raised.fill")
    AppShortcut(intent: DumbNowIntent(), phrases: ["Gjør telefonen dum med \(.applicationName)"], shortTitle: "Dum nå", systemImageName: "lock.fill")
  }
}
