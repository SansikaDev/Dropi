import { db } from './db'
import { isSupabaseConfigured, supabase } from './supabase'
import type { Route, Stop } from '../types'

export type SyncResult = {
  pushed: number
  pulled: number
  errors: number
  message: string | null
}

export async function enqueueSync(
  entity: 'route' | 'stop' | 'delete_route' | 'delete_stop',
  entityId: string,
  payload: unknown,
): Promise<void> {
  await db.syncQueue.add({
    entity,
    entity_id: entityId,
    payload,
    created_at: new Date().toISOString(),
  })
}

/** Make sure the signed-in user has a profiles row (required FK for routes). */
async function ensureProfile(userId: string): Promise<void> {
  const { data: existing } = await supabase.from('profiles').select('id').eq('id', userId).maybeSingle()
  if (existing) return

  const { data: userData } = await supabase.auth.getUser()
  const email = userData.user?.email ?? null
  const { error } = await supabase.from('profiles').upsert({
    id: userId,
    email,
    plan: 'trial',
  })
  if (error) throw error
}

/**
 * Re-queue any local pending rows that aren't already waiting in the sync queue
 * (covers cases where the queue was cleared but rows never reached the cloud).
 */
async function enqueuePendingLocals(userId: string): Promise<void> {
  const queued = await db.syncQueue.toArray()
  const queuedIds = new Set(queued.map((q) => `${q.entity}:${q.entity_id}`))

  const pendingRoutes = await db.routes
    .where('owner_id')
    .equals(userId)
    .filter((r) => r.sync_status === 'pending' || r.sync_status === 'error')
    .toArray()

  for (const route of pendingRoutes) {
    const key = `route:${route.id}`
    if (!queuedIds.has(key)) {
      await enqueueSync('route', route.id, route)
      queuedIds.add(key)
    }
  }

  for (const route of await db.routes.where('owner_id').equals(userId).toArray()) {
    const pendingStops = await db.stops
      .where('route_id')
      .equals(route.id)
      .filter((s) => s.sync_status === 'pending' || s.sync_status === 'error')
      .toArray()
    for (const stop of pendingStops) {
      const key = `stop:${stop.id}`
      if (!queuedIds.has(key)) {
        await enqueueSync('stop', stop.id, stop)
        queuedIds.add(key)
      }
    }
  }
}

export async function pullRoutesFromCloud(userId: string): Promise<number> {
  if (!isSupabaseConfigured) return 0

  const { data: routes, error } = await supabase
    .from('routes')
    .select('*')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false })

  if (error) {
    console.warn('[sync] pull routes failed', error)
    throw error
  }
  if (!routes) return 0

  let pulled = 0
  for (const route of routes as Route[]) {
    const local = await db.routes.get(route.id)
    if (local?.sync_status === 'pending') continue

    await db.routes.put({
      ...route,
      sync_status: 'synced',
      last_used_at: local?.last_used_at ?? null,
    })
    pulled += 1

    const { data: stops, error: stopsErr } = await supabase
      .from('stops')
      .select('*')
      .eq('route_id', route.id)
      .order('position')

    if (stopsErr) {
      console.warn('[sync] pull stops failed', stopsErr)
      continue
    }

    if (stops) {
      const remoteIds = new Set((stops as Stop[]).map((s) => s.id))
      const localStops = await db.stops.where('route_id').equals(route.id).toArray()
      for (const ls of localStops) {
        if (!remoteIds.has(ls.id) && ls.sync_status !== 'pending') {
          await db.stops.delete(ls.id)
        }
      }
      for (const stop of stops as Stop[]) {
        const existing = await db.stops.get(stop.id)
        if (existing?.sync_status === 'pending') continue
        await db.stops.put({
          ...stop,
          photo_local: existing?.photo_local ?? null,
          sync_status: 'synced',
        })
      }
    }
  }
  return pulled
}

export async function pushSyncQueue(): Promise<{ pushed: number; errors: number; lastError: string | null }> {
  if (!isSupabaseConfigured || !navigator.onLine) {
    return { pushed: 0, errors: 0, lastError: null }
  }

  const items = await db.syncQueue.orderBy('id').toArray()
  let pushed = 0
  let errors = 0
  let lastError: string | null = null

  for (const item of items) {
    try {
      if (item.entity === 'route') {
        const route = item.payload as Route
        const { error } = await supabase.from('routes').upsert({
          id: route.id,
          owner_id: route.owner_id,
          name: route.name,
          created_at: route.created_at,
          updated_at: route.updated_at,
        })
        if (error) throw error
        await db.routes.update(route.id, { sync_status: 'synced' })
      } else if (item.entity === 'stop') {
        const stop = item.payload as Stop
        const { error } = await supabase.from('stops').upsert({
          id: stop.id,
          route_id: stop.route_id,
          position: stop.position,
          lat: stop.lat,
          lng: stop.lng,
          accuracy: stop.accuracy,
          note: stop.note,
          photo_url: stop.photo_url,
        })
        if (error) throw error
        await db.stops.update(stop.id, { sync_status: 'synced' })
      } else if (item.entity === 'delete_route') {
        const { error } = await supabase.from('routes').delete().eq('id', item.entity_id)
        if (error) throw error
      } else if (item.entity === 'delete_stop') {
        const { error } = await supabase.from('stops').delete().eq('id', item.entity_id)
        if (error) throw error
      }

      if (item.id != null) await db.syncQueue.delete(item.id)
      pushed += 1
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.warn('[sync] push failed', item, err)
      lastError = message
      errors += 1
      if (item.entity === 'route') {
        await db.routes.update(item.entity_id, { sync_status: 'error' })
      }
      if (item.entity === 'stop') {
        await db.stops.update(item.entity_id, { sync_status: 'error' })
      }
      // stop to preserve order
      break
    }
  }

  return { pushed, errors, lastError }
}

export async function syncAll(userId: string): Promise<SyncResult> {
  if (!isSupabaseConfigured) {
    return {
      pushed: 0,
      pulled: 0,
      errors: 1,
      message: 'Supabase is not configured',
    }
  }
  if (!navigator.onLine) {
    return {
      pushed: 0,
      pulled: 0,
      errors: 0,
      message: 'Offline — will sync when you are back online',
    }
  }

  try {
    await ensureProfile(userId)
    await enqueuePendingLocals(userId)
    const push = await pushSyncQueue()
    const pulled = await pullRoutesFromCloud(userId)

    let message: string | null = null
    if (push.errors > 0) {
      message =
        push.lastError?.includes('schema cache') || push.lastError?.includes('PGRST205')
          ? 'Cloud tables missing — run supabase/schema.sql in the Supabase SQL Editor, then Sync now.'
          : `Sync error: ${push.lastError}`
    } else if (push.pushed > 0 || pulled > 0) {
      message = `Synced (${push.pushed} up, ${pulled} routes down)`
    }

    return {
      pushed: push.pushed,
      pulled,
      errors: push.errors,
      message,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const friendly =
      message.includes('schema cache') || message.includes('PGRST205')
        ? 'Cloud tables missing — run supabase/schema.sql in the Supabase SQL Editor, then Sync now.'
        : `Sync failed: ${message}`
    console.warn('[sync] syncAll failed', err)
    return { pushed: 0, pulled: 0, errors: 1, message: friendly }
  }
}
