import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { v4 as uuidv4 } from 'uuid'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { useAuthContext } from '../context/AuthContext'
import { db } from '../lib/db'
import { enqueueSync, syncAll } from '../lib/sync'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type { Stop } from '../types'

interface SharedPayload {
  route: { id: string; name: string }
  stops: Array<{
    position: number
    lat: number
    lng: number
    accuracy: number | null
    note: string | null
    photo_url: string | null
  }>
}

export function ShareAcceptPage() {
  const { code } = useParams<{ code: string }>()
  const { user, loading } = useAuthContext()
  const navigate = useNavigate()
  const [payload, setPayload] = useState<SharedPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [fetching, setFetching] = useState(true)

  useEffect(() => {
    if (!code || !user || !isSupabaseConfigured) {
      setFetching(false)
      return
    }
    setFetching(true)
    void supabase
      .rpc('get_shared_route', { p_code: code })
      .then(({ data, error: err }) => {
        if (err) {
          setError(err.message)
          setPayload(null)
        } else if (!data) {
          setError('Share code not found')
        } else {
          setPayload(data as SharedPayload)
        }
        setFetching(false)
      })
  }, [code, user])

  const importRoute = async () => {
    if (!user || !payload) return
    setBusy(true)
    try {
      const now = new Date().toISOString()
      const routeId = uuidv4()
      const route = {
        id: routeId,
        owner_id: user.id,
        name: payload.route.name,
        created_at: now,
        updated_at: now,
        sync_status: 'pending' as const,
        last_used_at: null,
      }
      await db.routes.put(route)
      await enqueueSync('route', route.id, route)

      for (const s of payload.stops ?? []) {
        const stop: Stop = {
          id: uuidv4(),
          route_id: routeId,
          position: s.position,
          lat: s.lat,
          lng: s.lng,
          accuracy: s.accuracy,
          note: s.note,
          photo_url: s.photo_url,
          sync_status: 'pending',
        }
        await db.stops.put(stop)
        await enqueueSync('stop', stop.id, stop)
      }
      await syncAll(user.id)
      navigate(`/drive/${routeId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <AppShell showBrand>
        <p className="p-6 text-ink-muted">Loading…</p>
      </AppShell>
    )
  }

  if (!user) {
    return (
      <AppShell showBrand>
        <div className="px-5 py-10 max-w-md mx-auto text-center flex flex-col gap-4">
          <h2 className="text-2xl font-bold text-ink">Shared route</h2>
          <p className="text-ink-muted">Sign in to copy this route into your account.</p>
          <Button
            size="xl"
            fullWidth
            onClick={() =>
              navigate(`/login?redirect=${encodeURIComponent(`/share/${code ?? ''}`)}`)
            }
          >
            Sign in
          </Button>
          <Link to="/signup" className="text-amber-bright underline">
            Or create an account
          </Link>
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell showBrand>
      <div className="px-5 py-10 max-w-md mx-auto flex flex-col gap-4">
        <h2 className="text-2xl font-bold text-ink">Accept shared route</h2>
        <p className="text-ink-muted">
          Code: <span className="text-amber-bright font-mono tracking-widest">{code}</span>
        </p>
        {fetching ? <p className="text-ink-muted">Looking up route…</p> : null}
        {error ? <p className="text-red-alert-bright">{error}</p> : null}
        {payload ? (
          <>
            <p className="text-xl text-ink font-semibold">{payload.route.name}</p>
            <p className="text-ink-muted">{payload.stops?.length ?? 0} stops</p>
            <Button size="xl" fullWidth disabled={busy} onClick={() => void importRoute()}>
              {busy ? 'Copying…' : 'Copy to my routes'}
            </Button>
          </>
        ) : null}
        <Link to="/" className="text-center text-ink-muted underline">
          Cancel
        </Link>
      </div>
    </AppShell>
  )
}
