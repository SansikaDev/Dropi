import { Navigation } from 'lucide-react'
import { formatDistance } from '../../lib/geo'

interface Props {
  boxNumber: number
  note?: string | null
  distanceM: number | null
  /** Absolute bearing to the box (degrees from north), or null */
  bearingDeg: number | null
  /** Device/GPS heading if available — used for a “turn this way” arrow */
  headingDeg: number | null
  inRange: boolean
  radiusM: number
}

/**
 * One clear instruction for a driver behind the wheel.
 * States: waiting GPS → drive toward → almost there → deliver now.
 */
export function DriveGuidance({
  boxNumber,
  note,
  distanceM,
  bearingDeg,
  headingDeg,
  inRange,
  radiusM,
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
    drive: 'Follow the arrow. Phone stays awake while you drive.',
    close: 'Slow down. Watch for the roadside postal box.',
    deliver: 'Put the paper in the box, then slide down to confirm.',
  }

  const shell =
    status === 'deliver'
      ? 'bg-red-alert border-red-alert-bright alert-pulse'
      : status === 'close'
        ? 'bg-amber-dim/25 border-amber-bright'
        : 'bg-night-800 border-night-600'

  return (
    <div
      className={`rounded-3xl border-2 px-4 py-5 text-center ${shell}`}
      role="status"
      aria-live="polite"
    >
      <p className="text-xs uppercase tracking-[0.2em] text-ink/80 mb-2">
        {status === 'deliver' ? 'Action required' : 'What to do'}
      </p>
      <p className="text-2xl sm:text-3xl font-bold text-ink leading-tight">{titles[status]}</p>
      <p className="mt-2 text-base text-ink/90">{hints[status]}</p>

      {note ? (
        <p className="mt-3 rounded-2xl bg-black/25 px-3 py-2 text-lg font-medium text-ink">
          Hint: {note}
        </p>
      ) : null}

      {status !== 'gps' && status !== 'deliver' ? (
        <div className="mt-5 flex items-center justify-center gap-6">
          <div
            className="flex h-24 w-24 items-center justify-center rounded-full bg-night-950/50 border-2 border-amber-dim"
            aria-hidden
          >
            <Navigation
              size={56}
              className="text-amber-bright"
              style={{ transform: `rotate(${arrowDeg}deg)` }}
            />
          </div>
          <div className="text-left">
            <p className="text-4xl font-bold tabular-nums text-amber-bright">
              {distanceM != null ? formatDistance(distanceM) : '—'}
            </p>
            <p className="text-sm text-ink-muted mt-1">to next box</p>
          </div>
        </div>
      ) : null}

      {status === 'deliver' ? (
        <p className="mt-4 text-xl font-bold text-ink">You are at the box</p>
      ) : null}
    </div>
  )
}
