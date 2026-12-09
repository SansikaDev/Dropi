import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'

interface Props {
  title?: string
  left?: ReactNode
  right?: ReactNode
  children: ReactNode
  showBrand?: boolean
}

export function AppShell({ title, left, right, children, showBrand }: Props) {
  const online = useOnlineStatus()

  return (
    <div className="min-h-full flex flex-col">
      <header className="safe-pt sticky top-0 z-40 border-b border-night-700/80 bg-night-950/90 backdrop-blur-md">
        <div className="flex items-center gap-3 px-4 py-3 min-h-14">
          <div className="w-12 flex justify-start">{left}</div>
          <div className="flex-1 text-center">
            {showBrand ? (
              <Link to="/" className="text-2xl font-bold tracking-tight text-amber-bright">
                Dropi
              </Link>
            ) : (
              <h1 className="text-lg font-semibold text-ink truncate">{title}</h1>
            )}
          </div>
          <div className="w-12 flex justify-end">{right}</div>
        </div>
        {!online ? (
          <div className="flex items-center justify-center gap-2 bg-night-800 text-amber-dim text-sm py-1.5 px-3">
            <WifiOff size={16} aria-hidden />
            Offline — routes work on this device; sync when online
          </div>
        ) : null}
      </header>
      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  )
}
