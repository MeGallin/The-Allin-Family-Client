import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { getSession, signOut } from './services/auth-api'
import type { FamilySession } from './types/auth'
import { messageFor } from './lib/errors'
import { LoginForm } from './components/auth/LoginForm'
import { LoadingState } from './components/ui/LoadingState'
import { RecoveryCard } from './components/ui/RecoveryCard'
import { BusyButtonContent } from './components/ui/BusyButtonContent'
import { FamilyBrand } from './components/brand/FamilyBrand'
import { FamilyFooter } from './components/brand/FamilyFooter'
import './App.css'
import { useAppDispatch, useAppSelector } from './app/store-hooks'
import { userReceived } from './features/auth/auth-slice'
import { clearPrivateState } from './app/session-actions'
import { useAppearanceTheme } from './features/appearance/useAppearance'

const FamilyApp = lazy(() => import('./app/FamilyApp'))
const PasswordForm = lazy(() =>
  import('./components/auth/PasswordForm').then((module) => ({ default: module.PasswordForm })),
)

export default function App() {
  useAppearanceTheme()
  const dispatch = useAppDispatch()
  const user = useAppSelector((state) => state.auth.user)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    getSession(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) dispatch(userReceived(value.user))
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(messageFor(failure))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reload, dispatch])

  const acceptSession = useCallback(
    (value: FamilySession) => {
      dispatch(userReceived(value.user))
      setChangingPassword(false)
      setSessionExpired(false)
      setError('')
    },
    [dispatch],
  )

  const handleSessionExpired = useCallback(() => {
    clearPrivateState(dispatch)
    setSessionExpired(true)
    setReload((value) => value + 1)
  }, [dispatch])

  async function logout() {
    setLoggingOut(true)
    setError('')
    try {
      await signOut()
      clearPrivateState(dispatch)
      setChangingPassword(false)
      setSessionExpired(false)
      setReload((value) => value + 1)
    } catch (failure) {
      setError(messageFor(failure))
    } finally {
      setLoggingOut(false)
    }
  }

  useEffect(() => {
    if (!user || user.mustChangePassword || changingPassword) {
      document.title =
        changingPassword || user?.mustChangePassword
          ? 'Password settings · The Allin Family'
          : 'The Allin Family'
    }
  }, [user, changingPassword])

  if (!loading && user && !user.mustChangePassword && !changingPassword) {
    return (
      <Suspense
        fallback={
          <main className="app-shell">
            <LoadingState />
          </main>
        }
      >
        <FamilyApp
          onSessionExpired={handleSessionExpired}
          onChangePassword={() => setChangingPassword(true)}
          onLogout={logout}
          loggingOut={loggingOut}
          error={error}
        />
      </Suspense>
    )
  }

  return (
    <main className={loading ? 'app-shell' : 'app-shell app-shell--auth'}>
      {loading && (
        <>
          <h1 className="app-title" aria-label="The Allin Family">
            <FamilyBrand size="large" />
          </h1>
          <p className="intro">A place for all of us.</p>
        </>
      )}

      {loading ? (
        <LoadingState label="Checking your session…" />
      ) : error && !user ? (
        <RecoveryCard title="We couldn’t check your session">
          <p className="error" role="alert">
            {error}
          </p>
          <button type="button" onClick={() => setReload((value) => value + 1)}>
            Try again
          </button>
        </RecoveryCard>
      ) : !user ? (
        <>
          {sessionExpired && (
            <p className="feedback app-session-notice" role="status">
              Your session ended. Sign in to continue.
            </p>
          )}
          <LoginForm onSession={acceptSession} />
        </>
      ) : (
        <>
          <div className="account-bar">
            <p>
              Signed in as <strong>{user.familyName}</strong>
            </p>
            <button
              type="button"
              className="secondary"
              onClick={logout}
              disabled={loggingOut}
              aria-busy={loggingOut}
            >
              <BusyButtonContent busy={loggingOut} busyLabel="Signing out…">
                Sign out
              </BusyButtonContent>
            </button>
          </div>
          {error && (
            <p className="error app-inline-error" role="alert">
              {error}
            </p>
          )}
          <Suspense fallback={<LoadingState label="Opening password settings…" />}>
            <PasswordForm
              required={user.mustChangePassword}
              onSession={acceptSession}
              onCancel={() => setChangingPassword(false)}
            />
          </Suspense>
        </>
      )}
      <FamilyFooter showBrand={Boolean(user)} />
    </main>
  )
}
