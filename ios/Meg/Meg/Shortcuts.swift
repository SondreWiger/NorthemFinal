import AppIntents

// Siri and Shortcuts phrases. The intents themselves are in Common/Intents.swift,
// shared with the widgets and Control Center.

struct MegShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: WaterIntent(), phrases: ["Vann i \(.applicationName)", "Logg vann i \(.applicationName)"], shortTitle: "Vann", systemImageName: "drop.fill")
    AppShortcut(intent: UrgeIntent(), phrases: ["Trang i \(.applicationName)", "Trang motstått i \(.applicationName)"], shortTitle: "Trang motstått", systemImageName: "hand.raised.fill")
    AppShortcut(intent: DumbNowIntent(), phrases: ["Gjør telefonen dum med \(.applicationName)"], shortTitle: "Dum nå", systemImageName: "lock.fill")
  }
}
