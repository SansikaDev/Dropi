import { useCallback, useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db, getSettings } from '../lib/db'
import type { DriveSession } from '../types'

export function useDriveSession(routeId: string | undefined) {
  const [session, setSession] = useState<DriveSession | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!routeId) {
      setSession(null)
      setLoading(false)
      return
    }
    const sub = liveQuery(() => db.driveSessions.get(routeId)).subscribe({
      next: (s) => {
        setSession(s ?? null)
        setLoading(false)
      },
      error: () => setLoading(false),
    })
    return () => sub.unsubscribe()
  }, [routeId])

  const start = useCallback(async (id: string, resume = false) => {
    const settings = await getSettings()
    const existing = await db.driveSessions.get(id)
    if (resume && existing) {
      setSession(existing)
      return existing
    }
    const next: DriveSession = {
      route_id: id,
      current_index: 0,
      completed_ids: [],
      started_at: new Date().toISOString(),
      proximity_radius_m: settings.proximity_radius_m,
    }
    await db.driveSessions.put(next)
    await db.routes.update(id, { last_used_at: new Date().toISOString() })
    return next
  }, [])

  const updateSession = useCallback(async (patch: Partial<DriveSession>) => {
    if (!routeId) return
    const current = await db.driveSessions.get(routeId)
    if (!current) return
    const next = { ...current, ...patch }
    await db.driveSessions.put(next)
  }, [routeId])

  const markDone = useCallback(
    async (stopId: string, nextIndex: number) => {
      if (!routeId || !session) return
      const completed = session.completed_ids.includes(stopId)
        ? session.completed_ids
        : [...session.completed_ids, stopId]
      await updateSession({ completed_ids: completed, current_index: nextIndex })
    },
    [routeId, session, updateSession],
  )

  const clear = useCallback(async () => {
    if (!routeId) return
    await db.driveSessions.delete(routeId)
  }, [routeId])

  return { session, loading, start, updateSession, markDone, clear }
}
