/** Screen Wake Lock — keeps the phone awake during Drive mode. */

let wakeLock: WakeLockSentinel | null = null

export async function requestWakeLock(): Promise<boolean> {
  if (!('wakeLock' in navigator)) return false
  try {
    wakeLock = await navigator.wakeLock.request('screen')
    wakeLock.addEventListener('release', () => {
      wakeLock = null
    })
    return true
  } catch {
    return false
  }
}

export async function releaseWakeLock(): Promise<void> {
  try {
    await wakeLock?.release()
  } catch {
    // ignore
  }
  wakeLock = null
}

/** Re-acquire after visibility change (browsers release on background). */
export function bindWakeLockVisibility(): () => void {
  const onVis = () => {
    if (document.visibilityState === 'visible' && wakeLock === null) {
      void requestWakeLock()
    }
  }
  document.addEventListener('visibilitychange', onVis)
  return () => document.removeEventListener('visibilitychange', onVis)
}
