import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { useAuthContext } from '../context/AuthContext'
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../lib/db'
import { syncAll } from '../lib/sync'
import type { AppSettings } from '../types'

export function SettingsPage() {
  const { user, profile } = useAuthContext()
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [saved, setSaved] = useState(false)
  const [syncMsg, setSyncMsg] = useState<string | null>(null)

  useEffect(() => {
    void getSettings().then(setSettings)
  }, [])

  const update = async (partial: Partial<AppSettings>) => {
    const next = await saveSettings(partial)
    setSettings(next)
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  return (
    <AppShell
      title="Settings"
      showNav
      left={
        <Link to="/" className="p-2 text-ink-muted hover:text-ink" aria-label="Back">
          <ArrowLeft size={24} />
        </Link>
      }
    >
      <div className="px-4 py-5 max-w-md mx-auto w-full flex flex-col gap-6 safe-pb">
        <section className="rounded-2xl bg-night-800 border border-night-600 p-4">
          <h2 className="text-sm uppercase tracking-wide text-ink-muted mb-2">Account</h2>
          <p className="text-ink">{profile?.email ?? user?.email}</p>
          <p className="text-amber-dim text-sm mt-1 uppercase tracking-wider">
            Plan: {profile?.plan ?? 'trial'}
          </p>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-sm uppercase tracking-wide text-ink-muted">Drive mode</h2>
          <Input
            label="Proximity radius (metres)"
            type="number"
            min={5}
            max={200}
            value={settings.proximity_radius_m}
            onChange={(e) =>
              void update({ proximity_radius_m: Math.max(5, Number(e.target.value) || 25) })
            }
          />

          <label className="flex items-center justify-between min-h-14 rounded-2xl bg-night-800 border border-night-600 px-4">
            <span className="text-ink">Alert sound</span>
            <input
              type="checkbox"
              className="h-6 w-6 accent-amber-dim"
              checked={settings.sound_enabled}
              onChange={(e) => void update({ sound_enabled: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between min-h-14 rounded-2xl bg-night-800 border border-night-600 px-4">
            <span className="text-ink">Dark map tiles</span>
            <input
              type="checkbox"
              className="h-6 w-6 accent-amber-dim"
              checked={settings.dark_map}
              onChange={(e) => void update({ dark_map: e.target.checked })}
            />
          </label>

          {saved ? <p className="text-success text-sm">Saved</p> : null}
        </section>

        <Button
          variant="secondary"
          size="lg"
          fullWidth
          onClick={async () => {
            if (!user) return
            setSyncMsg('Syncing…')
            const result = await syncAll(user.id)
            setSyncMsg(result.message ?? (result.errors ? 'Sync failed' : 'Up to date'))
          }}
        >
          Sync now
        </Button>
        {syncMsg ? (
          <p
            className={`text-sm text-center ${
              syncMsg.includes('missing') || syncMsg.includes('failed') || syncMsg.includes('error')
                ? 'text-alert'
                : 'text-ink-muted'
            }`}
          >
            {syncMsg}
          </p>
        ) : null}

        <p className="text-xs text-ink-faint text-center">
          Dropi · offline-first · maps © OpenStreetMap
        </p>
      </div>
    </AppShell>
  )
}
