import SwiftUI
import UserNotifications
import BackgroundTasks

@main
struct MegApp: App {
  @StateObject private var st = ScreenTime()
  @Environment(\.scenePhase) private var phase

  var body: some Scene {
    WindowGroup {
      Root().environmentObject(st).preferredColorScheme(.dark).tint(.goal)
        .task { _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) }
    }
    .onChange(of: phase) { _, p in
      if p == .active { Task { await st.sync() } }
      if p == .background { Self.scheduleRefresh() }
    }
    .backgroundTask(.appRefresh(Self.refreshID)) { await st.sync(); Self.scheduleRefresh() }
  }

  nonisolated static let refreshID = "group.northem.meg.sync"
  /// iOS decides when; we ask for roughly every half hour so policy changes and queued events move.
  nonisolated static func scheduleRefresh() {
    let r = BGAppRefreshTaskRequest(identifier: refreshID)
    r.earliestBeginDate = .now.addingTimeInterval(30 * 60)
    try? BGTaskScheduler.shared.submit(r)
  }
}
