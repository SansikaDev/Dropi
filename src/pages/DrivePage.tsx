import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, List, SkipForward } from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { MapView } from '../components/map/MapView'
import { ProgressBar } from '../components/drive/ProgressBar'
import { DriveGuidance } from '../components/drive/DriveGuidance'
import { SlideToConfirm } from '../components/drive/SlideToConfirm'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { useDriveSession } from '../hooks/useDriveSession'
import { useGeolocation } from '../hooks/useGeolocation'
import { useRouteStops } from '../hooks/useRoutes'
import { bearingDegrees, distanceMeters } from '../lib/geo'
import { getSettings } from '../lib/db'
import { setLastRouteId } from '../lib/lastRoute'
import { bindWakeLockVisibility, releaseWakeLock, requestWakeLock } from '../lib/wakeLock'
import { useDrivingDirections } from '../hooks/useDrivingDirections'
import type { DriveSession, Stop } from '../types'

function playAlertBeep() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'square'
    osc.frequency.value = 880
    gain.gain.value = 0.08
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    setTimeout(() => {
      osc.stop()
      void ctx.close()
    }, 220)
  } catch {
    // ignore
  }
}

export function DrivePage() {
  const { routeId } = useParams<{ routeId: string }>()
  const { route, stops } = useRouteStops(routeId)
  const { session, loading, start, updateSession, markDone, clear } = useDriveSession(routeId)

  const [darkMap, setDarkMap] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [jumpOpen, setJumpOpen] = useState(false)
  const [driving, setDriving] = useState(false)
  const alertedFor = useRef<string | null>(null)

  const { position, error: geoError, accuracyLow } = useGeolocation({ enabled: driving })

  useEffect(() => {
    void getSettings().then((s) => {
      setDarkMap(s.dark_map)
      setSoundEnabled(s.sound_enabled)
    })
  }, [])

  useEffect(() => {
    if (routeId) setLastRouteId(routeId)
  }, [routeId])

  useEffect(() => {
    if (!driving) return
    void requestWakeLock()
    const unbind = bindWakeLockVisibility()
    return () => {
      unbind()
      void releaseWakeLock()
    }
  }, [driving])

  const currentStop = session ? stops[session.current_index] ?? null : null
  const doneCount = session?.completed_ids.length ?? 0
  const radius = session?.proximity_radius_m ?? 25

  const navTarget = useMemo(
    () =>
      currentStop
        ? { id: currentStop.id, lat: currentStop.lat, lng: currentStop.lng }
        : null,
    [currentStop],
  )

  const finished =
    Boolean(session) &&
    stops.length > 0 &&
    (session!.current_index >= stops.length || doneCount >= stops.length)

  const { route: roadRoute } = useDrivingDirections(
    driving && !finished && Boolean(currentStop),
    position,
    navTarget,
  )

  const crowDistance = useMemo(() => {
    if (!position || !currentStop) return null
    return distanceMeters(position.lat, position.lng, currentStop.lat, currentStop.lng)
  }, [position, currentStop])

  const distance = roadRoute?.distanceM ?? crowDistance

  const bearing = useMemo(() => {
    if (roadRoute?.nextStep?.bearingAfter != null) return roadRoute.nextStep.bearingAfter
    if (!position || !currentStop) return null
    return bearingDegrees(position.lat, position.lng, currentStop.lat, currentStop.lng)
  }, [position, currentStop, roadRoute])

  const inRange = crowDistance != null && crowDistance <= radius

  useEffect(() => {
    if (!inRange || !currentStop || !driving) return
    if (alertedFor.current === currentStop.id) return
    alertedFor.current = currentStop.id
    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400])
    if (soundEnabled) playAlertBeep()
  }, [inRange, currentStop, soundEnabled, driving])

  const beginFresh = async () => {
    if (!routeId) return
    await start(routeId, false)
    setDriving(true)
  }

  const advanceAfterDone = async () => {
    if (!session || !currentStop) return
    let next = session.current_index + 1
    while (next < stops.length && session.completed_ids.includes(stops[next].id)) {
      next += 1
    }
    await markDone(currentStop.id, Math.min(next, stops.length))
    alertedFor.current = null
  }

  const skip = async () => {
    if (!session) return
    const next = Math.min(session.current_index + 1, Math.max(0, stops.length - 1))
    await updateSession({ current_index: next })
    alertedFor.current = null
  }

  const goBack = async () => {
    if (!session) return
    const prev = Math.max(0, session.current_index - 1)
    await updateSession({ current_index: prev })
    alertedFor.current = null
  }

  if (loading) {
    return (
      <AppShell title="Drive">
        <p className="p-6 text-ink-muted">Loading…</p>
      </AppShell>
    )
  }

  if (!driving) {
    return (
      <StartGate
        routeName={route?.name ?? 'Route'}
        stopCount={stops.length}
        existing={session}
        onFresh={() => void beginFresh()}
        onResume={() => setDriving(true)}
        onRestart={() => {
          void clear().then(() => beginFresh())
        }}
      />
    )
  }

  return (
    <AppShell
      title={route?.name ?? 'Drive'}
      left={
        <Link to="/" className="p-2 text-ink-muted hover:text-ink" aria-label="Back">
          <ArrowLeft size={24} />
        </Link>
      }
      right={
        <button
          type="button"
          className="p-2 text-ink-muted hover:text-ink"
          aria-label="Jump to stop"
          onClick={() => setJumpOpen(true)}
        >
          <List size={24} />
        </button>
      }
    >
      <div className="flex-1 flex flex-col min-h-0">
        <div className="h-[28vh] min-h-[160px] relative">
          <MapView
            stops={stops}
            user={position}
            darkMap={darkMap}
            nextStopId={currentStop?.id ?? null}
            completedIds={session?.completed_ids ?? []}
            followUser
            proximityRadiusM={radius}
            navPath={roadRoute?.coordinates ?? null}
            hideStopOrderLine
          />
        </div>

        <div className="flex-1 flex flex-col gap-3 px-4 py-3 safe-pb overflow-y-auto">
          <ProgressBar done={doneCount} total={stops.length} />

          {geoError ? <p className="text-sm text-red-alert-bright">{geoError}</p> : null}
          {accuracyLow && position ? (
            <p className="text-sm text-amber-glow">
              GPS weak (±{Math.round(position.accuracy ?? 0)} m) — keep driving slowly
            </p>
          ) : null}

          {finished ? (
            <div className="rounded-3xl bg-success/20 border border-success p-6 text-center fade-in">
              <p className="text-2xl font-bold text-ink">All boxes done</p>
              <p className="text-ink-muted mt-2">{doneCount} deliveries on this route</p>
              <Button
                className="mt-4"
                size="xl"
                fullWidth
                onClick={() => void clear().then(() => (window.location.href = '/'))}
              >
                Finish & go home
              </Button>
            </div>
          ) : currentStop ? (
            <>
              <DriveGuidance
                boxNumber={currentStop.position}
                note={currentStop.note}
                distanceM={distance}
                bearingDeg={bearing}
                headingDeg={position?.heading ?? null}
                inRange={inRange}
                radiusM={radius}
                nextInstruction={roadRoute?.nextStep?.instruction ?? null}
                etaSec={roadRoute?.durationSec ?? null}
                routingActive={Boolean(roadRoute)}
              />

              {inRange ? (
                <SlideToConfirm
                  label={`Yes — delivered #${currentStop.position}`}
                  onConfirm={() => void advanceAfterDone()}
                />
              ) : (
                <div className="rounded-2xl border border-dashed border-night-600 px-4 py-3 text-center">
                  <p className="text-ink-muted text-sm">
                    When you are within{' '}
                    <span className="text-amber-bright font-semibold">{radius} m</span>, this becomes
                    a big slide to confirm delivery.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <Button variant="secondary" size="lg" onClick={() => void goBack()}>
                  <ChevronLeft size={20} /> Back
                </Button>
                <Button variant="secondary" size="lg" onClick={() => void skip()}>
                  <SkipForward size={20} /> Skip
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    if (
                      !inRange &&
                      confirm('Mark this box delivered even if you are not there yet?')
                    ) {
                      void advanceAfterDone()
                    } else if (inRange) {
                      void advanceAfterDone()
                    }
                  }}
                >
                  <ChevronRight size={20} /> Next
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </div>

      <JumpModal
        open={jumpOpen}
        stops={stops}
        session={session}
        onClose={() => setJumpOpen(false)}
        onJump={(i) => {
          void updateSession({ current_index: i })
          alertedFor.current = null
          setJumpOpen(false)
        }}
      />
    </AppShell>
  )
}

function JumpModal({
  open,
  stops,
  session,
  onClose,
  onJump,
}: {
  open: boolean
  stops: Stop[]
  session: DriveSession | null
  onClose: () => void
  onJump: (index: number) => void
}) {
  return (
    <Modal open={open} title="Jump to any box" onClose={onClose}>
      <p className="text-sm text-ink-muted mb-3">Tap a box to navigate to it next.</p>
      <ul className="max-h-72 overflow-y-auto flex flex-col gap-2">
        {stops.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              className="w-full min-h-14 rounded-xl px-4 text-left bg-night-800 border border-night-600 text-ink flex items-center justify-between"
              onClick={() => onJump(i)}
            >
              <span className="text-lg">
                Box #{s.position}
                {s.note ? ` — ${s.note}` : ''}
              </span>
              {session?.completed_ids.includes(s.id) ? (
                <span className="text-success text-sm">done</span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

function StartGate({
  routeName,
  stopCount,
  existing,
  onFresh,
  onResume,
  onRestart,
}: {
  routeName: string
  stopCount: number
  existing: DriveSession | null
  onFresh: () => void
  onResume: () => void
  onRestart: () => void
}) {
  const hasResume = Boolean(
    existing && (existing.completed_ids.length > 0 || existing.current_index > 0),
  )

  return (
    <AppShell
      title={routeName}
      left={
        <Link to="/" className="p-2 text-ink-muted hover:text-ink" aria-label="Back">
          <ArrowLeft size={24} />
        </Link>
      }
    >
      <div className="flex-1 flex flex-col justify-center px-5 gap-5 max-w-md mx-auto w-full safe-pb">
        <div>
          <h2 className="text-3xl font-bold text-ink">{routeName}</h2>
          <p className="text-ink-muted mt-2">{stopCount} postal boxes on this route</p>
        </div>

        <ol className="rounded-3xl bg-night-800 border border-night-600 p-4 flex flex-col gap-3 text-ink">
          <li className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-dim text-night-950 font-bold">
              1
            </span>
            <span>
              <strong className="text-amber-bright">Drive</strong> toward the next box — big arrow +
              distance tell you where to go.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-dim text-night-950 font-bold">
              2
            </span>
            <span>
              When you are close, the phone <strong className="text-red-alert-bright">alerts</strong>{' '}
              (vibrate + sound): deliver that box now.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-dim text-night-950 font-bold">
              3
            </span>
            <span>
              <strong className="text-amber-bright">Slide down</strong> to confirm, then the app
              guides you to the next box.
            </span>
          </li>
        </ol>

        {hasResume && existing ? (
          <>
            <p className="text-amber-glow text-sm text-center">
              In progress: {existing.completed_ids.length} done · next is stop{' '}
              {existing.current_index + 1}
            </p>
            <Button size="xl" fullWidth onClick={onResume}>
              Resume driving
            </Button>
            <Button size="lg" fullWidth variant="secondary" onClick={onRestart}>
              Restart from box #1
            </Button>
          </>
        ) : (
          <Button size="xl" fullWidth disabled={stopCount === 0} onClick={onFresh}>
            Start driving
          </Button>
        )}
      </div>
    </AppShell>
  )
}
