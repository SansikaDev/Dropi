import type { ReactNode } from 'react'
import { BottomSheet } from './BottomSheet'

/** @deprecated Prefer BottomSheet — kept as a thin alias so existing pages keep working. */
export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <BottomSheet open={open} title={title} onClose={onClose}>
      {children}
    </BottomSheet>
  )
}
