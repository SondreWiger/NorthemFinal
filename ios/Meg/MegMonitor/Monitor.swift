import DeviceActivity
import ManagedSettings
import Foundation


/// iOS wakes this extension at the window edges, also when Meg itself is closed.
final class Monitor: DeviceActivityMonitor {
  override func intervalWillStartWarning(for activity: DeviceActivityName) {
    super.intervalWillStartWarning(for: activity)
    Notify.now("15 minutter til shutdown", "Avslutt det du holder på med. Telefonen blir dum kl. \(Local.policy.dumb_from.prefix(5)).")
  }

  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    Local.attempts = 0
    Shield.apply()
    Local.queue("shield_on", ["strict": String(Local.policy.strict)])
    Notify.now("SHUTDOWN.", "Regel 1. Telefonen er dum nå. Skriv stikkord, kaldt vann, telefonen ut av soverommet.")
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    Shield.clear()
    Local.queue("shield_off", ["attempts": String(Local.attempts)])
    // A loosening you made last night takes effect now, not then.
    if let p = Local.pending {
      Local.policy = p; Local.pending = nil
      Schedule.start(p)
      Local.queue("policy_applied")
    }
  }
}
