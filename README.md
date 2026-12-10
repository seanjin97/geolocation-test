# geolocation-test

Mobile location sharing: pitfalls and trade-offs.

## Contents

1. [Permission chain](#1-permission-chain-every-layer-must-allow-it)
2. [Pitfalls (push to send)](#2-pitfalls-push-to-send)
3. [Web vs native](#3-web-vs-native-push-to-send)
4. [Continuous sharing](#4-continuous-sharing)
5. [Recommendation](#5-recommendation)
6. [Project](#project)

- **Scope:** iPhone and Android
- **Mode:** push to send (tap → send one location); [§4](#4-continuous-sharing) covers continuous

## 1. Permission chain (every layer must allow it)

| # | Layer | iPhone | Android |
|---|---|---|---|
| 1 | Device | Privacy & Security → Location Services: On | Quick Settings → Location: On |
| 2 | App (browser or native) | Location Services → Safari Websites: While Using | Apps → Chrome → Location: While using |
| 3 | Precise | Same screen → Precise Location: On | Same screen → Use precise location: On |
| 4 | Site (web only) | Safari → Location: Ask / Allow | Chrome → Site settings → Location: Allow |
| 5 | Prompt (web only) | Tap Allow | Tap Allow |

- Native apps skip 4–5; layers 1–3 apply to both
- Any layer off → instant `denied`, **no prompt**
- The page can't tell which layer blocked it

## 2. Pitfalls (push to send)

**Permissions**
- Call `getCurrentPosition()` directly in the tap handler (no `await` first), or iOS may auto-deny
- Safari may remember a "Don't Allow" for the session or the day
- Chrome auto-blocks a site after repeated dismissals
- *Allow Once* / *Ask every time* → prompted again next visit
- Android 11+ auto-revokes permissions of unused apps (native)
- In-app browsers (WhatsApp, Instagram, Telegram) → depend on the host app's permission or are blocked
- HTTPS required

**Accuracy**
- Approximate location ≈ several km radius → feature unusable
- Web: can't request precise or read the setting; only `coords.accuracy` hints (> 1000 m ≈ approximate)
- Native: detects approximate exactly; iOS can ask for temporary precise access
- First fix may be coarse (Wi-Fi/cell before GPS) → check `accuracy` or wait briefly for a better fix
- Indoors / CBD / HDB blocks → worse accuracy; always store `accuracy`
- Android "Google Location Accuracy" off → worse indoors

**Opening Settings**
- Web: **can't** open Settings on either platform
  - iOS `App-Prefs:` links are private and blocked from web pages
  - Android Chrome won't follow `intent:` links to Settings screens
- Native: one tap to the app's own settings page
- Web workaround: detect OS/browser → show exact steps → re-check permission on return (`visibilitychange`)

## 3. Web vs native (push to send)

| | Web | Native |
|---|---|---|
| Install | None (link) | App store |
| First grant | 2 taps, may re-prompt | 1 tap, permanent |
| Precise choice | OS toggle only | In system prompt |
| Recovery from OS block | ~8–9 manual steps | ~3 taps (deep link) |
| Knows why it failed | No (`denied` only) | Yes, per layer |
| Detects approximate | Heuristic (`accuracy`) | Exact API |
| Background | No | Yes |
| Shipping | Instant | Store review |

- Native UX gain: ~½ the taps to grant, ~3× fewer to recover, targeted fixes
- Web cost: recovery is manual and needs good guidance UI

## 4. Continuous sharing

- **Web: not viable**: stops when the screen locks or the user switches apps
- **Native required:**

| | iPhone | Android |
|---|---|---|
| Permission | Always (asked after While Using) | All the time (user must go to Settings, Android 11+) |
| Mechanism | Background location mode / live updates | Foreground service + persistent notification |
| Store review | Justify Always | Background-location declaration + video |
| Pushback | OS nags "used location in background" | OEM battery savers kill the app |

- Battery: tune update interval and distance filter
- Reliability: queue offline, upload in batches, expect gaps
- Privacy (PDPA): consent, purpose, visible "sharing on", easy stop, retention limit
- Backend: one request per tap → a stream per user; batch endpoint, PostGIS, WGS84
- Build path: Capacitor (reuse this React app) → React Native / Flutter if fully native

## 5. Recommendation

- **Push to send → web**, provided the permission layers are handled through UX:
  - request location in the tap handler
  - detect OS / browser / in-app browser
  - show device-specific steps on `denied` / `timeout` / approximate
  - re-check the permission on return and prompt a retry
- Trade-off: manual recovery (~8–9 steps on iPhone)
- Many users stuck → reconsider native
- **Continuous → native** (start with Capacitor)

## Project

Monorepo:

- `web/` — Vite + React (Node 26, pnpm 12) + TS + Tailwind. Button grabs browser geolocation, shows it on the page, plots it on a Singapore-only OneMap (Leaflet), POSTs `{lat, lon, accuracy, timestamp}` to `$VITE_API_URL/location` (default `http://localhost:8080`). Deployed to GitHub Pages via `.github/workflows/deploy-web.yml`. Set repo variable `VITE_API_URL` to point at the hosted endpoint.
- `server/` — Go `net/http` endpoint `POST /location`, logs raw WGS84 lat/lon/accuracy losslessly with a timestamp. Rejects points outside Singapore. `cd server && go run .` (`PORT` env, default 8080).
