import ManagedSettings
import ManagedSettingsUI
import UIKit

/// The screen you hit when you open a blocked app. It gets meaner the more you try.
final class ShieldConfig: ShieldConfigurationDataSource {
  override func configuration(shielding application: Application) -> ShieldConfiguration { make(application.localizedDisplayName) }
  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { make(application.localizedDisplayName) }
  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { make(webDomain.domain) }
  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { make(webDomain.domain) }

  private static let red = UIColor(red: 1, green: 0.176, blue: 0.176, alpha: 1)

  private func make(_ name: String?) -> ShieldConfiguration {
    let n = Local.attempts
    let what = name ?? "Den appen"
    let sub: String
    switch n {
    case 0: sub = "\(what) er stengt til \(Local.policy.dumb_until.prefix(5)). Regel 1: stopp, stikkord, legg deg."
    case 1...2: sub = "Forsøk nr. \(n + 1) i kveld. Det havner i loggen din i morgen."
    case 3...5: sub = "\(n + 1) forsøk. Er det dette Delta-kandidaten gjør kl. \(Self.clock())?"
    default: sub = "\(n + 1) forsøk. Du vet svaret. Telefonen ut av rommet."
    }
    return ShieldConfiguration(
      backgroundBlurStyle: .dark,
      backgroundColor: .black,
      icon: nil,
      title: .init(text: "SHUTDOWN.", color: Self.red),
      subtitle: .init(text: sub, color: .white),
      primaryButtonLabel: .init(text: "Ok. Jeg legger meg.", color: .black),
      primaryButtonBackgroundColor: Self.red,
      secondaryButtonLabel: .init(text: "Jeg trenger den (logges)", color: .gray)
    )
  }
  private static func clock() -> String { let f = DateFormatter(); f.dateFormat = "HH:mm"; return f.string(from: .now) }
}
