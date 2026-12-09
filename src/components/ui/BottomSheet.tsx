import { useEffect, type ReactNode } from 'react'
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'framer-motion'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  title?: string
  onClose: () => void
  children: ReactNode
  /** snug | default | tall */
  height?: 'auto' | 'half' | 'tall'
}

const heightClass = {
  auto: 'max-h-[85dvh]',
  half: 'h-[55dvh]',
  tall: 'h-[80dvh]',
}

export function BottomSheet({ open, title, onClose, children, height = 'auto' }: Props) {
  const dragControls = useDragControls()

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 80 || info.velocity.y > 500) onClose()
  }

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[2000] flex items-end justify-center" role="dialog" aria-modal>
          <motion.button
            type="button"
            aria-label="Close sheet"
            className="absolute inset-0 bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            className={[
              'relative w-full max-w-lg rounded-t-[28px] bg-surface-raised',
              'border border-b-0 border-[rgba(255,200,120,0.1)]',
              'safe-pb overflow-hidden flex flex-col',
              heightClass[height],
            ].join(' ')}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={onDragEnd}
          >
            <div
              className="flex flex-col items-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none"
              onPointerDown={(e) => dragControls.start(e)}
            >
              <div className="h-1.5 w-11 rounded-full bg-fg-faint/50" />
            </div>

            {title ? (
              <div className="flex items-center justify-between gap-3 px-5 pb-3">
                <h2 className="text-xl font-semibold text-fg truncate">{title}</h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-14 w-14 items-center justify-center rounded-full text-fg-muted hover:bg-surface hover:text-fg"
                  aria-label="Close"
                >
                  <X size={22} strokeWidth={2} />
                </button>
              </div>
            ) : null}

            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">{children}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
