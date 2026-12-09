import { motion, type HTMLMotionProps } from 'framer-motion'
import type { ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'alert'
type Size = 'md' | 'lg' | 'xl'

interface Props extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant
  size?: Size
  children: ReactNode
  fullWidth?: boolean
}

const variants: Record<Variant, string> = {
  primary:
    'bg-accent text-bg font-semibold shadow-[var(--shadow-glow)] hover:bg-accent-glow active:brightness-95 disabled:opacity-40 disabled:shadow-none',
  secondary:
    'bg-surface-raised text-fg border border-[rgba(255,200,120,0.12)] hover:border-[rgba(255,200,120,0.22)] disabled:opacity-40',
  danger:
    'bg-alert/90 text-fg font-semibold hover:bg-alert disabled:opacity-40',
  ghost: 'bg-transparent text-fg-muted hover:text-fg hover:bg-surface disabled:opacity-40',
  alert:
    'bg-alert text-fg font-bold alert-pulse hover:bg-alert-soft disabled:opacity-40',
}

const sizes: Record<Size, string> = {
  md: 'min-h-14 px-5 text-base rounded-full',
  lg: 'min-h-14 px-6 text-lg rounded-full',
  xl: 'min-h-16 px-7 text-xl rounded-full font-semibold',
}

export function Button({
  variant = 'primary',
  size = 'lg',
  fullWidth,
  className = '',
  children,
  type = 'button',
  disabled,
  ...rest
}: Props) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      className={[
        'inline-flex items-center justify-center gap-2 select-none',
        'transition-[background-color,box-shadow,border-color,color] duration-200 ease-out',
        'disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </motion.button>
  )
}
