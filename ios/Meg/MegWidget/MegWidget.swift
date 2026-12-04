import AppIntents
import SwiftUI
import WidgetKit

// Home screen, lock screen and Control Center. Everything is drawn from the snapshot the app
// keeps in the app group, so nothing here waits on the network. The buttons run the shared
// App Intents (Common/Intents.swift) in this extension.

@main
struct MegWidgets: WidgetBundle {
  var body: some Widget {
    DaysWidget()
    TodayWidget()
    if #available(iOS 18, *) {
      DumbNowControl()
      WaterControl()
      UrgeControl()
    }
  }
}

// MARK: - timeline

struct Entry: TimelineEntry {
  let date: Date
  let snap: Snapshot

  var policy: Policy { snap.policy }
  var nextStart: Date { policy.nextStart(after: date) }
  var nextEnd: Date { policy.nextEnd(after: date) }
  /// Inside the window, or "Gå dum nå" was pressed and the shield is still on.
  var shutdown: Bool { policy.contains(date) || (snap.shielded && Shield.isOn && date < snap.policy.nextEnd(after: snap.updatedAt)) }
  var first: Snapshot.Addiction? { snap.addictions.first }
  func days(_ a: Snapshot.Addiction) -> Int { Meg.daysClean(since: a.clean_since, at: date) }
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: .now, snap: .preview) }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    let s = Snapshot.current
    completion(Entry(date: .now, snap: context.isPreview && s.updatedAt == .distantPast ? .preview : s))
  }
  /// One entry per hour, plus exact entries when the window opens and closes and when the first
  /// counter ticks over, so the widget flips on time without the app running.
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    let s = Snapshot.current, now = Date.now, p = s.policy
    var dates: Set<Date> = [now, p.nextStart(after: now), p.nextEnd(after: now)]
    for h in 1...12 { dates.insert(Calendar.current.date(byAdding: .hour, value: h, to: now)!) }
    if let a = s.addictions.first {
      let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
      if let since = f.date(from: a.clean_since) ?? ISO8601DateFormatter().date(from: a.clean_since) {
        dates.insert(since.addingTimeInterval(Double(a.days + 1) * 86400))
      }
    }
    let entries = dates.filter { $0 >= now && $0 <= now.addingTimeInterval(86400) }.sorted().map { Entry(date: $0, snap: s) }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

extension Snapshot {
  static var preview: Snapshot {
    var s = Snapshot()
    s.water = 4
    s.addictions = [.init(id: UUID(), name: "Snus", color: "#FF2D2D", clean_since: ISO8601DateFormatter().string(from: .now.addingTimeInterval(-23 * 86400)), best_days: 31)]
    s.updatedAt = .now
    return s
  }
}

// MARK: - "Dager rene"

struct DaysWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "meg.days", provider: Provider()) { DaysView(e: $0) }
      .configurationDisplayName("Dager rene")
      .description("Hvor mange dager du har holdt deg ren.")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}

struct DaysView: View {
  let e: Entry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group {
      switch family {
      case .accessoryInline: inline
      case .accessoryCircular: circular
      case .accessoryRectangular: rectangular
      case .systemMedium: medium.megDark()
      default: small.megDark()
      }
    }
    .containerBackground(for: .widget) { Color.black }
  }

  private var inline: some View {
    let d = e.first.map { "\(e.days($0)) dager rene" } ?? "Meg"
    return Text(e.shutdown ? "\(d) · SHUTDOWN" : "\(d) · shutdown \(e.snap.dumb_from.prefix(5))")
  }

  private var circular: some View {
    ZStack {
      AccessoryWidgetBackground()
      VStack(spacing: -2) {
        Text(e.first.map { "\(e.days($0))" } ?? "–").font(.system(size: 22, weight: .black)).minimumScaleFactor(0.5)
        Text("DAGER").font(.system(size: 8, weight: .heavy, design: .monospaced))
      }
    }
  }

  private var rectangular: some View {
    VStack(alignment: .leading, spacing: 0) {
      if let a = e.first {
        Text(a.name.uppercased()).font(.system(size: 11, weight: .heavy, design: .monospaced))
        Text("\(e.days(a))").font(.system(size: 30, weight: .black)).minimumScaleFactor(0.6)
        Text("dager rene · rekord \(max(a.best_days, e.days(a)))").font(.system(size: 11, weight: .semibold))
      } else {
        Text("MEG").font(.system(size: 11, weight: .heavy, design: .monospaced))
        Text("Ingen teller ennå").font(.headline)
      }
    }.frame(maxWidth: .infinity, alignment: .leading)
  }

  private var small: some View {
    VStack(alignment: .leading, spacing: 2) {
      if let a = e.first {
        counter(a, size: 64)
      } else {
        Label2("Dager rene"); Spacer(); Text("Lag en teller på meg.northem.group").font(.footnote)
      }
    }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }

  private var medium: some View {
    HStack(alignment: .top, spacing: 14) {
      ForEach(e.snap.addictions.prefix(3), id: \.id) { a in counter(a, size: e.snap.addictions.count > 2 ? 40 : 52) }
      if e.snap.addictions.isEmpty { small }
    }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }

  private func counter(_ a: Snapshot.Addiction, size: CGFloat) -> some View {
    let c = Color(hex: a.color)
    return VStack(alignment: .leading, spacing: 2) {
      Text(a.name.uppercased()).font(.label).tracking(1).foregroundStyle(c).lineLimit(1)
      Spacer(minLength: 0)
      Text("\(e.days(a))").font(.huge(size)).tracking(-2).foregroundStyle(c).minimumScaleFactor(0.4).lineLimit(1)
      Label2("dager · rekord \(max(a.best_days, e.days(a)))").lineLimit(1).minimumScaleFactor(0.7)
    }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }
}

