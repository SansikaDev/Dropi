import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'alert'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'md' | 'lg' | 'xl'
  children: ReactNode
  fullWidth?: boolean
}

const variants: Record<Variant, string> = {
  primary:
    'bg-amber-dim text-night-950 hover:bg-amber-bright active:bg-amber-glow disabled:opacity-40',
  secondary:
    'bg-night-700 text-ink border border-night-600 hover:bg-night-600 active:bg-night-600 disabled:opacity-40',
  danger:
    'bg-red-alert/90 text-ink hover:bg-red-alert-bright active:bg-red-alert disabled:opacity-40',
  ghost: 'bg-transparent text-ink-muted hover:text-ink hover:bg-night-800 disabled:opacity-40',
  alert:
    'bg-red-alert text-ink font-bold alert-pulse hover:bg-red-alert-bright disabled:opacity-40',
}

const sizes: Record<NonNullable<Props['size']>, string> = {
  md: 'min-h-12 px-4 text-base rounded-xl',
  lg: 'min-h-14 px-5 text-lg rounded-2xl',
  xl: 'min-h-16 px-6 text-xl rounded-2xl font-semibold',
}

export function Button({
  variant = 'primary',
  size = 'lg',
  fullWidth,
  className = '',
  children,
  type = 'button',
  ...rest
}: Props) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center gap-2 transition-colors duration-150 ease-out select-none',
        'disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}
