import { db } from './db'
import { isSupabaseConfigured, supabase } from './supabase'
import type { Route, Stop } from '../types'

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

export async function pullRoutesFromCloud(userId: string): Promise<void> {
  if (!isSupabaseConfigured) return

  const { data: routes, error } = await supabase
    .from('routes')
    .select('*')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false })

  if (error || !routes) {
    console.warn('[sync] pull routes failed', error)
    return
  }

  for (const route of routes as Route[]) {
    const local = await db.routes.get(route.id)
    if (local?.sync_status === 'pending') continue

    await db.routes.put({ ...route, sync_status: 'synced', last_used_at: local?.last_used_at ?? null })

    const { data: stops } = await supabase
      .from('stops')
      .select('*')
      .eq('route_id', route.id)
      .order('position')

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
}

export async function pushSyncQueue(): Promise<{ pushed: number; errors: number }> {
  if (!isSupabaseConfigured || !navigator.onLine) {
    return { pushed: 0, errors: 0 }
  }

  const items = await db.syncQueue.orderBy('id').toArray()
  let pushed = 0
  let errors = 0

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
      console.warn('[sync] push failed', item, err)
      errors += 1
      // stop processing further to preserve order
      break
    }
  }

  return { pushed, errors }
}

export async function syncAll(userId: string): Promise<void> {
  await pushSyncQueue()
  await pullRoutesFromCloud(userId)
}
