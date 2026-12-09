interface Props {
  done: number
  total: number
}

export function ProgressBar({ done, total }: Props) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100)
  return (
    <div className="w-full">
      <div className="flex justify-between text-sm text-ink-muted mb-1">
        <span>
          {done} / {total} done
        </span>
        <span>{pct}%</span>
      </div>
      <div className="h-3 rounded-full bg-night-700 overflow-hidden">
        <div
          className="h-full rounded-full bg-amber-dim transition-[width] duration-200 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
