import Foundation

/// What the widgets show. The app writes it after every load, sync and quick action; the widgets
/// only ever read it, so they never wait on the network.
struct Snapshot: Codable, Equatable {
  struct Addiction: Codable, Equatable, Hashable {
    var id: UUID
    var name: String
    var color: String
    var clean_since: String
    var best_days: Int
    var days: Int { Meg.daysClean(since: clean_since) }
  }

  var water = 0
  var mood: Int?
  var energy: Int?
  var addictions: [Addiction] = []
  var dumb_from = "21:15:00"
  var dumb_until = "07:15:00"
  var strict = 2
  var shielded = false
  var updatedAt = Date.distantPast

  var policy: Policy { var p = Policy(); p.dumb_from = dumb_from; p.dumb_until = dumb_until; p.strict = strict; return p }

  static var current: Snapshot {
    get { Meg.defaults.data(forKey: "snapshot").flatMap { try? JSONDecoder().decode(Snapshot.self, from: $0) } ?? Snapshot() }
    set { Meg.defaults.set(try? JSONEncoder().encode(newValue), forKey: "snapshot") }
  }
}

extension Meg {
  /// Whole days since `clean_since` (ISO 8601, as Supabase returns it).
  static func daysClean(since s: String, at now: Date = .now) -> Int {
    let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let d = f.date(from: s) ?? ISO8601DateFormatter().date(from: s) ?? now
    return max(0, Int(now.timeIntervalSince(d) / 86400))
  }
}

extension Policy {
  /// The next time the dumb window opens / closes after `d`.
  func nextStart(after d: Date = .now) -> Date { Self.next(from, after: d) }
  func nextEnd(after d: Date = .now) -> Date { Self.next(until, after: d) }
  private static func next(_ c: DateComponents, after d: Date) -> Date {
    Calendar.current.nextDate(after: d, matching: DateComponents(hour: c.hour, minute: c.minute), matchingPolicy: .nextTime) ?? d
  }
}
