import { useCallback, useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { v4 as uuidv4 } from 'uuid'
import { db } from '../lib/db'
import { enqueueSync, syncAll } from '../lib/sync'
import type { Route, RouteWithStops, Stop } from '../types'

export function useRoutes(ownerId: string | undefined) {
  const [routes, setRoutes] = useState<Route[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!ownerId) {
      setRoutes([])
      setLoading(false)
      return
    }

    const sub = liveQuery(() =>
      db.routes.where('owner_id').equals(ownerId).reverse().sortBy('updated_at'),
    ).subscribe({
      next: (rows) => {
        setRoutes(rows)
        setLoading(false)
      },
      error: () => setLoading(false),
    })

    return () => sub.unsubscribe()
  }, [ownerId])

  const createRoute = useCallback(
    async (name: string): Promise<Route> => {
      if (!ownerId) throw new Error('Not signed in')
      const now = new Date().toISOString()
      const route: Route = {
        id: uuidv4(),
        owner_id: ownerId,
        name: name.trim(),
        created_at: now,
        updated_at: now,
        sync_status: 'pending',
        last_used_at: null,
      }
      await db.routes.put(route)
      await enqueueSync('route', route.id, route)
      void syncAll(ownerId)
      return route
    },
    [ownerId],
  )

  const renameRoute = useCallback(
    async (id: string, name: string) => {
      const now = new Date().toISOString()
      await db.routes.update(id, { name: name.trim(), updated_at: now, sync_status: 'pending' })
      const route = await db.routes.get(id)
      if (route) {
        await enqueueSync('route', id, route)
        if (ownerId) void syncAll(ownerId)
      }
    },
    [ownerId],
  )

  const deleteRoute = useCallback(
    async (id: string) => {
      await db.stops.where('route_id').equals(id).delete()
      await db.routes.delete(id)
      await db.driveSessions.delete(id)
      await enqueueSync('delete_route', id, null)
      if (ownerId) void syncAll(ownerId)
    },
    [ownerId],
  )

  const duplicateRoute = useCallback(
    async (id: string): Promise<Route> => {
      if (!ownerId) throw new Error('Not signed in')
      const original = await db.routes.get(id)
      if (!original) throw new Error('Route not found')
      const stops = await db.stops.where('route_id').equals(id).sortBy('position')
      const now = new Date().toISOString()
      const copy: Route = {
        id: uuidv4(),
        owner_id: ownerId,
        name: `${original.name} (copy)`,
        created_at: now,
        updated_at: now,
        sync_status: 'pending',
        last_used_at: null,
      }
      await db.routes.put(copy)
      await enqueueSync('route', copy.id, copy)

      for (const s of stops) {
        const stop: Stop = {
          ...s,
          id: uuidv4(),
          route_id: copy.id,
          sync_status: 'pending',
        }
        await db.stops.put(stop)
        await enqueueSync('stop', stop.id, stop)
      }
      void syncAll(ownerId)
      return copy
    },
    [ownerId],
  )

  const getRouteWithStops = useCallback(async (id: string): Promise<RouteWithStops | null> => {
    const route = await db.routes.get(id)
    if (!route) return null
    const stops = await db.stops.where('route_id').equals(id).sortBy('position')
    return { ...route, stops }
  }, [])

  const touchLastUsed = useCallback(async (id: string) => {
    await db.routes.update(id, { last_used_at: new Date().toISOString() })
  }, [])

  return {
    routes,
    loading,
    createRoute,
    renameRoute,
    deleteRoute,
    duplicateRoute,
    getRouteWithStops,
    touchLastUsed,
  }
}

export function useRouteStops(routeId: string | undefined) {
  const [stops, setStops] = useState<Stop[]>([])
  const [route, setRoute] = useState<Route | null>(null)

  useEffect(() => {
    if (!routeId) {
      setStops([])
      setRoute(null)
      return
    }

    const subRoute = liveQuery(() => db.routes.get(routeId)).subscribe({
      next: (r) => setRoute(r ?? null),
    })
    const subStops = liveQuery(() =>
      db.stops.where('route_id').equals(routeId).sortBy('position'),
    ).subscribe({
      next: (rows) => setStops(rows),
    })

    return () => {
      subRoute.unsubscribe()
      subStops.unsubscribe()
    }
  }, [routeId])

  const saveStop = useCallback(
    async (partial: Omit<Stop, 'sync_status'> & { sync_status?: Stop['sync_status'] }) => {
      const stop: Stop = { ...partial, sync_status: 'pending' }
      await db.stops.put(stop)
      await db.routes.update(stop.route_id, {
        updated_at: new Date().toISOString(),
        sync_status: 'pending',
      })
      await enqueueSync('stop', stop.id, stop)
      const routeRow = await db.routes.get(stop.route_id)
      if (routeRow) await enqueueSync('route', routeRow.id, routeRow)
    },
    [],
  )

  const addStopAt = useCallback(
    async (coords: {
      lat: number
      lng: number
      accuracy: number | null
      note?: string | null
      photo_local?: string | null
    }) => {
      if (!routeId) throw new Error('No route')
      const existing = await db.stops.where('route_id').equals(routeId).toArray()
      const nextPos =
        existing.length === 0 ? 1 : Math.max(...existing.map((s) => s.position)) + 1
      const stop: Stop = {
        id: uuidv4(),
        route_id: routeId,
        position: nextPos,
        lat: coords.lat,
        lng: coords.lng,
        accuracy: coords.accuracy,
        note: coords.note ?? null,
        photo_url: null,
        photo_local: coords.photo_local ?? null,
        sync_status: 'pending',
      }
      await saveStop(stop)
      return stop
    },
    [routeId, saveStop],
  )

  const updateStop = useCallback(
    async (id: string, patch: Partial<Stop>) => {
      const existing = await db.stops.get(id)
      if (!existing) return
      await saveStop({ ...existing, ...patch })
    },
    [saveStop],
  )

  const deleteStop = useCallback(async (id: string) => {
    const stop = await db.stops.get(id)
    if (!stop) return
    await db.stops.delete(id)
    await enqueueSync('delete_stop', id, null)
    // re-number remaining
    const remaining = await db.stops.where('route_id').equals(stop.route_id).sortBy('position')
    for (let i = 0; i < remaining.length; i++) {
      const pos = i + 1
      if (remaining[i].position !== pos) {
        const updated = { ...remaining[i], position: pos, sync_status: 'pending' as const }
        await db.stops.put(updated)
        await enqueueSync('stop', updated.id, updated)
      }
    }
    await db.routes.update(stop.route_id, {
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    })
  }, [])

  const reorderStops = useCallback(async (orderedIds: string[]) => {
    if (!routeId) return
    for (let i = 0; i < orderedIds.length; i++) {
      const stop = await db.stops.get(orderedIds[i])
      if (!stop) continue
      const pos = i + 1
      if (stop.position !== pos) {
        const updated = { ...stop, position: pos, sync_status: 'pending' as const }
        await db.stops.put(updated)
        await enqueueSync('stop', updated.id, updated)
      }
    }
    await db.routes.update(routeId, {
      updated_at: new Date().toISOString(),
      sync_status: 'pending',
    })
  }, [routeId])

  return {
    route,
    stops,
    addStopAt,
    updateStop,
    deleteStop,
    reorderStops,
  }
}
