import AppIntents
import FamilyControls

// Action button, Back Tap, Control Center, widgets, Siri and Shortcuts: the fastest way to log
// is to never open the app. These run in the app or, from a widget or Control Center, in MegWidget.

struct WaterIntent: AppIntent {
  static var title: LocalizedStringResource = "Logg et glass vann"
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let before = Snapshot.current.water
    Snap.update { $0.water = before + 1 }   // the widget shows it at once
    do {
      let w = ((try? await Api.day())?.water ?? before) + 1
      try await Api.patchDay(water: w)
      Snap.update { $0.water = w }
      return .result(dialog: "\(w) glass i dag.")
    } catch {
      Snap.update { $0.water = before }
      throw error
    }
  }
}

struct UrgeIntent: AppIntent {
  static var title: LocalizedStringResource = "Trang motstått"
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let ads = try await Api.addictions()
    Snap.save(addictions: ads)
    guard let a = ads.first else { return .result(dialog: "Ingen teller ennå. Lag en på meg.northem.group.") }
    try await Api.urge(a.id)
    return .result(dialog: "Logget. \(a.days) dager rene. Hold ut.")
  }
}

struct DumbNowIntent: AppIntent {
  static var title: LocalizedStringResource = "Gjør telefonen dum nå"
  /// Same as "Gå dum nå" in the app: shield now, until the window ends next morning.
  @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
    guard AuthorizationCenter.shared.authorizationStatus == .approved else {
      return .result(dialog: "Meg har ikke skjermtid-tilgang ennå. Åpne appen og gi tilgang.")
    }
    let p = Local.policy
    Shield.apply(p)
    Local.queue("manual_dumb")
    Snap.savePhone()
    return .result(dialog: "Telefonen er dum til \(p.dumb_until.prefix(5)).")
  }
}
