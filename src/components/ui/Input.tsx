import { useId, useState, type InputHTMLAttributes } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
}

export function Input({ label, error, id, className = '', value, defaultValue, ...rest }: Props) {
  const autoId = useId()
  const inputId = id ?? autoId
  const [focused, setFocused] = useState(false)
  const filled =
    (typeof value === 'string' && value.length > 0) ||
    (typeof defaultValue === 'string' && defaultValue.length > 0) ||
    (typeof value === 'number' && !Number.isNaN(value))
  const float = focused || filled || rest.type === 'number' || Boolean(rest.placeholder)

  return (
    <label className="relative flex flex-col gap-1.5 w-full">
      <span
        className={[
          'pointer-events-none absolute left-4 transition-all duration-200 ease-out z-10',
          float
            ? 'top-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted'
            : 'top-1/2 -translate-y-1/2 text-base text-fg-faint',
        ].join(' ')}
      >
        {label}
      </span>
      <input
        id={inputId}
        value={value}
        defaultValue={defaultValue}
        className={[
          'min-h-16 w-full rounded-[20px] bg-surface border border-[rgba(255,200,120,0.1)]',
          'px-4 text-lg text-fg placeholder:text-transparent',
          float ? 'pt-6 pb-2' : 'py-4',
          'focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/25',
          error ? 'border-alert' : '',
          className,
        ].join(' ')}
        onFocus={(e) => {
          setFocused(true)
          rest.onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          rest.onBlur?.(e)
        }}
        {...rest}
      />
      {error ? <span className="text-sm text-alert px-1">{error}</span> : null}
    </label>
  )
}
