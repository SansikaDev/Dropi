import { useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'

interface Props {
  label: string
  onConfirm: () => void
  disabled?: boolean
}

const THRESHOLD = 0.72

export function SlideToConfirm({ label, onConfirm, disabled }: Props) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startY = useRef(0)
  const maxTravel = useRef(120)

  const begin = (clientY: number) => {
    if (disabled) return
    const track = trackRef.current
    if (track) maxTravel.current = Math.max(80, track.clientHeight - 64)
    startY.current = clientY
    setDragging(true)
  }

  const move = (clientY: number) => {
    if (!dragging) return
    const dy = Math.max(0, Math.min(clientY - startY.current, maxTravel.current))
    setOffset(dy)
  }

  const end = () => {
    if (!dragging) return
    setDragging(false)
    if (offset / maxTravel.current >= THRESHOLD) {
      setOffset(maxTravel.current)
      onConfirm()
      setTimeout(() => setOffset(0), 200)
    } else {
      setOffset(0)
    }
  }

  const progress = maxTravel.current > 0 ? offset / maxTravel.current : 0

  return (
    <div
      ref={trackRef}
      className="relative h-36 w-full rounded-3xl bg-night-800 border-2 border-amber-dim/60 overflow-hidden touch-none select-none"
      role="slider"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        begin(e.clientY)
      }}
      onPointerMove={(e) => move(e.clientY)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="absolute inset-x-0 top-0 bg-success/30 transition-[height] duration-75"
        style={{ height: `${Math.min(100, progress * 100)}%` }}
      />
      <div
        className="absolute inset-x-3 flex flex-col items-center gap-1 transition-transform duration-75"
        style={{ transform: `translateY(${offset}px)` }}
      >
        <div
          className={[
            'mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-2xl',
            'bg-amber-dim text-night-950 text-lg font-bold shadow-lg',
            disabled ? 'opacity-40' : '',
          ].join(' ')}
        >
          <ChevronDown size={28} aria-hidden />
          {label}
        </div>
        <p className="text-sm text-ink-muted">Slide down to confirm</p>
      </div>
    </div>
  )
}
