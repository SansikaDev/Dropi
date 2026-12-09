import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Camera, Crosshair, MapPin, Trash2 } from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { MapView } from '../components/map/MapView'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { useGeolocation } from '../hooks/useGeolocation'
import { useRouteStops } from '../hooks/useRoutes'
import { compressPhoto } from '../lib/photos'
import { getSettings } from '../lib/db'
import { setLastRouteId } from '../lib/lastRoute'

export function RecordPage() {
  const { routeId } = useParams<{ routeId: string }>()
  const { route, stops, addStopAt, updateStop, deleteStop, reorderStops } = useRouteStops(routeId)
  const { position, error: geoError, permission, accuracyLow, refresh } = useGeolocation({
    enabled: true,
  })

  const [note, setNote] = useState('')
  const [photoLocal, setPhotoLocal] = useState<string | null>(null)
  const [tagging, setTagging] = useState(false)
  const [editStopId, setEditStopId] = useState<string | null>(null)
  const [editNote, setEditNote] = useState('')
  const [darkMap, setDarkMap] = useState(true)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    void getSettings().then((s) => setDarkMap(s.dark_map))
  }, [])

  useEffect(() => {
    if (routeId) setLastRouteId(routeId)
  }, [routeId])

  const editStop = editStopId ? stops.find((s) => s.id === editStopId) : null

  const onTag = async () => {
    if (!position) {
      setMsg('Waiting for GPS fix…')
      refresh()
      return
    }
    setTagging(true)
    setMsg(null)
    try {
      await addStopAt({
        lat: position.lat,
        lng: position.lng,
        accuracy: position.accuracy,
        note: note.trim() || null,
        photo_local: photoLocal,
      })
      setNote('')
      setPhotoLocal(null)
      setMsg(`Tagged box #${stops.length + 1}`)
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not tag box')
    } finally {
      setTagging(false)
    }
  }

  const onPhoto = async (file: File | undefined) => {
    if (!file) return
    try {
      const dataUrl = await compressPhoto(file)
      setPhotoLocal(dataUrl)
    } catch {
      setMsg('Could not compress photo')
    }
  }

  const moveStop = async (id: string, dir: -1 | 1) => {
    const ids = stops.map((s) => s.id)
    const i = ids.indexOf(id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    await reorderStops(ids)
  }

  return (
    <AppShell
      title={route?.name ?? 'Record'}
      left={
        <Link to="/" className="p-2 text-ink-muted hover:text-ink" aria-label="Back">
          <ArrowLeft size={24} />
        </Link>
      }
    >
      <div className="flex-1 flex flex-col min-h-0">
        <div className="h-[42vh] min-h-[220px] relative">
          <MapView
            stops={stops}
            user={position}
            darkMap={darkMap}
            draggableStops
            onStopDrag={(id, lat, lng) => void updateStop(id, { lat, lng, accuracy: null })}
            onStopClick={(s) => {
              setEditStopId(s.id)
              setEditNote(s.note ?? '')
            }}
          />
          <button
            type="button"
            className="absolute bottom-3 right-3 z-[500] min-h-12 min-w-12 rounded-2xl bg-night-800/95 border border-night-600 text-amber-bright flex items-center justify-center"
            onClick={refresh}
            aria-label="Recenter GPS"
          >
            <Crosshair size={22} />
          </button>
        </div>

        <div className="flex-1 flex flex-col gap-3 px-4 py-3 safe-pb overflow-y-auto">
          <div className="rounded-2xl bg-night-800 border border-night-600 px-4 py-3 text-sm text-ink-muted">
            <strong className="text-amber-bright">Record mode:</strong> stop at each postal box,
            then tap <strong className="text-ink">Tag box here</strong> to save its GPS. Do this
            once per route — later use <strong className="text-ink">Drive</strong> to find them in
            the dark.
          </div>
          {permission === 'denied' || geoError ? (
            <p className="rounded-2xl bg-red-alert/20 border border-red-alert text-red-alert-bright px-4 py-3 text-sm">
              {geoError ?? 'GPS permission denied'}
            </p>
          ) : null}
          {accuracyLow && position ? (
            <p className="rounded-2xl bg-amber-dim/15 border border-amber-dim/40 text-amber-glow px-4 py-2 text-sm">
              Low GPS accuracy (±{Math.round(position.accuracy ?? 0)} m). Wait for a better fix if
              possible.
            </p>
          ) : null}
          {msg ? <p className="text-sm text-amber-bright text-center">{msg}</p> : null}

          <Input
            label="Note (optional)"
            placeholder="red box, left side"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <div className="flex gap-2 items-center">
            <label className="flex-1">
              <span className="sr-only">Add photo</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void onPhoto(e.target.files?.[0])}
              />
              <span className="inline-flex w-full min-h-14 items-center justify-center gap-2 rounded-2xl bg-night-700 border border-night-600 text-ink cursor-pointer">
                <Camera size={22} /> {photoLocal ? 'Photo ready' : 'Photo'}
              </span>
            </label>
            {photoLocal ? (
              <img
                src={photoLocal}
                alt="Stop preview"
                className="h-14 w-14 rounded-xl object-cover border border-night-600"
              />
            ) : null}
          </div>

          <Button size="xl" fullWidth disabled={tagging || !position} onClick={() => void onTag()}>
            <MapPin size={26} />
            {tagging ? 'Saving…' : `Tag box here (#${stops.length + 1})`}
          </Button>

          <div>
            <h3 className="text-sm uppercase tracking-wide text-ink-muted mb-2">
              Stops ({stops.length})
            </h3>
            {stops.length === 0 ? (
              <p className="text-ink-faint text-sm">No boxes tagged yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {stops.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center gap-2 rounded-xl bg-night-800 border border-night-600 px-3 py-2"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-dim text-night-950 font-bold text-sm">
                      {s.position}
                    </span>
                    <button
                      type="button"
                      className="flex-1 text-left min-w-0"
                      onClick={() => {
                        setEditStopId(s.id)
                        setEditNote(s.note ?? '')
                      }}
                    >
                      <p className="text-ink truncate text-sm">
                        {s.note || `${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`}
                      </p>
                      {s.accuracy != null ? (
                        <p className="text-ink-faint text-xs">±{Math.round(s.accuracy)} m</p>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      className="min-h-10 min-w-10 text-ink-muted"
                      aria-label="Move up"
                      onClick={() => void moveStop(s.id, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="min-h-10 min-w-10 text-ink-muted"
                      aria-label="Move down"
                      onClick={() => void moveStop(s.id, 1)}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="min-h-10 min-w-10 text-red-alert-bright"
                      aria-label="Delete stop"
                      onClick={() => {
                        if (confirm(`Delete box #${s.position}?`)) void deleteStop(s.id)
                      }}
                    >
                      <Trash2 size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(editStop)}
        title={editStop ? `Box #${editStop.position}` : 'Edit stop'}
        onClose={() => setEditStopId(null)}
      >
        {editStop ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-ink-muted">
              {editStop.lat.toFixed(6)}, {editStop.lng.toFixed(6)}
              <br />
              Drag the pin on the map to correct position.
            </p>
            <Input
              label="Note"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
            />
            {(editStop.photo_local || editStop.photo_url) && (
              <img
                src={editStop.photo_local || editStop.photo_url || ''}
                alt="Stop"
                className="w-full max-h-48 object-cover rounded-2xl"
              />
            )}
            <Button
              size="xl"
              fullWidth
              onClick={() => {
                void updateStop(editStop.id, { note: editNote.trim() || null })
                setEditStopId(null)
              }}
            >
              Save note
            </Button>
          </div>
        ) : null}
      </Modal>
    </AppShell>
  )
}
