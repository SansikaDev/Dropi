import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Copy,
  MoreVertical,
  Navigation,
  Pencil,
  Plus,
  Search,
  Settings,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { useAuthContext } from '../context/AuthContext'
import { useRoutes } from '../hooks/useRoutes'
import { db } from '../lib/db'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { generateShareCode } from '../utils/shareCode'
import {
  downloadJson,
  downloadText,
  parseImportJson,
  toExportJson,
  toGpx,
} from '../utils/exportRoute'
import { v4 as uuidv4 } from 'uuid'
import type { Stop } from '../types'
import { enqueueSync, syncAll } from '../lib/sync'
import { setLastRouteId } from '../lib/lastRoute'
import { useSync } from '../hooks/useSync'

export function HomePage() {
  const { user, profile, signOut } = useAuthContext()
  const navigate = useNavigate()
  const sync = useSync(user?.id)
  const {
    routes,
    loading,
    createRoute,
    renameRoute,
    deleteRoute,
    duplicateRoute,
    getRouteWithStops,
  } = useRoutes(user?.id)

  const [query, setQuery] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [menuId, setMenuId] = useState<string | null>(null)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [shareInfo, setShareInfo] = useState<{ code: string; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return routes
    return routes.filter((r) => r.name.toLowerCase().includes(q))
  }, [routes, query])

  const [stopCounts, setStopCounts] = useState<Record<string, number>>({})

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const counts: Record<string, number> = {}
      for (const r of routes) {
        counts[r.id] = await db.stops.where('route_id').equals(r.id).count()
      }
      if (!cancelled) setStopCounts(counts)
    })()
    return () => {
      cancelled = true
    }
  }, [routes])

  const onCreate = async () => {
    if (!newName.trim()) return
    setBusy(true)
    try {
      const route = await createRoute(newName)
      setCreateOpen(false)
      setNewName('')
      setLastRouteId(route.id)
      navigate(`/record/${route.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create route')
    } finally {
      setBusy(false)
    }
  }

  const onShare = async (routeId: string) => {
    setBusy(true)
    setError(null)
    try {
      if (!user || !isSupabaseConfigured) {
        throw new Error('Sharing needs an online Supabase connection')
      }
      await syncAll(user.id)
      const code = generateShareCode()
      const { error: shareErr } = await supabase.from('route_shares').insert({
        route_id: routeId,
        share_code: code,
        created_by: user.id,
      })
      if (shareErr) throw shareErr
      const url = `${window.location.origin}/share/${code}`
      setShareInfo({ code, url })
      setMenuId(null)
      try {
        await navigator.clipboard.writeText(url)
      } catch {
        // ignore clipboard failures
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Share failed')
    } finally {
      setBusy(false)
    }
  }

  const onExport = async (routeId: string, format: 'json' | 'gpx') => {
    const full = await getRouteWithStops(routeId)
    if (!full) return
    const safe = full.name.replace(/[^\w\-]+/g, '_')
    if (format === 'json') {
      downloadJson(`${safe}.dropi.json`, toExportJson(full))
    } else {
      downloadText(`${safe}.gpx`, toGpx(full), 'application/gpx+xml')
    }
    setMenuId(null)
  }

  const onImportFile = async (file: File) => {
    if (!user) return
    try {
      const text = await file.text()
      const data = parseImportJson(text)
      const now = new Date().toISOString()
      const routeId = uuidv4()
      const route = {
        id: routeId,
        owner_id: user.id,
        name: data.route.name,
        created_at: now,
        updated_at: now,
        sync_status: 'pending' as const,
        last_used_at: null,
      }
      await db.routes.put(route)
      await enqueueSync('route', route.id, route)
      for (const s of data.route.stops) {
        const stop: Stop = {
          id: uuidv4(),
          route_id: routeId,
          position: s.position,
          lat: s.lat,
          lng: s.lng,
          accuracy: s.accuracy,
          note: s.note,
          photo_url: null,
          sync_status: 'pending',
        }
        await db.stops.put(stop)
        await enqueueSync('stop', stop.id, stop)
      }
      void syncAll(user.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
    }
  }

  return (
    <AppShell
      showBrand
      showNav
      right={
        <Link to="/settings" aria-label="Settings" className="p-2 text-ink-muted hover:text-ink">
          <Settings size={24} />
        </Link>
      }
    >
      <div className="flex-1 flex flex-col px-4 py-4 gap-4 max-w-lg mx-auto w-full safe-pb">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-ink-muted text-sm">
              {profile?.email ?? user?.email}
              {profile?.plan ? (
                <span className="ml-2 text-amber-dim uppercase text-xs tracking-wider">
                  {profile.plan}
                </span>
              ) : null}
            </p>
            <h2 className="text-2xl font-bold text-ink mt-1">My routes</h2>
          </div>
          <Button variant="ghost" size="md" onClick={() => void signOut()} className="!min-h-10 text-sm">
            Sign out
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" size={20} />
          <input
            type="search"
            placeholder="Search routes"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full min-h-14 rounded-2xl bg-night-800 border border-night-600 pl-12 pr-4 text-lg text-ink placeholder:text-ink-faint focus:border-amber-dim focus:outline-none focus:ring-2 focus:ring-amber-dim/40"
          />
        </div>

        {error ? (
          <p className="text-red-alert-bright text-sm" role="alert">
            {error}
          </p>
        ) : null}

        {sync.last?.errors ? (
          <div className="rounded-2xl border border-alert/40 bg-alert/10 px-4 py-3 text-sm text-alert">
            <p className="font-medium">{sync.last.message}</p>
            <button
              type="button"
              className="mt-2 underline text-fg"
              onClick={() => void sync.run()}
            >
              {sync.syncing ? 'Syncing…' : 'Try sync again'}
            </button>
          </div>
        ) : sync.last?.message && (sync.last.pushed > 0 || sync.last.pulled > 0) ? (
          <p className="text-sm text-done text-center">{sync.last.message}</p>
        ) : null}

        <div className="flex gap-2">
          <Button
            fullWidth
            size="xl"
            onClick={() => {
              setNewName('')
              setCreateOpen(true)
            }}
          >
            <Plus size={24} /> New route
          </Button>
          <Button
            variant="secondary"
            size="xl"
            aria-label="Import route"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={22} />
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onImportFile(f)
              e.target.value = ''
            }}
          />
        </div>

        {loading ? (
          <p className="text-ink-muted text-center py-8">Loading routes…</p>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-night-600 p-8 text-center">
            <p className="text-ink text-lg font-medium">No routes yet</p>
            <p className="text-ink-muted mt-2">
              Create a route, then tag each postal box as you drive past it once.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {filtered.map((route) => (
              <li
                key={route.id}
                className="rounded-2xl bg-night-800/80 border border-night-600 p-4 fade-in"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-semibold text-ink truncate">{route.name}</h3>
                    <p className="text-sm text-ink-muted mt-1">
                      {stopCounts[route.id] ?? '…'} stops
                      {route.last_used_at
                        ? ` · last used ${new Date(route.last_used_at).toLocaleDateString()}`
                        : ''}
                      {route.sync_status === 'pending' ? ' · syncing…' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="p-2 rounded-xl text-ink-muted hover:bg-night-700 hover:text-ink min-h-12 min-w-12"
                    aria-label="Route actions"
                    onClick={() => setMenuId(menuId === route.id ? null : route.id)}
                  >
                    <MoreVertical size={22} />
                  </button>
                </div>

                {menuId === route.id ? (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => {
                        setRenameId(route.id)
                        setRenameValue(route.name)
                        setMenuId(null)
                      }}
                    >
                      <Pencil size={18} /> Rename
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => void duplicateRoute(route.id).then(() => setMenuId(null))}
                    >
                      <Copy size={18} /> Duplicate
                    </Button>
                    <Button variant="secondary" size="md" onClick={() => void onShare(route.id)}>
                      <Share2 size={18} /> Share
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => void onExport(route.id, 'json')}
                    >
                      Export JSON
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => void onExport(route.id, 'gpx')}
                    >
                      Export GPX
                    </Button>
                    <Button
                      variant="danger"
                      size="md"
                      onClick={() => {
                        if (confirm(`Delete “${route.name}”?`)) {
                          void deleteRoute(route.id)
                          setMenuId(null)
                        }
                      }}
                    >
                      <Trash2 size={18} /> Delete
                    </Button>
                  </div>
                ) : null}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => {
                      setLastRouteId(route.id)
                      navigate(`/record/${route.id}`)
                    }}
                  >
                    Edit / Record
                  </Button>
                  <Button
                    size="lg"
                    disabled={(stopCounts[route.id] ?? 0) === 0}
                    onClick={() => {
                      setLastRouteId(route.id)
                      navigate(`/drive/${route.id}`)
                    }}
                  >
                    <Navigation size={20} /> Drive
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal open={createOpen} title="New route" onClose={() => setCreateOpen(false)}>
        <div className="flex flex-col gap-4">
          <Input
            label="Route name"
            placeholder="Tuesday Village Route"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
          />
          <Button size="xl" fullWidth disabled={busy || !newName.trim()} onClick={() => void onCreate()}>
            Create & start recording
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(renameId)}
        title="Rename route"
        onClose={() => setRenameId(null)}
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Name"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
          />
          <Button
            size="xl"
            fullWidth
            disabled={!renameValue.trim()}
            onClick={() => {
              if (renameId) void renameRoute(renameId, renameValue)
              setRenameId(null)
            }}
          >
            Save
          </Button>
        </div>
      </Modal>

      <Modal open={Boolean(shareInfo)} title="Share route" onClose={() => setShareInfo(null)}>
        {shareInfo ? (
          <div className="flex flex-col gap-3">
            <p className="text-ink-muted text-sm">
              Send this link or code. The other driver signs in and the route is copied into their
              account.
            </p>
            <p className="text-3xl font-bold tracking-[0.2em] text-amber-bright text-center py-2">
              {shareInfo.code}
            </p>
            <p className="text-sm text-ink break-all bg-night-800 rounded-xl p-3">{shareInfo.url}</p>
            <Button
              size="lg"
              fullWidth
              onClick={() => void navigator.clipboard.writeText(shareInfo.url)}
            >
              Copy link
            </Button>
          </div>
        ) : null}
      </Modal>
    </AppShell>
  )
}
