import { CornerUpRight, Navigation } from 'lucide-react'
import { formatDistance } from '../../lib/geo'
import { formatDuration } from '../../lib/routing'

interface Props {
  boxNumber: number
  note?: string | null
  /** Prefer road distance when routing is available */
  distanceM: number | null
  bearingDeg: number | null
  headingDeg: number | null
  inRange: boolean
  radiusM: number
  /** Next turn / road instruction from OSRM */
  nextInstruction?: string | null
  etaSec?: number | null
  routingActive?: boolean
}

/**
 * One clear instruction for a driver behind the wheel.
 * Uses road routing when available (Google Maps–style cue, free OSRM).
 */
export function DriveGuidance({
  boxNumber,
  note,
  distanceM,
  bearingDeg,
  headingDeg,
  inRange,
  radiusM,
  nextInstruction = null,
  etaSec = null,
  routingActive = false,
}: Props) {
  const relative =
    bearingDeg != null && headingDeg != null
      ? ((bearingDeg - headingDeg + 540) % 360) - 180
      : bearingDeg

  const arrowDeg = relative ?? 0

  let status: 'gps' | 'drive' | 'close' | 'deliver'
  if (distanceM == null) status = 'gps'
  else if (inRange) status = 'deliver'
  else if (distanceM <= radiusM * 3) status = 'close'
  else status = 'drive'

  const titles = {
    gps: 'Getting your location…',
    drive: `Drive to box #${boxNumber}`,
    close: `Almost there — box #${boxNumber}`,
    deliver: `STOP — deliver box #${boxNumber}`,
  }

  const hints = {
    gps: 'Keep the phone visible. GPS needs a moment outdoors.',
    drive: routingActive
      ? 'Follow the amber line on the map — like a sat-nav.'
      : 'Follow the arrow toward the next box.',
    close: 'Slow down. Watch for the roadside postal box.',
    deliver: 'Put the paper in the box, then slide down to confirm.',
  }

  const shell =
    status === 'deliver'
      ? 'bg-alert border-alert-soft alert-pulse'
      : status === 'close'
        ? 'bg-accent/20 border-accent'
        : 'bg-surface border-[rgba(255,200,120,0.12)]'

  return (
    <div
      className={`rounded-[24px] border-2 px-4 py-5 text-center ${shell}`}
      role="status"
      aria-live="polite"
    >
      <p className="text-xs uppercase tracking-[0.2em] text-fg/80 mb-2">
        {status === 'deliver' ? 'Action required' : 'What to do'}
      </p>
      <p className="text-2xl sm:text-3xl font-bold text-fg leading-tight">{titles[status]}</p>
      <p className="mt-2 text-base text-fg/90">{hints[status]}</p>

      {note ? (
        <p className="mt-3 rounded-2xl bg-black/25 px-3 py-2 text-lg font-medium text-fg">
          Hint: {note}
        </p>
      ) : null}

      {status !== 'gps' && status !== 'deliver' && nextInstruction ? (
        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-bg/50 border border-[rgba(255,200,120,0.12)] px-4 py-3 text-left">
          <CornerUpRight className="shrink-0 text-accent mt-0.5" size={28} strokeWidth={2} />
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wider text-fg-muted">Next turn</p>
            <p className="text-lg font-semibold text-fg leading-snug">{nextInstruction}</p>
          </div>
        </div>
      ) : null}

      {status !== 'gps' && status !== 'deliver' ? (
        <div className="mt-5 flex items-center justify-center gap-6">
          <div
            className="flex h-24 w-24 items-center justify-center rounded-full bg-bg/50 border-2 border-accent"
            aria-hidden
          >
            <Navigation
              size={56}
              className="text-accent transition-transform duration-300 ease-out"
              style={{ transform: `rotate(${arrowDeg}deg)` }}
            />
          </div>
          <div className="text-left">
            <p className="text-4xl font-bold tabular-nums text-accent">
              {distanceM != null ? formatDistance(distanceM) : '—'}
            </p>
            <p className="text-sm text-fg-muted mt-1">
              {routingActive ? 'by road' : 'straight line'}
              {etaSec != null && routingActive ? ` · ${formatDuration(etaSec)}` : ''}
            </p>
          </div>
        </div>
      ) : null}

      {status === 'deliver' ? (
        <p className="mt-4 text-xl font-bold text-fg">You are at the box</p>
      ) : null}
    </div>
  )
}
