import FamilyControls
import Foundation

@MainActor final class ScreenTime: ObservableObject {
  @Published var status = AuthorizationCenter.shared.authorizationStatus
  @Published var policy = Local.policy
  @Published var pending = Local.pending

  var approved: Bool { status == .approved }

  /// Asks for Screen Time access for this phone's own user. Face ID / code is needed to take it away again.
  func authorize() async {
    do { try await AuthorizationCenter.shared.requestAuthorization(for: .individual) }
    catch { Local.queue("auth_failed", ["error": String(describing: error)]) }
    status = AuthorizationCenter.shared.authorizationStatus
    Local.queue(approved ? "auth_ok" : "auth_denied")
  }

  /// Pull the policy from the website and arm the phone.
  /// Inside the window you can make it stricter, never looser: that waits until morning.
  func sync() async {
    await Api.flush()
    if let p = try? await Api.policy(), p != Local.policy {
      let old = Local.policy
      if old.contains() && p.isLooser(than: old) {
        Local.pending = p
        Local.queue("policy_deferred")
      } else {
        Local.policy = p; Local.pending = nil
        Local.queue("policy_changed", ["strict": String(p.strict), "from": p.dumb_from, "until": p.dumb_until])
      }
    }
    policy = Local.policy; pending = Local.pending
    arm()
    Snap.savePhone()
  }

  func arm() {
    guard approved else { return }
    Schedule.start(policy)
    // If we are already inside the window, don't wait for tomorrow's start event.
    if policy.contains() { Shield.apply(policy) } else if Shield.isOn { Shield.clear() }
    Snap.savePhone()
  }

  /// The Action-button panic switch: dumb now, until the window ends tomorrow morning.
  func goDumbNow() {
    guard approved else { return }
    Shield.apply(policy)
    Local.queue("manual_dumb")
    Snap.savePhone()
  }

  func setAllowed(_ s: FamilyActivitySelection) { Local.allowed = s; if Shield.isOn { Shield.apply(policy) } }
  func setMild(_ s: FamilyActivitySelection) { Local.mild = s; if Shield.isOn { Shield.apply(policy) } }
}
