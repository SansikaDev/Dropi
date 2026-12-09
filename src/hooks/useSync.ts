import { useCallback, useEffect, useState } from 'react'
import { syncAll, type SyncResult } from '../lib/sync'
import { useOnlineStatus } from './useOnlineStatus'

export function useSync(userId: string | undefined) {
  const online = useOnlineStatus()
  const [last, setLast] = useState<SyncResult | null>(null)
  const [syncing, setSyncing] = useState(false)

  const run = useCallback(async () => {
    if (!userId) return null
    setSyncing(true)
    try {
      const result = await syncAll(userId)
      setLast(result)
      return result
    } finally {
      setSyncing(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId || !online) return
    void run()
  }, [userId, online, run])

  useEffect(() => {
    if (!userId) return
    const onVis = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void run()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [userId, run])

  return { last, syncing, run, online }
}
