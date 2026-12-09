import { motion, type HTMLMotionProps } from 'framer-motion'
import type { ReactNode } from 'react'

interface Props extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode
  interactive?: boolean
  padding?: 'sm' | 'md' | 'lg'
}

const pads = {
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-5',
}

export function Card({
  children,
  className = '',
  interactive = false,
  padding = 'md',
  ...rest
}: Props) {
  return (
    <motion.div
      whileTap={interactive ? { scale: 0.97 } : undefined}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      className={[
        'rounded-[24px] bg-surface border border-[rgba(255,200,120,0.08)]',
        pads[padding],
        interactive ? 'cursor-pointer' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </motion.div>
  )
}
