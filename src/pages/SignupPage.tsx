import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { useAuthContext } from '../context/AuthContext'

export function SignupPage() {
  const { signUp, user, loading, configured } = useAuthContext()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = params.get('redirect') || '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && user) return <Navigate to={redirect} replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)
    setBusy(true)
    try {
      const data = await signUp(email.trim(), password)
      if (data.session) {
        navigate(redirect)
      } else {
        setMessage('Check your email to confirm your account, then sign in.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign up failed')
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
          <h2 className="mt-6 text-2xl font-semibold text-ink">Create account</h2>
        </div>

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
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? <p className="text-red-alert-bright text-sm">{error}</p> : null}
          {message ? <p className="text-success text-sm">{message}</p> : null}
          <Button type="submit" size="xl" fullWidth disabled={busy || !configured}>
            {busy ? 'Creating…' : 'Sign up'}
          </Button>
        </form>

        <p className="text-center text-ink-muted">
          Already have an account?{' '}
          <Link className="text-amber-bright underline" to="/login">
            Sign in
          </Link>
        </p>
      </div>
    </AppShell>
  )
}
