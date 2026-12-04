# Meg for iPhone

Native SwiftUI app for meg.northem.group. Two jobs:

1. **Log in one tap.** Water, mood, energy, "trang motstått", a meal. Also from the Action button, Back Tap, Siri and Control Center (App Intents in `Meg/Intents.swift`).
2. **Make the phone dumb when the clock says so.** It reads the `me_device` row you edit on the website (Logg → Skjerm og telefon) and uses Apple's Screen Time APIs to shield apps from `dumb_from` to `dumb_until`.

> Status: written without a Mac, so it has **never been compiled or run**. Expect a round of small compile fixes the first time you open it in Xcode.

## How it controls the phone

| Piece | What it does |
| --- | --- |
| `FamilyControls` (individual) | Asks for Screen Time access once. Taking it away again needs Face ID or the phone code. |
| `DeviceActivity` schedule | A daily repeating window (default 21:15 → 07:15) with a 15-minute warning. iOS wakes `MegMonitor` at the edges, even when Meg is closed. |
| `ManagedSettings` store | Strict 1 shields what you pick as "mild". Strict 2 shields every app except the ones you allow (Phone, Messages, Maps …). Strict 3 also shields every website, in Safari and inside other apps. Also: no deleting apps, and no moving the clock. |
| `MegShield` | The screen you hit: black, red "SHUTDOWN.", and it gets meaner each time you try. |
| `MegShieldAction` | "Jeg trenger den" never unlocks anything. It counts, logs `tried_to_open`, and sends a notification. |
| Nag notifications | Time-sensitive reminders every `nag_minutes` through the window (iOS allows 64 pending, we use up to 60). |
| No loosening at night | A change on the website that makes the rules easier, made inside the window, waits until the window ends. Stricter changes apply at once. |
| "Gå dum nå" | Panic switch (button or Action button): shield now, until the window ends next morning. |

Everything the phone does is queued in the app group and sent to `me_device_events` the next time Meg runs, so you see it on the website.

### What iOS will not let any app do

- Shield Phone or Settings, or turn on a Focus mode for you.
- Stop you from revoking Screen Time access in Settings (it costs Face ID / code, and the app logs `auth_denied` next time it runs).
- Run code at an exact time other than through the DeviceActivity window.

To make cheating harder: in Settings → Screen Time, set a Screen Time passcode that your oppfølgingsperson holds, and under Content & Privacy turn off "Deleting Apps" and lock Screen Time changes. A Shortcuts automation at 21:15 that turns on Sleep Focus and grayscale covers the rest.

## Setting up (on a Mac)

```bash
brew install xcodegen
cd ios/Meg
cp Config/Secrets.example.xcconfig Config/Secrets.xcconfig   # fill in team id + anon key
xcodegen generate
open Meg.xcodeproj
```

1. In the Apple Developer portal, create the app ID `group.northem.meg` (+ `.monitor`, `.shield`, `.shieldaction`) and the app group `group.group.northem.meg`. Turn on Family Controls and App Groups on all four.
2. Family Controls works for development builds right away. For TestFlight / App Store you must request the **Family Controls (Distribution)** entitlement from Apple (developer.apple.com/contact/request/family-controls-distribution). Approval can take days to weeks.
3. Run on a real iPhone (Screen Time APIs do nothing in the simulator). Log in with the same account as the website.
4. Tap "Gi meg skjermtid-tilgang", then pick "Alltid lov" (Phone, Messages, Maps, BankID …) and "Mild sperrer".
5. Map the Action button to "Trang motstått" or "Vann" in Settings → Action Button → Shortcut.

The Supabase anon key is not secret (RLS does the work), but it still goes in the git-ignored `Secrets.xcconfig`, never in the repo.
