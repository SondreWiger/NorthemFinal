import Foundation
import WidgetKit

/// Writes the widget snapshot and tells WidgetKit to redraw.
enum Snap {
  static func update(_ f: (inout Snapshot) -> Void) {
    var s = Snapshot.current
    f(&s)
    s.updatedAt = .now
    Snapshot.current = s
    WidgetCenter.shared.reloadAllTimelines()
  }

  static func save(day: Api.Day) {
    update { $0.water = day.water ?? 0; $0.mood = day.mood; $0.energy = day.energy }
  }
  static func save(addictions: [Api.Addiction]) {
    update { $0.addictions = addictions.map { .init(id: $0.id, name: $0.name, color: $0.color, clean_since: $0.clean_since, best_days: $0.best_days) } }
  }
  /// Policy and shield state, from the local copy the app and extensions keep.
  static func savePhone() {
    let p = Local.policy
    update { $0.dumb_from = p.dumb_from; $0.dumb_until = p.dumb_until; $0.strict = p.strict; $0.shielded = Shield.isOn }
  }
}
