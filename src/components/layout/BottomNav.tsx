import { useCallback, useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MapPinned, Navigation, Route, UserRound } from 'lucide-react'
import { liveQuery } from 'dexie'
import { db } from '../../lib/db'
import { getLastRouteId, setLastRouteId } from '../../lib/lastRoute'
import { useAuthContext } from '../../context/AuthContext'
import { BottomSheet } from '../ui/BottomSheet'
import { Button } from '../ui/Button'
import type { Route as DropiRoute } from '../../types'

type TabId = 'routes' | 'record' | 'drive' | 'profile'
type Mode = 'record' | 'drive'

interface RouteOption extends DropiRoute {
  stopCount: number
}

export function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuthContext()
  const [routes, setRoutes] = useState<RouteOption[]>([])
  const [pickerMode, setPickerMode] = useState<Mode | null>(null)

  useEffect(() => {
    if (!user?.id) {
      setRoutes([])
      return
    }
    const sub = liveQuery(async () => {
      const rows = await db.routes.where('owner_id').equals(user.id).reverse().sortBy('updated_at')
      const withCounts: RouteOption[] = []
      for (const r of rows) {
        const stopCount = await db.stops.where('route_id').equals(r.id).count()
        withCounts.push({ ...r, stopCount })
      }
      return withCounts
    }).subscribe({
      next: (rows) => setRoutes(rows),
      error: () => setRoutes([]),
    })
    return () => sub.unsubscribe()
  }, [user?.id])

  const openMode = useCallback(
    (mode: Mode) => {
      if (routes.length === 0) {
        window.alert('Create a route on the Routes tab first.')
        navigate('/')
        return
      }
      if (routes.length === 1) {
        const only = routes[0]
        if (mode === 'drive' && only.stopCount === 0) {
          window.alert('This route has no boxes yet. Record some stops first.')
          navigate(`/record/${only.id}`)
          return
        }
        setLastRouteId(only.id)
        navigate(mode === 'record' ? `/record/${only.id}` : `/drive/${only.id}`)
        return
      }
      // Multiple routes → always let the driver pick
      setPickerMode(mode)
    },
    [routes, navigate],
  )

  const pickRoute = (route: RouteOption) => {
    if (!pickerMode) return
    if (pickerMode === 'drive' && route.stopCount === 0) {
      window.alert('This route has no boxes yet. Open Record to tag boxes first.')
      return
    }
    setLastRouteId(route.id)
    const mode = pickerMode
    setPickerMode(null)
    navigate(mode === 'record' ? `/record/${route.id}` : `/drive/${route.id}`)
  }

  const lastId = getLastRouteId()

  const tabs: Array<{
    id: TabId
    label: string
    icon: typeof Route
    match: (path: string) => boolean
    onClick?: () => void
    to?: string
  }> = [
    {
      id: 'routes',
      label: 'Routes',
      icon: Route,
      to: '/',
      match: (p) => p === '/',
    },
    {
      id: 'record',
      label: 'Record',
      icon: MapPinned,
      match: (p) => p.startsWith('/record'),
      onClick: () => openMode('record'),
    },
    {
      id: 'drive',
      label: 'Drive',
      icon: Navigation,
      match: (p) => p.startsWith('/drive'),
      onClick: () => openMode('drive'),
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: UserRound,
      to: '/settings',
      match: (p) => p.startsWith('/settings'),
    },
  ]

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-50 px-3"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
        aria-label="Main"
      >
        <div className="mx-auto max-w-lg rounded-full border border-[rgba(255,200,120,0.1)] bg-surface/90 backdrop-blur-xl shadow-[0_-8px_32px_rgba(0,0,0,0.35)]">
          <ul className="grid grid-cols-4 gap-0 p-1.5">
            {tabs.map((tab) => {
              const active = tab.match(location.pathname)
              const Icon = tab.icon
              const className =
                'relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-full px-1 text-xs font-medium'

              const inner = (
                <>
                  {active ? (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-0 rounded-full bg-accent/15 border border-accent/25"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  ) : null}
                  <Icon
                    size={22}
                    strokeWidth={2}
                    className={active ? 'text-accent relative z-10' : 'text-fg-muted relative z-10'}
                  />
                  <span
                    className={active ? 'relative z-10 text-accent' : 'relative z-10 text-fg-muted'}
                  >
                    {tab.label}
                  </span>
                </>
              )

              return (
                <li key={tab.id} className="relative">
                  {tab.to ? (
                    <NavLink to={tab.to} className={className}>
                      {inner}
                    </NavLink>
                  ) : (
                    <button type="button" className={className} onClick={tab.onClick}>
                      {inner}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </nav>

      <BottomSheet
        open={pickerMode != null}
        title={pickerMode === 'drive' ? 'Choose route to drive' : 'Choose route to record'}
        onClose={() => setPickerMode(null)}
        height="half"
      >
        <p className="text-fg-muted text-sm mb-4">
          You have {routes.length} routes. Pick which one to{' '}
          {pickerMode === 'drive' ? 'drive' : 'edit'}.
        </p>
        <ul className="flex flex-col gap-2 pb-2">
          {routes.map((route) => {
            const isLast = route.id === lastId
            const driveBlocked = pickerMode === 'drive' && route.stopCount === 0
            return (
              <li key={route.id}>
                <button
                  type="button"
                  disabled={driveBlocked}
                  onClick={() => pickRoute(route)}
                  className={[
                    'w-full min-h-16 rounded-[20px] px-4 py-3 text-left border transition-colors',
                    'bg-surface border-[rgba(255,200,120,0.1)]',
                    driveBlocked
                      ? 'opacity-45 cursor-not-allowed'
                      : 'hover:border-accent/40 active:scale-[0.98]',
                    isLast ? 'border-accent/35' : '',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold text-fg truncate">{route.name}</p>
                      <p className="text-sm text-fg-muted mt-0.5">
                        {route.stopCount} {route.stopCount === 1 ? 'stop' : 'stops'}
                        {isLast ? ' · last used' : ''}
                        {driveBlocked ? ' · add boxes first' : ''}
                      </p>
                    </div>
                    {pickerMode === 'drive' ? (
                      <Navigation className="shrink-0 text-accent" size={22} strokeWidth={2} />
                    ) : (
                      <MapPinned className="shrink-0 text-accent" size={22} strokeWidth={2} />
                    )}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
        <Button variant="ghost" size="lg" fullWidth className="mt-2" onClick={() => setPickerMode(null)}>
          Cancel
        </Button>
      </BottomSheet>
    </>
  )
}
