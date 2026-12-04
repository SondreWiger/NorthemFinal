import Foundation
import FamilyControls
import ManagedSettings
import UserNotifications

/// Shared by the app and all three extensions through the app group.
enum Meg {
  static let group = "group.group.northem.meg"
  static let defaults = UserDefaults(suiteName: group) ?? .standard
}

// MARK: - The phone policy (mirrors the me_device row the website edits)

struct Policy: Codable, Equatable {
  var dumb_from: String = "21:15:00"
  var dumb_until: String = "07:15:00"
  var strict: Int = 2
  var nag_minutes: Int = 10
  var deny_app_removal: Bool = true
  var allow_note: String?

  var from: DateComponents { Self.comps(dumb_from) }
  var until: DateComponents { Self.comps(dumb_until) }
  var fromMin: Int { (from.hour ?? 0) * 60 + (from.minute ?? 0) }
  var untilMin: Int { (until.hour ?? 0) * 60 + (until.minute ?? 0) }

  /// The window usually crosses midnight (21:15 → 07:15).
  func contains(_ date: Date = .now) -> Bool {
    let c = Calendar.current.dateComponents([.hour, .minute], from: date)
    let m = (c.hour ?? 0) * 60 + (c.minute ?? 0)
    return fromMin <= untilMin ? (m >= fromMin && m < untilMin) : (m >= fromMin || m < untilMin)
  }
  /// Minutes the window lasts. Used to decide whether a change is a loosening.
  var length: Int { (untilMin - fromMin + 1440) % 1440 }
  /// A change made inside the window that would make it easier is postponed to tomorrow.
  func isLooser(than o: Policy) -> Bool { strict < o.strict || length < o.length || (!deny_app_removal && o.deny_app_removal) || nag_minutes > o.nag_minutes }

  private static func comps(_ s: String) -> DateComponents {
    let p = s.split(separator: ":").compactMap { Int($0) }
    return DateComponents(hour: p.first ?? 0, minute: p.count > 1 ? p[1] : 0)
  }
}

struct PendingEvent: Codable { var kind: String; var at: Date; var detail: [String: String] }

/// Small local store in the app group. Extensions have no network, so they queue events here
/// and the app sends them to me_device_events when it next runs.
enum Local {
  static var policy: Policy { get { read("policy") ?? Policy() } set { write(newValue, "policy") } }
  static var pending: Policy? { get { read("pending") } set { write(newValue, "pending") } }
  /// Apps that stay open in every mode (Phone, Messages, Maps, BankID ...). Picked once in the app.
  static var allowed: FamilyActivitySelection { get { read("allowed") ?? FamilyActivitySelection() } set { write(newValue, "allowed") } }
  /// What mild mode blocks (social, games, video). Picked once in the app.
  static var mild: FamilyActivitySelection { get { read("mild") ?? FamilyActivitySelection() } set { write(newValue, "mild") } }

  /// How many times tonight you tried to get past the shield. Resets when the window ends.
  static var attempts: Int { get { Meg.defaults.integer(forKey: "attempts") } set { Meg.defaults.set(newValue, forKey: "attempts") } }

  static func queue(_ kind: String, _ detail: [String: String] = [:]) {
    var q: [PendingEvent] = read("queue") ?? []
    q.append(.init(kind: kind, at: .now, detail: detail))
    write(Array(q.suffix(300)), "queue")
  }
  static func drain() -> [PendingEvent] { let q: [PendingEvent] = read("queue") ?? []; write([PendingEvent](), "queue"); return q }
  static func requeue(_ q: [PendingEvent]) { write(q + (read("queue") ?? []), "queue") }

  private static func read<T: Decodable>(_ k: String) -> T? { Meg.defaults.data(forKey: k).flatMap { try? JSONDecoder().decode(T.self, from: $0) } }
  private static func write<T: Encodable>(_ v: T?, _ k: String) { Meg.defaults.set(v.flatMap { try? JSONEncoder().encode($0) }, forKey: k) }
}

// MARK: - The shield itself

enum Shield {
  static let store = ManagedSettingsStore(named: .init("meg.dumb"))

  /// 1 mild: what you picked as "mild". 2 strict: every app except the allowed ones.
  /// 3 brutal: also every website, in Safari and inside other apps.
  static func apply(_ p: Policy = Local.policy) {
    let allowed = Local.allowed.applicationTokens
    store.clearAllSettings()
    switch p.strict {
    case 1:
      let m = Local.mild
      store.shield.applications = m.applicationTokens.isEmpty ? nil : m.applicationTokens
      store.shield.applicationCategories = m.categoryTokens.isEmpty ? nil : .specific(m.categoryTokens, except: allowed)
      store.shield.webDomains = m.webDomainTokens.isEmpty ? nil : m.webDomainTokens
    case 2:
      store.shield.applicationCategories = .all(except: allowed)
    default:
      store.shield.applicationCategories = .all(except: allowed)
      store.shield.webDomainCategories = .all()
    }
    store.application.denyAppRemoval = p.deny_app_removal
    // No cheating by moving the clock back.
    store.dateAndTime.requireAutomaticDateAndTime = true
    Meg.defaults.set(true, forKey: "shielded")
  }

  static func clear() {
    store.clearAllSettings()
    Meg.defaults.set(false, forKey: "shielded")
  }
  static var isOn: Bool { Meg.defaults.bool(forKey: "shielded") }
}

// MARK: - Notifications

enum Notify {
  static func now(_ title: String, _ body: String) {
    let c = UNMutableNotificationContent()
    c.title = title; c.body = body; c.sound = .default; c.interruptionLevel = .timeSensitive
    UNUserNotificationCenter.current().add(.init(identifier: UUID().uuidString, content: c, trigger: nil))
  }

  static let lines = [
    "Legg fra deg telefonen. Regel 1.",
    "Du er ikke på Delta-nivå når du scroller kl. {t}.",
    "330 skvadron venter ikke på deg. Sov.",
    "Telefonen ut av soverommet. Nå.",
    "Hver time du sover nå er en bedre 3000 m i morgen.",
    "Ingen diskusjon med deg selv. Bare følg systemet.",
    "Kaldt vann i ansiktet, stikkord på papir, legg deg.",
    "Du er fortsatt våken. Det blir logget.",
  ]

  /// Repeating reminders every `nag_minutes` through the window. iOS keeps at most 64 pending,
  /// so we cap at 60 and keep a few slots free.
  static func scheduleNags(_ p: Policy) {
    let c = UNUserNotificationCenter.current()
    c.removePendingNotificationRequests(withIdentifiers: (0..<64).map { "nag-\($0)" })
    let step = max(2, p.nag_minutes)
    // The first one fires one step after the window opens; the monitor posts the opening one.
    var m = p.fromMin + step, i = 0
    while i < 60, (m - p.fromMin + 1440) % 1440 < p.length {
      let hh = (m / 60) % 24, mm = m % 60
      let n = UNMutableNotificationContent()
      n.title = "SHUTDOWN."
      n.body = lines[i % lines.count].replacingOccurrences(of: "{t}", with: String(format: "%02d:%02d", hh, mm))
      n.sound = .default; n.interruptionLevel = .timeSensitive
      let trigger = UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: hh, minute: mm), repeats: true)
      c.add(.init(identifier: "nag-\(i)", content: n, trigger: trigger))
      m += step; i += 1
    }
  }
}
