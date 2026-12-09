export type Plan = 'trial' | 'lifetime' | null

export interface Profile {
  id: string
  email: string | null
  plan: Plan
  created_at: string
}

export interface Route {
  id: string
  owner_id: string
  name: string
  created_at: string
  updated_at: string
  /** Local-only: pending sync to Supabase */
  sync_status?: SyncStatus
  last_used_at?: string | null
}

export interface Stop {
  id: string
  route_id: string
  position: number
  lat: number
  lng: number
  accuracy: number | null
  note: string | null
  /** Remote URL or local data URL / blob key */
  photo_url: string | null
  /** Local compressed photo data URL (Dexie) */
  photo_local?: string | null
  sync_status?: SyncStatus
}

export type SyncStatus = 'synced' | 'pending' | 'error'

export interface RouteShare {
  id: string
  route_id: string
  share_code: string
  created_by: string
  created_at: string
}

export interface DriveSession {
  route_id: string
  current_index: number
  completed_ids: string[]
  started_at: string
  proximity_radius_m: number
}

export interface GeoPosition {
  lat: number
  lng: number
  accuracy: number | null
  heading: number | null
  timestamp: number
}

export interface RouteWithStops extends Route {
  stops: Stop[]
}

export interface AppSettings {
  proximity_radius_m: number
  sound_enabled: boolean
  dark_map: boolean
}
