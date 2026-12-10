import { useState, type ReactNode } from 'react'
import type { Platform } from './platform'

export type GuideReason = 'denied' | 'unavailable' | 'timeout' | 'approximate'

type Props = {
  reason: GuideReason
  platform: Platform
  accuracy?: number
  settingsChanged?: boolean
  onRetry: () => void
}

const B = ({ children }: { children: ReactNode }) => <b className="font-semibold">{children}</b>

const LS = 'Settings → Privacy & Security → Location Services'

function iosSteps(app: 'Safari' | 'Chrome', preciseOnly: boolean): ReactNode[] {
  const entry = app === 'Safari' ? 'Safari Websites' : 'Chrome'
  const precise = <>{LS} → {entry} → <B>Precise Location</B> → On</>
  if (preciseOnly) return [precise]
  return [
    <>{LS} → turn <B>Location Services</B> On</>,
    <>Same screen → <B>{entry}</B> → “While Using the App” (or “Ask Next Time Or When I Share”)</>,
    precise,
    ...(app === 'Safari'
      ? [
          <>
            Settings → Apps → Safari → <B>Location</B> → Ask or Allow. Also per site: in Safari tap the{' '}
            <B>aA</B> / page menu → Website Settings → Location → Allow
          </>,
        ]
      : []),
    <>Come back here, reload the page, tap <B>Send location</B>, choose <B>Allow</B></>,
  ]
}

function androidSteps(preciseOnly: boolean): ReactNode[] {
  const accuracy = (
    <>
      {preciseOnly ? '' : 'Optional, for indoor accuracy: '}Settings → Location → Location services →{' '}
      <B>Google Location Accuracy</B> → On
    </>
  )
  if (preciseOnly)
    return [<>Settings → Apps → Chrome → Permissions → Location → turn on <B>Use precise location</B></>, accuracy]
  return [
    <>Swipe down Quick Settings → <B>Location</B> On</>,
    <>
      Settings → Apps → Chrome → Permissions → Location → “Allow only while using the app”; turn on{' '}
      <B>Use precise location</B>
    </>,
    <>
      In Chrome: tap the tune/lock icon left of the address bar → Permissions → <B>Location</B> → Allow (or Chrome ⋮ →
      Settings → Site settings → Location)
    </>,
    accuracy,
    <>Return, reload, tap <B>Send location</B>, choose <B>Allow</B> (Precise)</>,
  ]
}

function genericSteps(preciseOnly: boolean): ReactNode[] {
  if (preciseOnly) return [<>In your device settings, enable <B>precise location</B> for this browser</>]
  return [
    <>Turn on location in your device / system settings</>,
    <>Allow location for this browser in system settings (enable precise location if offered)</>,
    <>Allow location for this site in the browser’s site settings (usually the icon left of the address)</>,
    <>Reload the page, tap <B>Send location</B>, choose <B>Allow</B></>,
  ]
}

function stepsFor({ os, browser }: Platform, preciseOnly: boolean): ReactNode[] {
  // In-app browsers: steps target the browser we tell the user to open instead.
  if (os === 'ios' && browser !== 'other') return iosSteps(browser === 'chrome' ? 'Chrome' : 'Safari', preciseOnly)
  if (os === 'android' && browser !== 'safari' && browser !== 'other') return androidSteps(preciseOnly)
  return genericSteps(preciseOnly)
}

const SETTINGS_URL: Partial<Record<Platform['os'], string>> = {
  ios: 'App-Prefs:Privacy&path=LOCATION',
  android: 'intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end',
}

function title(reason: GuideReason, accuracy?: number) {
  switch (reason) {
    case 'denied':
      return 'Location is blocked'
    case 'unavailable':
      return 'Location is unavailable'
    case 'timeout':
      return 'Location timed out'
    case 'approximate':
      return `Location is approximate (±${accuracy != null ? Math.round(accuracy) : '?'} m)`
  }
}

export default function LocationGuide({ reason, platform, accuracy, settingsChanged, onRetry }: Props) {
  const [copied, setCopied] = useState(false)
  const approximate = reason === 'approximate'
  const steps = stepsFor(platform, approximate)
  const settingsUrl = SETTINGS_URL[platform.os]
  const mainBrowser = platform.os === 'ios' ? 'Safari' : platform.os === 'android' ? 'Chrome' : 'your main browser'

  const copyLink = () => {
    navigator.clipboard
      ?.writeText(location.href)
      .then(() => setCopied(true))
      .catch(() => {})
  }

  return (
    <section
      className={`w-full rounded-md border p-3 text-sm ${approximate ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-red-300 bg-red-50 text-red-950'}`}
    >
      <h2 className="text-base font-semibold">{title(reason, accuracy)}</h2>

      {approximate && <p className="mt-1">Your device only shared a rough position. Turn on precise location:</p>}
      {(reason === 'timeout' || reason === 'unavailable') && (
        <p className="mt-1">
          Move outdoors or near a window, and make sure <B>Location Services</B> is on.
        </p>
      )}

      {platform.browser === 'in-app' && (
        <div className="mt-2 rounded bg-white/70 p-2">
          <p>
            <B>First: open this page in {mainBrowser}.</B> In-app browsers use the host app’s location permission,
            which is often off.
          </p>
          <button
            type="button"
            onClick={copyLink}
            className="mt-1 rounded border border-current px-2 py-1 text-xs font-medium"
          >
            {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
      )}

      <ol className="mt-2 list-decimal space-y-1 pl-5">
        {steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>

      {settingsUrl && (
        <div className="mt-3">
          <a href={settingsUrl} className="text-xs underline">
            Experimental (unofficial): try opening Settings
          </a>
          <p className="text-xs opacity-70">Browsers usually block this; if nothing happens, follow the steps above.</p>
        </div>
      )}

      {settingsChanged && <p className="mt-2 font-medium">Settings changed — tap Try again</p>}

      <button
        type="button"
        onClick={onRetry}
        className="mt-3 rounded-md bg-gray-900 px-4 py-2 font-medium text-white"
      >
        Try again
      </button>
    </section>
  )
}
