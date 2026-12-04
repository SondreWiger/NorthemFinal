import ManagedSettings
import Foundation

/// The secondary button never unlocks anything. It only counts, logs and nags.
final class ActionHandler: ShieldActionDelegate {
  override func handle(action: ShieldAction, for application: ApplicationToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(action, completionHandler) }
  override func handle(action: ShieldAction, for webDomain: WebDomainToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(action, completionHandler) }
  override func handle(action: ShieldAction, for category: ActivityCategoryToken, completionHandler: @escaping (ShieldActionResponse) -> Void) { respond(action, completionHandler) }

  private func respond(_ action: ShieldAction, _ done: @escaping (ShieldActionResponse) -> Void) {
    switch action {
    case .primaryButtonPressed:
      Local.queue("gave_in_to_rules")
      done(.close)
    case .secondaryButtonPressed:
      Local.attempts += 1
      Local.queue("tried_to_open", ["attempt": String(Local.attempts)])
      Notify.now("Logget.", "Forsøk nr. \(Local.attempts) i kveld. Du ser det i Meg i morgen.")
      done(.defer) // redraw the shield with the new, meaner text
    @unknown default:
      done(.close)
    }
  }
}