// MARK: - "I dag"

struct TodayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "meg.today", provider: Provider()) { TodayView(e: $0) }
      .configurationDisplayName("I dag")
      .description("Vann, trang motstått og nedtelling til shutdown.")
      .supportedFamilies([.systemSmall, .systemMedium])
  }
}

struct TodayView: View {
  let e: Entry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group { family == .systemMedium ? AnyView(medium) : AnyView(small) }
      .megDark()
      .containerBackground(for: .widget) { Color.black }
  }

  private var small: some View {
    VStack(alignment: .leading, spacing: 6) {
      water
      Spacer(minLength: 0)
      countdown(compact: true)
    }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
  }

  private var medium: some View {
    HStack(alignment: .top, spacing: 12) {
      VStack(alignment: .leading, spacing: 6) {
        water
        Spacer(minLength: 0)
        countdown(compact: false)
      }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
      Button(intent: UrgeIntent()) {
        VStack(spacing: 4) {
          if let a = e.first { Text("\(e.days(a))").font(.huge(30)).foregroundStyle(Color(hex: a.color)) }
          Text("TRANG\nMOTSTÅTT").font(.system(size: 12, weight: .black)).multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.white).foregroundStyle(.black).clipShape(RoundedRectangle(cornerRadius: 14))
      }.buttonStyle(.plain).frame(width: 110)
    }
  }

  private var water: some View {
    HStack(alignment: .center) {
      VStack(alignment: .leading, spacing: 0) {
        Label2("Vann")
        Text("\(e.snap.water)").font(.huge(44)).tracking(-2).contentTransition(.numericText())
      }
      Spacer(minLength: 4)
      Button(intent: WaterIntent()) {
        Image(systemName: "plus").font(.system(size: 18, weight: .black))
          .frame(width: 40, height: 40).background(Color.goal).foregroundStyle(.black).clipShape(Circle())
      }.buttonStyle(.plain)
    }
  }

  @ViewBuilder private func countdown(compact: Bool) -> some View {
    if e.shutdown {
      VStack(alignment: .leading, spacing: 0) {
        Text("SHUTDOWN.").font(.huge(compact ? 20 : 26)).foregroundStyle(Color.goal).minimumScaleFactor(0.6).lineLimit(1)
        Label2("Dum til \(e.snap.dumb_until.prefix(5))")
      }
    } else {
      VStack(alignment: .leading, spacing: 0) {
        Label2("Shutdown om")
        Text(e.nextStart, style: .relative).font(.system(size: compact ? 15 : 18, weight: .black)).lineLimit(1).minimumScaleFactor(0.6)
      }
    }
  }
}

extension View {
  /// The home screen widgets are always black, whatever the phone's appearance.
  func megDark() -> some View { environment(\.colorScheme, .dark).environment(\.locale, Locale(identifier: "nb_NO")).foregroundStyle(.white) }
}

// MARK: - Control Center (iOS 18)

@available(iOS 18, *)
struct DumbNowControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "meg.control.dumb") {
      ControlWidgetButton(action: DumbNowIntent()) { Label("Dum nå", systemImage: "lock.fill") }
    }.displayName("Dum nå").description("Gjør telefonen dum til perioden slutter.")
  }
}

@available(iOS 18, *)
struct WaterControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "meg.control.water") {
      ControlWidgetButton(action: WaterIntent()) { Label("+ vann", systemImage: "drop.fill") }
    }.displayName("+ vann").description("Logg et glass vann.")
  }
}

@available(iOS 18, *)
struct UrgeControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "meg.control.urge") {
      ControlWidgetButton(action: UrgeIntent()) { Label("Trang motstått", systemImage: "hand.raised.fill") }
    }.displayName("Trang motstått").description("Logg en motstått trang.")
  }
}
