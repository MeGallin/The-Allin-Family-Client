import { useState, type FormEvent } from 'react'
import { ApiError } from '../../services/api-client'
import { getSession, signIn } from '../../services/auth-api'
import type { FamilySession } from '../../types/auth'
import { messageFor } from '../../lib/errors'
import { AuthCard } from './AuthCard'
import { PasswordInput } from '../ui/PasswordInput'
import { BusyButtonContent } from '../ui/BusyButtonContent'
import './LoginForm.css'

type LoginFormProps = {
  onSession: (session: FamilySession) => void
}

export function LoginForm({ onSession }: LoginFormProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState<'sign-in' | 'session' | null>(null)
  const busy = pending !== null
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending('sign-in')
    setError('')
    try {
      const session = await signIn(username, password)
      setPassword('')
      onSession(session)
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 403 && failure.code === 'csrf_failed') {
        setPending('session')
        try {
          await getSession()
        } catch (sessionFailure) {
          setError(messageFor(sessionFailure))
          return
        }
      }
      setError(messageFor(failure))
    } finally {
      setPending(null)
    }
  }

  return (
    <AuthCard
      titleId="sign-in-title"
      title="Welcome home"
      description="Sign in to your family space."
    >
      <form className="login-form" onSubmit={submit}>
        <div className="login-field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={64}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </div>
        <div className="login-field">
          <label htmlFor="password">Password</label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {error && (
          <p className="error form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} aria-busy={busy}>
          <BusyButtonContent
            busy={busy}
            busyLabel={pending === 'session' ? 'Checking your session…' : 'Signing in…'}
          >
            Sign in
          </BusyButtonContent>
        </button>
      </form>
      <p className="login-note">Need an account? Ask your family administrator.</p>
    </AuthCard>
  )
}
