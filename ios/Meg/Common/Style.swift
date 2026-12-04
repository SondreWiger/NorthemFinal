import SwiftUI

// The website's look, shared by the app and the widgets.

extension Color {
  static let goal = Color(red: 1, green: 0.176, blue: 0.176)
  static let bg2 = Color(white: 0.07)
  static let line = Color(white: 0.15)
  init(hex: String) {
    var v: UInt64 = 0; Scanner(string: hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))).scanHexInt64(&v)
    self.init(red: Double((v >> 16) & 255) / 255, green: Double((v >> 8) & 255) / 255, blue: Double(v & 255) / 255)
  }
}

extension Font {
  /// The website's look: huge, black-weight, tight.
  static func huge(_ s: CGFloat) -> Font { .system(size: s, weight: .black, design: .default) }
  static let label = Font.system(size: 11, weight: .heavy, design: .monospaced)
}

struct Label2: View {
  let t: String
  init(_ t: String) { self.t = t }
  var body: some View { Text(t.uppercased()).font(.label).tracking(1).foregroundStyle(.secondary) }
}
