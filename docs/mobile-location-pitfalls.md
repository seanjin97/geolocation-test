# Mobile location sharing: pitfalls

Scope: iPhone (iOS) and Android only. Primary mode is **push to send**: the user taps a button and sends one location. The last section covers moving to continuous sharing.

## 1. The permission chain (all layers must say yes)

Location only works if **every** layer allows it. If any one layer says no, sharing fails, often silently (no prompt, instant error).

| # | Layer | iPhone | Android |
|---|---|---|---|
| 1 | Device location | Settings → Privacy & Security → **Location Services** on | Quick Settings → **Location** on |
| 2 | App permission (the browser for web, your app for native) | Location Services → **Safari Websites** (or Chrome) → *While Using* / *Ask Next Time* | Settings → Apps → Chrome (or your app) → Location → *Allow only while using* / *Ask every time* |
| 3 | Precise location | **Precise Location** toggle on the same screen | **Use precise location** toggle (Android 12+) |
| 4 | Site setting (web only) | Safari → Settings for Websites → Location → *Ask* / *Allow* | Chrome → Site settings → Location |
| 5 | Prompt (web only) | Page asks → user taps *Allow* | Page asks → user taps *Allow* |

Native apps skip layers 4–5, but layers 1–3 apply to both.

Observed on iPhone: Safari's site setting was *Ask*, yet the page got `code 1: User denied Geolocation` with **no prompt**. That happens when layer 1 or 2 is off. The page can't tell which layer blocked it.

## 2. Pitfalls (push to send)

### Permissions
- **Silent auto-deny.** When a layer above blocks, the browser returns `denied` immediately. There is nothing to click and no prompt to show.
- **Prompt must come from the tap.** Call `getCurrentPosition()` directly in the click handler, with no `await` before it. iOS Safari can auto-deny if the link to the user's tap is lost.
- **Prompts get suppressed.** Safari may remember "Don't Allow" for the session or the day. Chrome auto-blocks a site after the prompt is dismissed several times.
- **One-time grants.** *Allow Once* (iOS) and *Ask every time* (Android) reset, so users get prompted again next time.
- **Auto-reset (Android 11+).** Permissions of apps that haven't been used for a while are revoked automatically. This affects native apps.
- **In-app browsers.** Links opened inside WhatsApp, Telegram, Instagram etc. load in that app's built-in browser. Location then depends on *that app's* permission, or is blocked. Tell users to open the link in Safari or Chrome.
- **HTTPS required** for web geolocation.

### Accuracy
- **Approximate location breaks the feature.** With precise location off, the position is deliberately blurred to a radius of several km. The map pin is meaningless.
  - Web can't ask for precise and can't read the setting. The only signal is `coords.accuracy` (e.g. treat > 100 m as suspect, > 1000 m as approximate).
  - Native can detect it (iOS `accuracyAuthorization == .reducedAccuracy`, Android coarse-only grant). iOS can also request temporary precise access with a one-off prompt.
- **First fix may be coarse.** Wi-Fi and cell positions arrive before GPS locks. For push to send, either accept the first fix with its `accuracy`, or watch for a few seconds until accuracy drops below a threshold, then send and stop.
- **Indoors and dense urban areas** (HDB blocks, malls, CBD high-rises) reduce GPS accuracy. Always store and show `accuracy`.
- **Android "Google Location Accuracy"** (Wi-Fi/Bluetooth scanning) off → worse indoor accuracy.

### UX
- Users need guidance in every failure case. A page **can't open device Settings**; a native app can link directly to its own settings page.
- The page sees the same `denied` whether the OS, the browser or the site blocked it, so instructions must cover all of them.

## 3. Web vs native (push to send)

| | Web (Safari / Chrome) | Native app |
|---|---|---|
| Install | None, just a link | App Store / Play Store install |
| First-time happy path | Tap button → browser prompt → *Allow* (**2 taps**), repeated per site and sometimes per session | System prompt on first use → *Allow While Using* (**1 tap**), remembered permanently |
| Precise choice | Not in the web prompt; relies on the OS toggle | Built into the system prompt (precise/approximate choice) |
| Recovery when blocked at OS level | Leave browser → Settings → Privacy & Security → Location Services → Safari Websites → While Using → Precise on → back → reload → tap → Allow (**about 8–9 steps, no deep link**) | In-app "Open Settings" button → app's own page → toggle → back (**about 3 taps**) |
| Can detect *why* it failed | No: just `denied` | Yes: denied / restricted / approximate, per layer |
| Can detect approximate | Heuristic only (`accuracy`) | Exact API |
| Can request precise | No | iOS: temporary full accuracy prompt; Android: re-request fine location |
| Background / continuous | No | Yes (see §4) |
| Shipping | Instant deploy (GitHub Pages) | Store review; location use must be justified |

**"Better UX" for native, quantified:** about half the taps on first grant, about 3× fewer steps to recover, a permanent grant, and failures it can diagnose exactly. That allows targeted, one-tap fixes instead of generic instructions.

**For push to send, web is viable** if the UI handles the `denied` and approximate cases with clear per-platform instructions.

## 4. Moving to continuous sharing

**Web can't do it reliably.** Geolocation only runs while the tab is in the foreground and the screen is on. Locking the phone or switching apps stops updates; Safari suspends background tabs. The Screen Wake Lock API keeps the screen on at a heavy battery cost, and only while the page is open. **Continuous sharing means a native app.**

| | iPhone | Android |
|---|---|---|
| Permission | **Always** (asked after *While Using*; iOS may grant it provisionally and confirm later) | **Allow all the time**: Android 11+ needs a separate trip to Settings, it can't be granted in the dialog |
| Background mechanism | Background location mode; `CLLocationUpdate.liveUpdates`, significant-change or region monitoring | Foreground service of type `location` with a persistent notification (Android 14 enforces the type) |
| Store review | Must justify Always in the permission text and review notes | Play Console background-location declaration plus a demo video |
| OS pushback | Periodic "App has used your location in the background" reminders; users often downgrade | OEM battery savers (Samsung, Xiaomi, etc.) kill services; users need guidance to exempt the app |
| Precise | Still needed; same toggle | Still needed; same toggle |

Other concerns:
- **Battery:** trade off accuracy against update frequency (distance filter, significant-change mode, batching).
- **Reliability:** queue updates while offline and upload in batches; expect gaps when the OS throttles.
- **Privacy (PDPA):** explicit consent and stated purpose, visible "sharing on" state, an easy stop, a retention limit. Continuous location history is far more sensitive than one-off pins.
- **Backend:** ingest volume grows from one request per tap to a stream per user. Design for batch endpoints and storage (e.g. PostGIS, WGS84 as source of truth).
- **Build path:** Capacitor (reuse this React web app, plus native location plugins) is the smallest step from the current code. React Native/Expo or Flutter if we go fully native-first.

## 5. Recommendation

- **Now (push to send):** stay on web. Request location in the click handler, show `accuracy`, flag approximate fixes, and show per-platform instructions on `denied`.
- **If continuous is needed:** move to a native app (start with Capacitor). Budget for store reviews, background-permission UX, battery tuning and a privacy policy.
