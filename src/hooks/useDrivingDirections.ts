import { useEffect, useRef, useState } from 'react'
import { distanceMeters } from '../lib/geo'
import { fetchDrivingRoute, type DrivingRoute } from '../lib/routing'
import type { GeoPosition } from '../types'

interface Target {
  id: string
  lat: number
  lng: number
}

interface Result {
  route: DrivingRoute | null
  loading: boolean
  error: string | null
  fallback: boolean
}

const MIN_MOVE_M = 35
const MIN_INTERVAL_MS = 12_000

/**
 * Live driving directions from GPS → next box (OSRM).
 * Throttled for the free public server.
 */
export function useDrivingDirections(
  enabled: boolean,
  position: GeoPosition | null,
  target: Target | null,
): Result {
  const [route, setRoute] = useState<DrivingRoute | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fallback, setFallback] = useState(false)

  const lastFetchAt = useRef(0)
  const lastFetchPos = useRef<{ lat: number; lng: number } | null>(null)
  const lastTargetId = useRef<string | null>(null)
  const hasRoute = useRef(false)

  useEffect(() => {
    if (!enabled || !position || !target) {
      setRoute(null)
      setError(null)
      setFallback(false)
      hasRoute.current = false
      return
    }

    const targetChanged = lastTargetId.current !== target.id
    const movedFar =
      !lastFetchPos.current ||
      distanceMeters(
        position.lat,
        position.lng,
        lastFetchPos.current.lat,
        lastFetchPos.current.lng,
      ) >= MIN_MOVE_M
    const cooledDown = Date.now() - lastFetchAt.current >= MIN_INTERVAL_MS

    if (!targetChanged && hasRoute.current && !movedFar) return
    if (!targetChanged && hasRoute.current && !cooledDown) return

    const straight = distanceMeters(position.lat, position.lng, target.lat, target.lng)
    if (straight <= 40) {
      setRoute(null)
      hasRoute.current = false
      setFallback(true)
      setError(null)
      return
    }

    if (!navigator.onLine) {
      setFallback(true)
      setError('Offline — showing straight-line distance')
      return
    }

    const ac = new AbortController()
    let cancelled = false

    const run = async () => {
      setLoading(true)
      try {
        const next = await fetchDrivingRoute(
          position.lat,
          position.lng,
          target.lat,
          target.lng,
          ac.signal,
        )
        if (cancelled) return
        lastFetchAt.current = Date.now()
        lastFetchPos.current = { lat: position.lat, lng: position.lng }
        lastTargetId.current = target.id
        setRoute(next)
        hasRoute.current = Boolean(next)
        setFallback(!next)
        setError(next ? null : 'No road route found — using straight line')
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) return
        setFallback(true)
        setError(err instanceof Error ? err.message : 'Routing unavailable')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void run()

    return () => {
      cancelled = true
      ac.abort()
    }
  }, [enabled, position, target])

  return { route, loading, error, fallback }
}
