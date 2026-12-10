import { useCallback, useEffect, useState } from 'react'
import SgMap, { type Position } from './SgMap'
import LocationGuide, { type GuideReason } from './LocationGuide'
import { platform } from './platform'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

/** Fixes less accurate than this (metres) show the "approximate" guide. */
export const APPROXIMATE_ACCURACY_M = 1000

const ERROR_REASONS: Record<number, GuideReason> = { 1: 'denied', 2: 'unavailable', 3: 'timeout' }

type Guide = { reason: GuideReason; accuracy?: number; permissionAtError?: string }

type Debug = {
  permission: string
  latitude?: number
  longitude?: number
  accuracy?: number
  timestamp?: string
  geoError?: string
  api?: string
  apiBody?: string
}

async function queryPermission(): Promise<string> {
  try {
    if (!navigator.permissions?.query) return 'unsupported (Permissions API unavailable)'
    const status = await navigator.permissions.query({ name: 'geolocation' })
    return status.state
  } catch (err) {
    return `unsupported (${err instanceof Error ? err.message : String(err)})`
  }
}

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
    })
  })
}

export default function App() {
  const [debug, setDebug] = useState<Debug>({ permission: 'checking...' })
  const [busy, setBusy] = useState(false)
  const [position, setPosition] = useState<Position | null>(null)
  const [guide, setGuide] = useState<Guide | null>(null)

  // Check permission on load, and again whenever the user comes back (e.g. from Settings).
  useEffect(() => {
    const refresh = () => queryPermission().then((permission) => setDebug((d) => ({ ...d, permission })))
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    let status: PermissionStatus | undefined
    refresh()
    document.addEventListener('visibilitychange', onVisible)
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((s) => {
        status = s
        s.onchange = refresh
      })
      .catch(() => {})
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      if (status) status.onchange = null
    }
  }, [])

  const sendLocation = useCallback(async () => {
    if (!('geolocation' in navigator)) {
      setDebug({ permission: await queryPermission(), geoError: 'Geolocation API not supported by this browser' })
      return
    }

    // Call getCurrentPosition synchronously inside the click handler (no await before it):
    // iOS Safari may skip the permission prompt and auto-deny if the user gesture is lost.
    const positionPromise = getPosition()
    setBusy(true)
    setGuide(null)
    setDebug((d) => ({ permission: d.permission }))

    let pos: GeolocationPosition
    try {
      pos = await positionPromise
    } catch (err) {
      const e = err as GeolocationPositionError
      const permission = await queryPermission()
      setDebug({ permission, geoError: `code ${e.code}: ${e.message}` })
      setGuide({ reason: ERROR_REASONS[e.code] ?? 'unavailable', permissionAtError: permission })
      setBusy(false)
      return
    }

    const { latitude, longitude, accuracy } = pos.coords
    const timestamp = new Date(pos.timestamp).toISOString()
    setPosition({ lat: latitude, lon: longitude, accuracy })
    if (accuracy > APPROXIMATE_ACCURACY_M) setGuide({ reason: 'approximate', accuracy })
    const base: Debug = {
      permission: await queryPermission(),
      latitude,
      longitude,
      accuracy,
      timestamp,
      api: 'sending...',
    }
    setDebug(base)

    let api: string
    let apiBody: string | undefined
    try {
      const res = await fetch(`${API_URL}/location`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: latitude, lon: longitude, accuracy, timestamp }),
      })
      api = `status ${res.status}${res.ok ? '' : ` ${res.statusText}`}`
      if (res.headers.get('content-type')?.includes('application/json')) {
        try {
          apiBody = JSON.stringify(await res.json(), null, 2)
        } catch (err) {
          apiBody = `invalid JSON: ${err instanceof Error ? err.message : String(err)}`
        }
      }
    } catch (err) {
      api = `error: ${err instanceof Error ? err.message : String(err)}`
    }
    setDebug({ ...base, api, apiBody })
    setBusy(false)
  }, [])

  // Permission moved away from what it was at the denial, e.g. the user fixed Settings.
  const settingsChanged =
    guide?.reason === 'denied' &&
    debug.permission !== guide.permissionAtError &&
    (debug.permission === 'granted' || debug.permission === 'prompt')

  const lines = [
    `platform:   ${platform.os} / ${platform.browser}`,
    `permission: ${debug.permission}`,
    `latitude:   ${debug.latitude ?? '-'}`,
    `longitude:  ${debug.longitude ?? '-'}`,
    `accuracy:   ${debug.accuracy != null ? `${debug.accuracy} m` : '-'}`,
    `timestamp:  ${debug.timestamp ?? '-'}`,
    `geo error:  ${debug.geoError ?? '-'}`,
    `api (${API_URL}/location): ${debug.api ?? '-'}`,
    ...(debug.apiBody ? [`api body:\n${debug.apiBody}`] : []),
  ]

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-xl flex flex-col items-center gap-4">
        <h1 className="text-2xl font-semibold text-gray-900">Geolocation test</h1>
        {!window.isSecureContext && (
          <p className="w-full rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">
            Not a secure context: geolocation requires HTTPS (or localhost).
          </p>
        )}
        <button
          type="button"
          onClick={sendLocation}
          disabled={busy}
          className="rounded-md bg-blue-600 px-5 py-2.5 font-medium text-white shadow hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? 'Working...' : 'Send location'}
        </button>
        {guide && (
          <LocationGuide
            reason={guide.reason}
            accuracy={guide.accuracy}
            platform={platform}
            settingsChanged={settingsChanged}
            onRetry={sendLocation}
          />
        )}
        <SgMap position={position} />
        <pre className="w-full overflow-x-auto rounded-md bg-gray-900 p-4 text-sm text-green-300 whitespace-pre-wrap break-all">
          {lines.join('\n')}
        </pre>
      </div>
    </main>
  )
}
