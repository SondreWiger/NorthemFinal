import Foundation
import Supabase

/// Talks straight to Supabase with the logged-in user's token. RLS (me_is_owner) does the gatekeeping,
/// exactly like the website, so only sondre@northem.no gets data back.
enum Api {
  /// One client for the app and the widget extension. The session lives in the app group, so the
  /// widget's buttons and Control Center are logged in as soon as the app is.
  static let client: SupabaseClient = {
    let info = Bundle.main.infoDictionary ?? [:]
    let host = info["SUPABASE_HOST"] as? String ?? ""
    let key = info["SUPABASE_ANON_KEY"] as? String ?? ""
    // Only the app refreshes tokens in the background; two processes rotating the same refresh
    // token would log each other out. The widget still refreshes on demand when it needs to.
    let isApp = Bundle.main.bundlePath.hasSuffix(".app")
    return SupabaseClient(
      supabaseURL: URL(string: "https://\(host)")!, supabaseKey: key,
      options: .init(auth: .init(storage: GroupAuthStorage(), autoRefreshToken: isApp))
    )
  }()

  static var signedIn: Bool { client.auth.currentSession != nil }
  static func signIn(_ email: String, _ password: String) async throws { try await client.auth.signIn(email: email, password: password) }
  static func signOut() async { try? await client.auth.signOut() }

  /// Today in Oslo, as the website counts it.
  static var today: String {
    let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian)
    f.timeZone = TimeZone(identifier: "Europe/Oslo"); f.dateFormat = "yyyy-MM-dd"
    return f.string(from: .now)
  }

  // MARK: policy + events

  static func policy() async throws -> Policy? {
    let rows: [Policy] = try await client.from("me_device")
      .select("dumb_from,dumb_until,strict,nag_minutes,deny_app_removal,allow_note").limit(1).execute().value
    return rows.first
  }

  private struct EventRow: Encodable { let kind: String; let at: Date; let detail: [String: String] }
  /// Sends what the extensions queued while the app was closed.
  static func flush() async {
    let q = Local.drain()
    guard !q.isEmpty else { return }
    do { try await client.from("me_device_events").insert(q.map { EventRow(kind: $0.kind, at: $0.at, detail: $0.detail) }).execute() }
    catch { Local.requeue(q) }
  }

  // MARK: day

  struct Day: Codable { var water: Int?; var mood: Int?; var energy: Int? }
  static func day() async throws -> Day {
    let rows: [Day] = try await client.from("me_days").select("water,mood,energy").eq("day", value: today).limit(1).execute().value
    return rows.first ?? Day()
  }
  private struct DayPatch: Encodable { let day: String; var water: Int?; var mood: Int?; var energy: Int? }
  static func patchDay(water: Int? = nil, mood: Int? = nil, energy: Int? = nil) async throws {
    // Upsert on the (user_id, day) key; user_id defaults to auth.uid() in the database.
    let p = DayPatch(day: today, water: water, mood: mood, energy: energy)
    try await client.from("me_days").upsert(p, onConflict: "user_id,day").execute()
  }

  // MARK: addictions

  struct Addiction: Codable, Identifiable { let id: UUID; let name: String; let color: String; let clean_since: String; let best_days: Int
    var days: Int { Meg.daysClean(since: clean_since) }
  }
  static func addictions() async throws -> [Addiction] {
    try await client.from("me_addictions").select("id,name,color,clean_since,best_days").eq("archived", value: false).order("sort").execute().value
  }
  private struct Urge: Encodable { let addiction_id: UUID; let kind: String }
  static func urge(_ id: UUID) async throws { try await client.from("me_addiction_events").insert(Urge(addiction_id: id, kind: "urge")).execute() }

  // MARK: food

  private struct Meal: Encodable { let day: String; let kind: String; let what: String; let quality: String }
  static func meal(_ what: String, quality: String) async throws {
    let h = Calendar.current.component(.hour, from: .now)
    let kind = h < 10 ? "frokost" : h < 14 ? "lunsj" : h < 19 ? "middag" : "kvelds"
    try await client.from("me_meals").insert(Meal(day: today, kind: kind, what: what, quality: quality)).execute()
  }
}

/// Auth session storage in the app group's UserDefaults, readable by the app and the widget.
/// Sessions saved by older builds sit in the app's own Keychain; they are moved over on first read.
struct GroupAuthStorage: AuthLocalStorage {
  private var d: UserDefaults { Meg.defaults }
  private func k(_ key: String) -> String { "auth." + key }

  func store(key: String, value: Data) throws { d.set(value, forKey: k(key)) }
  func retrieve(key: String) throws -> Data? {
    if let v = d.data(forKey: k(key)) { return v }
    let old = KeychainLocalStorage()
    guard let v = try? old.retrieve(key: key) else { return nil }
    d.set(v, forKey: k(key)); try? old.remove(key: key)
    return v
  }
  func remove(key: String) throws { d.removeObject(forKey: k(key)) }
}
