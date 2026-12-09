import { MapPin } from 'lucide-react'

interface Props {
  boxNumber: number
  note?: string | null
}

export function ProximityAlert({ boxNumber, note }: Props) {
  return (
    <div
      className="alert-pulse rounded-3xl bg-red-alert px-5 py-5 text-center border-2 border-red-alert-bright"
      role="alert"
      aria-live="assertive"
    >
      <div className="flex items-center justify-center gap-2 text-ink mb-1">
        <MapPin size={28} aria-hidden />
        <span className="text-2xl font-bold tracking-wide">BOX #{boxNumber}</span>
      </div>
      <p className="text-xl font-semibold text-ink">Deliver now</p>
      {note ? <p className="mt-2 text-base text-ink/90">{note}</p> : null}
    </div>
  )
}
