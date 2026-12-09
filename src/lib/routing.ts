/**
 * Free driving directions via OSRM (OpenStreetMap roads).
 * No Google Maps / paid API — uses the public OSRM demo server.
 * Fair use: throttle requests from the hook (do not hammer).
 */

export interface RouteStep {
  instruction: string
  distanceM: number
  /** Bearing of the next road segment after this maneuver (0–360), if known */
  bearingAfter: number | null
  modifier: string | null
  type: string
}

export interface DrivingRoute {
  coordinates: [number, number][] // [lat, lng] for Leaflet
  distanceM: number
  durationSec: number
  steps: RouteStep[]
  /** First upcoming non-trivial step for the banner */
  nextStep: RouteStep | null
}

interface OsrmStep {
  distance: number
  name?: string
  maneuver: {
    type: string
    modifier?: string
    bearing_after?: number
    location: [number, number]
  }
}

interface OsrmResponse {
  code: string
  routes?: Array<{
    distance: number
    duration: number
    geometry: { coordinates: [number, number][] }
    legs: Array<{ steps: OsrmStep[] }>
  }>
}

const OSRM_BASE = 'https://router.project-osrm.org'

function formatInstruction(step: OsrmStep): string {
  const mod = step.maneuver.modifier?.replace(/-/g, ' ')
  const type = step.maneuver.type
  const road = step.name?.trim()

  if (type === 'arrive') return 'Arrive at the postal box'
  if (type === 'depart') return road ? `Head out on ${road}` : 'Start driving'
  if (type === 'roundabout' || type === 'rotary') {
    return mod ? `Roundabout — take the ${mod} exit` : 'Enter the roundabout'
  }
  if (type === 'turn' || type === 'end of road' || type === 'fork' || type === 'new name') {
    const turn = mod ? `Turn ${mod}` : 'Turn'
    return road ? `${turn} onto ${road}` : turn
  }
  if (type === 'continue' || type === 'straight') {
    return road ? `Continue on ${road}` : 'Continue straight'
  }
  if (type === 'merge') return mod ? `Merge ${mod}` : 'Merge'
  if (type === 'on ramp') return 'Take the ramp'
  if (type === 'off ramp') return mod ? `Take the exit (${mod})` : 'Take the exit'

  const label = [type.replace(/_/g, ' '), mod].filter(Boolean).join(' — ')
  return road ? `${label} · ${road}` : label || 'Follow the road'
}

export function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '—'
  if (sec < 60) return '< 1 min'
  const m = Math.round(sec / 60)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const rm = m % 60
  return rm ? `${h} h ${rm} min` : `${h} h`
}

export async function fetchDrivingRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  signal?: AbortSignal,
): Promise<DrivingRoute | null> {
  const url =
    `${OSRM_BASE}/route/v1/driving/` +
    `${fromLng},${fromLat};${toLng},${toLat}` +
    `?overview=full&geometries=geojson&steps=true&annotations=false`

  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Routing failed (${res.status})`)
  const data = (await res.json()) as OsrmResponse
  if (data.code !== 'Ok' || !data.routes?.[0]) return null

  const route = data.routes[0]
  const coordinates: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [
    lat,
    lng,
  ])

  const rawSteps = route.legs.flatMap((leg) => leg.steps)
  const steps: RouteStep[] = rawSteps.map((s) => ({
    instruction: formatInstruction(s),
    distanceM: s.distance,
    bearingAfter: s.maneuver.bearing_after ?? null,
    modifier: s.maneuver.modifier ?? null,
    type: s.maneuver.type,
  }))

  const nextStep =
    steps.find((s) => s.type !== 'depart' && s.type !== 'arrive' && s.distanceM > 5) ??
    steps.find((s) => s.type === 'arrive') ??
    null

  return {
    coordinates,
    distanceM: route.distance,
    durationSec: route.duration,
    steps,
    nextStep,
  }
}
