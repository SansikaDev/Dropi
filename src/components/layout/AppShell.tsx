import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { BottomNav } from './BottomNav'

interface Props {
  title?: string
  left?: ReactNode
  right?: ReactNode
  children: ReactNode
  showBrand?: boolean
  /** Show floating bottom nav (home / settings). Off for login & immersive map modes. */
  showNav?: boolean
}

export function AppShell({
  title,
  left,
  right,
  children,
  showBrand,
  showNav = false,
}: Props) {
  const online = useOnlineStatus()

  return (
    <div className="min-h-full flex flex-col">
      <header className="safe-pt sticky top-0 z-40 border-b border-[rgba(255,200,120,0.06)] bg-bg/85 backdrop-blur-xl">
        <div className="flex items-center gap-3 px-4 py-3 min-h-14">
          <div className="w-14 flex justify-start">{left}</div>
          <div className="flex-1 text-center">
            {showBrand ? (
              <Link to="/" className="text-2xl font-bold tracking-tight text-accent">
                Dropi
              </Link>
            ) : (
              <h1 className="text-lg font-semibold text-fg truncate">{title}</h1>
            )}
          </div>
          <div className="w-14 flex justify-end">{right}</div>
        </div>
        {!online ? (
          <div className="flex items-center justify-center gap-2 bg-surface text-accent text-sm py-2 px-3">
            <WifiOff size={16} strokeWidth={2} aria-hidden />
            Offline — routes work on this device; sync when online
          </div>
        ) : null}
      </header>
      <main className={`flex-1 flex flex-col ${showNav ? 'safe-nav-pb' : ''}`}>{children}</main>
      {showNav ? <BottomNav /> : null}
    </div>
  )
}
