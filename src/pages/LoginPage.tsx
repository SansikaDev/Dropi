import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { useAuthContext } from '../context/AuthContext'

export function LoginPage() {
  const { signIn, user, loading, configured } = useAuthContext()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = params.get('redirect') || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && user) return <Navigate to={redirect} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await signIn(email.trim(), password)
      navigate(redirect)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell showBrand>
      <div className="flex-1 flex flex-col justify-center px-5 py-8 max-w-md mx-auto w-full gap-6">
        <div>
          <p className="text-4xl font-bold tracking-tight text-amber-bright">Dropi</p>
          <p className="mt-2 text-lg text-ink-muted">Find every box, even in the dark.</p>
          <h2 className="mt-6 text-2xl font-semibold text-ink">Sign in</h2>
        </div>

        {!configured ? (
          <div className="rounded-2xl border border-amber-dim/50 bg-night-800 p-4 text-amber-glow text-sm">
            Supabase is not configured. Copy <code className="text-ink">.env.example</code> to{' '}
            <code className="text-ink">.env</code>, add your project URL and anon key, then restart
            the dev server.
          </div>
        ) : null}

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? <p className="text-red-alert-bright text-sm">{error}</p> : null}
          <Button type="submit" size="xl" fullWidth disabled={busy || !configured}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <p className="text-center text-ink-muted">
          No account?{' '}
          <Link className="text-amber-bright underline" to={`/signup${redirect !== '/' ? `?redirect=${encodeURIComponent(redirect)}` : ''}`}>
            Sign up
          </Link>
        </p>
      </div>
    </AppShell>
  )
}
