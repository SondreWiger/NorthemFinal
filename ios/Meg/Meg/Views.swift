import SwiftUI
import FamilyControls
import Supabase

struct Root: View {
  @State private var signedIn = Api.signedIn
  var body: some View {
    if signedIn { Home(signedIn: $signedIn) } else { Login(signedIn: $signedIn) }
  }
}

// MARK: - login (same account as the website)

struct Login: View {
  @Binding var signedIn: Bool
  @State private var email = "sondre@northem.no"
  @State private var password = ""
  @State private var error: String?
  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      Spacer()
      Text("MEG.").font(.huge(96)).tracking(-4)
      Label2("Delta eller 330. Ingen diskusjon.")
      TextField("E-post", text: $email).textContentType(.username).keyboardType(.emailAddress).textInputAutocapitalization(.never).field()
      SecureField("Passord", text: $password).textContentType(.password).field()
      if let error { Text(error).foregroundStyle(Color.goal).font(.footnote) }
      Button { Task { do { try await Api.signIn(email, password); signedIn = true } catch { self.error = Self.message(for: error) } } } label: {
        Text("LOGG INN").font(.system(size: 16, weight: .black)).frame(maxWidth: .infinity).padding(16).background(Color.goal).foregroundStyle(.black).clipShape(Capsule())
      }
      Spacer()
    }.padding(22).background(Color.black)
  }

  /// Only a real invalid-credentials answer from Supabase means wrong e-mail or password.
  static func message(for error: Error) -> String {
    let key = Bundle.main.infoDictionary?["SUPABASE_ANON_KEY"] as? String ?? ""
    if key.isEmpty || key.contains("paste") { return "Appen mangler Supabase-nøkkel (Secrets.xcconfig)." }
    if let e = error as? AuthError, e.errorCode == .invalidCredentials { return "Feil e-post eller passord." }
    return error.localizedDescription
  }
}

// MARK: - home: everything in one screen, one tap each

