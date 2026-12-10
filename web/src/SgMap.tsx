import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type Position = { lat: number; lon: number; accuracy: number }

const SG_BOUNDS = L.latLngBounds([1.144, 103.535], [1.494, 104.1])
const SG_CENTER: L.LatLngTuple = [1.3521, 103.8198]

const ATTRIBUTION =
  '<img src="https://www.onemap.gov.sg/web-assets/images/logo/om_logo.png" style="height:20px;width:20px;"/>&nbsp;<a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener noreferrer">OneMap</a>&nbsp;&copy;&nbsp;contributors&nbsp;&#124;&nbsp;<a href="https://www.sla.gov.sg/" target="_blank" rel="noopener noreferrer">Singapore Land Authority</a>'

export default function SgMap({ position }: { position: Position | null }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)

  // Create the map once; remove on unmount (also covers StrictMode double-mount).
  useEffect(() => {
    if (!containerRef.current) return
    const map = L.map(containerRef.current, {
      center: SG_CENTER,
      zoom: 12,
      minZoom: 11,
      maxZoom: 19,
      maxBounds: SG_BOUNDS,
      maxBoundsViscosity: 1.0,
    })
    L.tileLayer('https://www.onemap.gov.sg/maps/tiles/Default/{z}/{x}/{y}.png', {
      minZoom: 11,
      maxZoom: 19,
      detectRetina: true,
      attribution: ATTRIBUTION,
    }).addTo(map)
    mapRef.current = map
    layerRef.current = L.layerGroup().addTo(map)
    return () => {
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  const inside = position != null && SG_BOUNDS.contains([position.lat, position.lon])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    if (!position || !inside) return
    const latlng: L.LatLngTuple = [position.lat, position.lon]
    L.circle(latlng, {
      radius: position.accuracy,
      color: '#2563eb',
      weight: 1,
      fillOpacity: 0.15,
    }).addTo(layer)
    L.circleMarker(latlng, {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: '#2563eb',
      fillOpacity: 1,
    }).addTo(layer)
    map.setView(latlng, 17)
  }, [position, inside])

  return (
    <div className="relative h-80 w-full overflow-hidden rounded-md">
      <div ref={containerRef} className="h-full w-full" />
      {position && !inside && (
        <div className="pointer-events-none absolute inset-x-0 top-2 z-[1000] mx-auto w-fit rounded bg-white/90 px-3 py-1 text-sm text-gray-800 shadow">
          Location is outside Singapore — not shown on map
        </div>
      )}
    </div>
  )
}
