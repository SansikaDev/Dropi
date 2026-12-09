import Dexie, { type EntityTable } from 'dexie'
import type { DriveSession, Route, Stop, AppSettings } from '../types'

export interface SyncQueueItem {
  id?: number
  entity: 'route' | 'stop' | 'delete_route' | 'delete_stop'
  entity_id: string
  payload: unknown
  created_at: string
}

class DropiDB extends Dexie {
  routes!: EntityTable<Route, 'id'>
  stops!: EntityTable<Stop, 'id'>
  driveSessions!: EntityTable<DriveSession, 'route_id'>
  syncQueue!: EntityTable<SyncQueueItem, 'id'>
  settings!: EntityTable<AppSettings & { id: string }, 'id'>

  constructor() {
    super('dropi')
    this.version(1).stores({
      routes: 'id, owner_id, updated_at, sync_status',
      stops: 'id, route_id, position, sync_status',
      driveSessions: 'route_id',
      syncQueue: '++id, entity, entity_id, created_at',
      settings: 'id',
    })
  }
}

export const db = new DropiDB()

export const DEFAULT_SETTINGS: AppSettings = {
  proximity_radius_m: 25,
  sound_enabled: true,
  dark_map: true,
}

export async function getSettings(): Promise<AppSettings> {
  const row = await db.settings.get('app')
  return row ? { ...DEFAULT_SETTINGS, ...row } : DEFAULT_SETTINGS
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings()
  const next = { ...current, ...partial }
  await db.settings.put({ id: 'app', ...next })
  return next
}