struct Home: View {
  @Binding var signedIn: Bool
  @EnvironmentObject var st: ScreenTime
  @State private var day = Api.Day()
  @State private var ads: [Api.Addiction] = []
  @State private var meal = ""
  @State private var flash: String?

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 14) {
        header
        if st.policy.contains() { shutdown }
        HStack(spacing: 10) {
          tile("Vann", "\(day.water ?? 0)", "+ GLASS") { let w = (day.water ?? 0) + 1; day.water = w; Snap.save(day: day); try await Api.patchDay(water: w) }
          VStack(alignment: .leading, spacing: 8) { five("Humør", day.mood) { day.mood = $0; Snap.save(day: day); try await Api.patchDay(mood: $0) }; five("Energi", day.energy) { day.energy = $0; Snap.save(day: day); try await Api.patchDay(energy: $0) } }
            .padding(14).frame(maxWidth: .infinity, alignment: .leading).card()
        }
        ForEach(ads) { a in addiction(a) }
        mealBox
        phone
        Button("Logg ut") { Task { await Api.signOut(); Snap.update { $0 = Snapshot() }; signedIn = false } }.font(.footnote).foregroundStyle(.secondary).padding(.top, 20)
      }.padding(16)
    }
    .background(Color.black)
    .overlay(alignment: .top) { if let flash { Text(flash).font(.label).padding(10).background(Color.goal).foregroundStyle(.black).clipShape(Capsule()).padding(.top, 8).transition(.move(edge: .top)) } }
    .task { await load() }
    .refreshable { await load(); await st.sync() }
  }

  private func load() async {
    if let d = try? await Api.day() { day = d; Snap.save(day: d) }
    if let a = try? await Api.addictions() { ads = a; Snap.save(addictions: a) }
    Snap.savePhone()
  }
  private func run(_ msg: String, _ f: @escaping () async throws -> Void) {
    UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
    Task { do { try await f(); show(msg) } catch { show("Fikk ikke lagret") } }
  }
  private func show(_ s: String) { withAnimation { flash = s }; Task { try? await Task.sleep(for: .seconds(1.4)); withAnimation { flash = nil } } }

  private var header: some View {
    VStack(alignment: .leading, spacing: 6) {
      Label2(Date.now.formatted(.dateTime.weekday(.wide).day().month(.wide).locale(Locale(identifier: "nb_NO"))))
      Text("DELTA\nELLER 330.").font(.huge(52)).tracking(-2).lineSpacing(-6)
    }
  }

  private var shutdown: some View {
    VStack(alignment: .leading, spacing: 8) {
      Label2("Regel 1 · telefonen er dum til \(st.policy.dumb_until.prefix(5))")
      Text("SHUTDOWN.").font(.huge(64)).foregroundStyle(Color.goal).minimumScaleFactor(0.5).lineLimit(1)
      Text("Stopp. Stikkord. Reis deg. Kaldt vann. Telefonen ut av soverommet.").font(.subheadline)
    }.padding(18).frame(maxWidth: .infinity, alignment: .leading).background(Color.black)
      .overlay(RoundedRectangle(cornerRadius: 22).stroke(Color.goal, lineWidth: 2))
  }

  private func tile(_ label: String, _ value: String, _ button: String, _ f: @escaping () async throws -> Void) -> some View {
    VStack(alignment: .leading, spacing: 10) {
      Label2(label)
      Text(value).font(.huge(56)).tracking(-2)
      Button { run("+1 \(label.lowercased())", f) } label: { Text(button).font(.system(size: 14, weight: .black)).frame(maxWidth: .infinity).padding(12).background(Color.goal).foregroundStyle(.black).clipShape(Capsule()) }
    }.padding(14).frame(maxWidth: .infinity, alignment: .leading).card()
  }

  private func five(_ label: String, _ v: Int?, _ set: @escaping (Int) async throws -> Void) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Label2(label)
      HStack(spacing: 4) {
        ForEach(1...5, id: \.self) { n in
          Button { run("\(label) \(n)") { try await set(n) } } label: {
            Text("\(n)").font(.system(size: 14, weight: .heavy, design: .monospaced)).frame(maxWidth: .infinity, minHeight: 34)
              .background(v == n ? Color.goal : Color.black).foregroundStyle(v == n ? .black : .secondary)
              .clipShape(RoundedRectangle(cornerRadius: 8)).overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.line))
          }
        }
      }
    }
  }

  private func addiction(_ a: Api.Addiction) -> some View {
    let c = Color(hex: a.color)
    return HStack(alignment: .bottom) {
      VStack(alignment: .leading, spacing: 4) {
        Text(a.name.uppercased()).font(.label).tracking(1).foregroundStyle(c)
        Text("\(a.days)").font(.huge(84)).tracking(-4).foregroundStyle(c)
        Label2("dager rene · rekord \(max(a.best_days, a.days))")
      }
      Spacer()
      Button { run("Trang motstått. Bra.") { try await Api.urge(a.id) } } label: {
        Text("TRANG\nMOTSTÅTT").font(.system(size: 13, weight: .black)).multilineTextAlignment(.center).padding(14).background(Color.white).foregroundStyle(.black).clipShape(RoundedRectangle(cornerRadius: 14))
      }
    }.padding(18).background(Color.black).overlay(RoundedRectangle(cornerRadius: 22).stroke(c, lineWidth: 2))
  }

  private var mealBox: some View {
    VStack(alignment: .leading, spacing: 10) {
      Label2("Måltid nå")
      TextField("Hva spiste du?", text: $meal).field()
      HStack(spacing: 6) {
        ForEach([("bra", "BRA", Color.green), ("ok", "OK", Color.yellow), ("soppel", "SØPPEL", Color.goal)], id: \.0) { q in
          Button { let w = meal; guard !w.isEmpty else { return }; meal = ""; run("Måltid logget") { try await Api.meal(w, quality: q.0) } } label: {
            Text(q.1).font(.system(size: 13, weight: .black)).frame(maxWidth: .infinity).padding(12).background(q.2).foregroundStyle(.black).clipShape(Capsule())
          }
        }
      }
    }.padding(14).card()
  }

  @State private var pickAllowed = false
  @State private var pickMild = false
  @State private var allowed = Local.allowed
  @State private var mild = Local.mild

  private var phone: some View {
    VStack(alignment: .leading, spacing: 12) {
      Label2("Dum-telefon · styres fra meg.northem.group")
      HStack(alignment: .firstTextBaseline) {
        Text("\(st.policy.dumb_from.prefix(5))").font(.huge(40))
        Text("→").font(.huge(28)).foregroundStyle(Color.goal)
        Text("\(st.policy.dumb_until.prefix(5))").font(.huge(40))
      }
      Label2(["", "Mild: sosiale medier og spill", "Streng: alt unntatt det du har tillatt", "Brutal: alt, også nettsider"][min(3, max(1, st.policy.strict))] + " · mas hvert \(st.policy.nag_minutes). min")
      if st.pending != nil { Text("Du prøvde å gjøre reglene slappere i perioden. Det gjelder fra i morgen tidlig.").font(.footnote).foregroundStyle(Color.goal) }
      if !st.approved {
        Button { Task { await st.authorize(); st.arm() } } label: { big("GI MEG SKJERMTID-TILGANG") }
      } else {
        Button { pickAllowed = true } label: { row("Alltid lov", "\(allowed.applicationTokens.count) apper") }
          .familyActivityPicker(isPresented: $pickAllowed, selection: $allowed)
          .onChange(of: allowed) { _, s in st.setAllowed(s) }
        Button { pickMild = true } label: { row("Mild sperrer", "\(mild.applicationTokens.count + mild.categoryTokens.count) valgt") }
          .familyActivityPicker(isPresented: $pickMild, selection: $mild)
          .onChange(of: mild) { _, s in st.setMild(s) }
        Button { st.goDumbNow(); show("Dum til \(st.policy.dumb_until.prefix(5))") } label: { big("GÅ DUM NÅ") }
      }
    }.padding(18).background(Color.black).overlay(RoundedRectangle(cornerRadius: 22).stroke(Color.goal, lineWidth: 2))
  }

  private func big(_ t: String) -> some View { Text(t).font(.system(size: 15, weight: .black)).frame(maxWidth: .infinity).padding(16).background(Color.goal).foregroundStyle(.black).clipShape(Capsule()) }
  private func row(_ a: String, _ b: String) -> some View {
    HStack { Text(a).fontWeight(.heavy); Spacer(); Text(b).font(.label).foregroundStyle(.secondary); Image(systemName: "chevron.right").foregroundStyle(.secondary) }
      .padding(14).background(Color.bg2).clipShape(RoundedRectangle(cornerRadius: 12)).foregroundStyle(.white)
  }
}

extension View {
  func card() -> some View { background(Color.bg2).clipShape(RoundedRectangle(cornerRadius: 16)).overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.line)) }
  func field() -> some View { padding(14).background(Color.black).clipShape(RoundedRectangle(cornerRadius: 10)).overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.line)) }
}
