import type { FamilySession } from '../types/auth'
import { ApiError, request, setCsrfToken } from './api-client'
import { withRequestTimeout } from './request-timeout'

const authTimeoutMs = 15_000

function rememberSession(session: FamilySession): FamilySession {
  setCsrfToken(session.csrfToken)
  return session
}

export async function getSession(signal?: AbortSignal): Promise<FamilySession> {
  return rememberSession(
    await withRequestTimeout(
      (bounded) => request<FamilySession>('/auth/session', undefined, bounded),
      signal,
      authTimeoutMs,
      'Checking your session is taking longer than expected. Please try again.',
    ),
  )
}

async function authWrite<T>(path: string, body: object, uncertain: string): Promise<T> {
  try {
    return await withRequestTimeout(
      (signal) => request<T>(path, body, signal),
      undefined,
      authTimeoutMs,
      uncertain,
    )
  } catch (error) {
    if (error instanceof ApiError && error.code === 'network_error')
      throw new ApiError(uncertain, error.status, error.code)
    throw error
  }
}

export async function signIn(username: string, password: string): Promise<FamilySession> {
  return rememberSession(
    await authWrite<FamilySession>(
      '/auth/login',
      { username, password, page: window.location.pathname },
      'We couldn’t confirm sign-in. Reload to check your session before trying again.',
    ),
  )
}

export async function signOut(): Promise<void> {
  const logout = () =>
    authWrite(
      '/auth/logout',
      { page: window.location.pathname },
      'We couldn’t confirm sign-out. Reload to check your session before trying again.',
    )
  try {
    await logout()
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 403 || error.code !== 'csrf_failed')
      throw error
    // CSRF rejection confirms the first write did not run.
    await getSession()
    await logout()
  }
  setCsrfToken('')
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<FamilySession> {
  return rememberSession(
    await authWrite<FamilySession>(
      '/auth/password',
      { currentPassword, newPassword },
      'Your password may have changed. Reload to check your session. If asked to sign in, try the new password.',
    ),
  )
}
