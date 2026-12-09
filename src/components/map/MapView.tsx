import { useEffect, useMemo } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Circle,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import type { GeoPosition, Stop } from '../../types'

/**
 * Free OpenStreetMap raster tiles — no Google / Mapbox / CARTO / MapTiler API key.
 * Dark mode uses a CSS filter on the tile pane (see .dropi-map-dark in index.css).
 */
const OSM_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

function userIcon(heading: number | null) {
  const rotate = heading != null ? heading : 0
  return L.divIcon({
    className: '',
    html: `<div style="width:28px;height:28px;transform:rotate(${rotate}deg);display:flex;align-items:center;justify-content:center;">
      <div style="width:16px;height:16px;border-radius:50% 50% 50% 0;background:#e8a04a;border:2px solid #0c0a08;box-shadow:0 0 8px rgba(232,160,74,0.7);transform:rotate(-45deg);"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function stopIcon(num: number, opts: { active?: boolean; done?: boolean; next?: boolean }) {
  const bg = opts.done ? '#4a9a5a' : opts.next || opts.active ? '#c43c2a' : '#c47a2a'
  const size = opts.next || opts.active ? 36 : 28
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};color:#0c0a08;font-weight:700;font-size:${size > 30 ? 14 : 12}px;display:flex;align-items:center;justify-content:center;border:2px solid #0c0a08;box-shadow:0 2px 6px rgba(0,0,0,0.5);">${num}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

function FitBounds({
  stops,
  user,
  followUser,
}: {
  stops: Stop[]
  user: GeoPosition | null
  followUser?: boolean
}) {
  const map = useMap()

  useEffect(() => {
    if (followUser && user) {
      map.panTo([user.lat, user.lng], { animate: true })
      return
    }
    const points: L.LatLngExpression[] = stops.map((s) => [s.lat, s.lng])
    if (user) points.push([user.lat, user.lng])
    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0], 16)
      return
    }
    map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 17 })
  }, [map, stops, user, followUser])

  return null
}

/** Invalidate size when the container mounts/resizes so tiles paint correctly on mobile. */
function MapInvalidateSize() {
  const map = useMap()
  useEffect(() => {
    const id = window.setTimeout(() => map.invalidateSize(), 100)
    return () => window.clearTimeout(id)
  }, [map])
  return null
}

interface Props {
  stops: Stop[]
  user?: GeoPosition | null
  darkMap?: boolean
  nextStopId?: string | null
  completedIds?: string[]
  followUser?: boolean
  proximityRadiusM?: number
  draggableStops?: boolean
  onStopDrag?: (stopId: string, lat: number, lng: number) => void
  onStopClick?: (stop: Stop) => void
  /** Road navigation line [lat, lng][] from OSRM */
  navPath?: [number, number][] | null
  /** Hide the dashed stop-order line (useful in Drive mode) */
  hideStopOrderLine?: boolean
  className?: string
}

export function MapView({
  stops,
  user = null,
  darkMap = true,
  nextStopId = null,
  completedIds = [],
  followUser = false,
  proximityRadiusM,
  draggableStops = false,
  onStopDrag,
  onStopClick,
  navPath = null,
  hideStopOrderLine = false,
  className = '',
}: Props) {
  const center = useMemo<[number, number]>(() => {
    if (user) return [user.lat, user.lng]
    if (stops[0]) return [stops[0].lat, stops[0].lng]
    return [51.5, -0.12]
  }, [user, stops])

  const line = useMemo(
    () => stops.map((s) => [s.lat, s.lng] as [number, number]),
    [stops],
  )

  const nextStop = nextStopId ? stops.find((s) => s.id === nextStopId) : null

  return (
    <div
      className={`relative w-full h-full min-h-[240px] ${darkMap ? 'dropi-map-dark' : ''} ${className}`}
    >
      <MapContainer
        center={center}
        zoom={15}
        className="absolute inset-0 z-0 rounded-none"
        zoomControl={false}
        attributionControl
      >
        <TileLayer
          url={OSM_TILES}
          attribution={ATTRIBUTION}
          maxZoom={19}
          crossOrigin
        />
        <MapInvalidateSize />
        <FitBounds stops={stops} user={user} followUser={followUser} />

        {!hideStopOrderLine && line.length > 1 ? (
          <Polyline positions={line} pathOptions={{ color: '#c47a2a', weight: 3, opacity: 0.35 }} />
        ) : null}

        {navPath && navPath.length > 1 ? (
          <Polyline
            positions={navPath}
            pathOptions={{
              color: '#FFB347',
              weight: 6,
              opacity: 0.95,
              lineJoin: 'round',
              lineCap: 'round',
            }}
          />
        ) : null}

        {stops.map((s) => (
          <Marker
            key={s.id}
            position={[s.lat, s.lng]}
            icon={stopIcon(s.position, {
              done: completedIds.includes(s.id),
              next: s.id === nextStopId,
            })}
            draggable={draggableStops}
            eventHandlers={{
              click: () => onStopClick?.(s),
              dragend: (e) => {
                const ll = e.target.getLatLng()
                onStopDrag?.(s.id, ll.lat, ll.lng)
              },
            }}
          />
        ))}

        {nextStop && proximityRadiusM ? (
          <Circle
            center={[nextStop.lat, nextStop.lng]}
            radius={proximityRadiusM}
            pathOptions={{
              color: '#c43c2a',
              fillColor: '#c43c2a',
              fillOpacity: 0.12,
              weight: 1,
            }}
          />
        ) : null}

        {user ? (
          <Marker
            position={[user.lat, user.lng]}
            icon={userIcon(user.heading)}
            zIndexOffset={1000}
          />
        ) : null}
      </MapContainer>
    </div>
  )
}
