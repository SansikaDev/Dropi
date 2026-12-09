import { useCallback, useEffect, useRef, useState } from 'react'
import type { GeoPosition } from '../types'

export type GeoPermission = 'prompt' | 'granted' | 'denied' | 'unsupported'

interface UseGeolocationOptions {
  enabled?: boolean
  highAccuracy?: boolean
  /** Minimum interval between updates (ms) */
  throttleMs?: number
}

interface UseGeolocationResult {
  position: GeoPosition | null
  error: string | null
  permission: GeoPermission
  accuracyLow: boolean
  refresh: () => void
}

export function useGeolocation(options: UseGeolocationOptions = {}): UseGeolocationResult {
  const { enabled = true, highAccuracy = true, throttleMs = 1000 } = options
  const [position, setPosition] = useState<GeoPosition | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [permission, setPermission] = useState<GeoPermission>('prompt')
  const lastUpdate = useRef(0)
  const watchId = useRef<number | null>(null)

  const applyPosition = useCallback(
    (coords: GeolocationCoordinates, timestamp: number) => {
      const now = Date.now()
      if (now - lastUpdate.current < throttleMs) return
      lastUpdate.current = now
      setPosition({
        lat: coords.latitude,
        lng: coords.longitude,
        accuracy: coords.accuracy ?? null,
        heading: coords.heading ?? null,
        timestamp,
      })
      setError(null)
      setPermission('granted')
    },
    [throttleMs],
  )

  const onError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setPermission('denied')
      setError('Location permission denied. Enable GPS in browser settings.')
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setError('GPS unavailable. Move outdoors or check device location.')
    } else if (err.code === err.TIMEOUT) {
      setError('GPS timed out. Waiting for a better signal…')
    } else {
      setError(err.message || 'Location error')
    }
  }, [])

  const startWatch = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setPermission('unsupported')
      setError('This device does not support GPS.')
      return
    }

    if (watchId.current != null) {
      navigator.geolocation.clearWatch(watchId.current)
    }

    watchId.current = navigator.geolocation.watchPosition(
      (pos) => applyPosition(pos.coords, pos.timestamp),
      onError,
      {
        enableHighAccuracy: highAccuracy,
        maximumAge: 2000,
        timeout: 15000,
      },
    )
  }, [applyPosition, highAccuracy, onError])

  const refresh = useCallback(() => {
    if (!('geolocation' in navigator)) return
    navigator.geolocation.getCurrentPosition(
      (pos) => applyPosition(pos.coords, pos.timestamp),
      onError,
      { enableHighAccuracy: highAccuracy, maximumAge: 0, timeout: 10000 },
    )
  }, [applyPosition, highAccuracy, onError])

  useEffect(() => {
    if (!enabled) {
      if (watchId.current != null) {
        navigator.geolocation.clearWatch(watchId.current)
        watchId.current = null
      }
      return
    }
    startWatch()
    return () => {
      if (watchId.current != null) {
        navigator.geolocation.clearWatch(watchId.current)
        watchId.current = null
      }
    }
  }, [enabled, startWatch])

  const accuracyLow = Boolean(position?.accuracy != null && position.accuracy > 50)

  return { position, error, permission, accuracyLow, refresh }
}
