import type { InputHTMLAttributes } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
}

export function Input({ label, error, id, className = '', ...rest }: Props) {
  const inputId = id ?? rest.name ?? label.replace(/\s+/g, '-').toLowerCase()
  return (
    <label className="flex flex-col gap-2 w-full">
      <span className="text-sm font-medium text-ink-muted uppercase tracking-wide">{label}</span>
      <input
        id={inputId}
        className={[
          'min-h-14 w-full rounded-2xl bg-night-800 border border-night-600 px-4 text-lg text-ink',
          'placeholder:text-ink-faint',
          'focus:border-amber-dim focus:outline-none focus:ring-2 focus:ring-amber-dim/40',
          error ? 'border-red-alert' : '',
          className,
        ].join(' ')}
        {...rest}
      />
      {error ? <span className="text-sm text-red-alert-bright">{error}</span> : null}
    </label>
  )
}
