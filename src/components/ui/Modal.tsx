import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Button'

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

export function Modal({ open, title, onClose, children }: Props) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-[2000] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-night-900 border border-night-600 p-5 safe-pb fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 id="modal-title" className="text-xl font-semibold text-ink">
            {title}
          </h2>
          <Button variant="ghost" size="md" aria-label="Close" onClick={onClose} className="!min-h-12 !px-3">
            <X size={24} />
          </Button>
        </div>
        {children}
      </div>
    </div>
  )
}
