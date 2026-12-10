import { useCallback, useEffect, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

type Debug = {
  permission: string
  latitude?: number
  longitude?: number
  accuracy?: number
  timestamp?: string
  geoError?: string
  api?: string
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

  useEffect(() => {
    queryPermission().then((permission) => setDebug((d) => ({ ...d, permission })))
  }, [])

  const sendLocation = useCallback(async () => {
    setBusy(true)
    const permission = await queryPermission()
    setDebug({ permission })

    if (!('geolocation' in navigator)) {
      setDebug({ permission, geoError: 'Geolocation API not supported by this browser' })
      setBusy(false)
      return
    }

    let pos: GeolocationPosition
    try {
      pos = await getPosition()
    } catch (err) {
      const e = err as GeolocationPositionError
      setDebug({
        permission: await queryPermission(),
        geoError: `code ${e.code}: ${e.message}`,
      })
      setBusy(false)
      return
    }

    const { latitude, longitude, accuracy } = pos.coords
    const timestamp = new Date(pos.timestamp).toISOString()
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
    try {
      const res = await fetch(`${API_URL}/location`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: latitude, lon: longitude, timestamp }),
      })
      api = `status ${res.status}${res.ok ? '' : ` ${res.statusText}`}`
    } catch (err) {
      api = `error: ${err instanceof Error ? err.message : String(err)}`
    }
    setDebug({ ...base, api })
    setBusy(false)
  }, [])

  const lines = [
    `permission: ${debug.permission}`,
    `latitude:   ${debug.latitude ?? '-'}`,
    `longitude:  ${debug.longitude ?? '-'}`,
    `accuracy:   ${debug.accuracy != null ? `${debug.accuracy} m` : '-'}`,
    `timestamp:  ${debug.timestamp ?? '-'}`,
    `geo error:  ${debug.geoError ?? '-'}`,
    `api (${API_URL}/location): ${debug.api ?? '-'}`,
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
        <pre className="w-full overflow-x-auto rounded-md bg-gray-900 p-4 text-sm text-green-300 whitespace-pre-wrap break-all">
          {lines.join('\n')}
        </pre>
      </div>
    </main>
  )
}
