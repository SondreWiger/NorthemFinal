import DeviceActivity
import Foundation

extension DeviceActivityName { static let dumb = Self("meg.dumb") }

enum Schedule {
  /// One repeating daily window. iOS handles windows that cross midnight.
  static func start(_ p: Policy) {
    let center = DeviceActivityCenter()
    center.stopMonitoring([.dumb])
    let s = DeviceActivitySchedule(intervalStart: p.from, intervalEnd: p.until, repeats: true, warningTime: DateComponents(minute: 15))
    do { try center.startMonitoring(.dumb, during: s) } catch { Local.queue("schedule_failed", ["error": String(describing: error)]) }
    Notify.scheduleNags(p)
  }
}
