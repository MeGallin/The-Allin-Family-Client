import { expect, it, vi } from 'vitest'
import { changePassword, getSession, signIn, signOut } from './auth-api'
import { jsonResponse } from '../test/fixtures'

function stalledFetch(_path: string, options?: RequestInit): Promise<Response> {
  return new Promise((_, reject) => {
    options?.signal?.addEventListener('abort', () =>
      reject(new DOMException('Aborted', 'AbortError')),
    )
  })
}

it.each([
  ['session check', () => getSession(), 'Checking your session is taking longer'],
  ['sign-in', () => signIn('synthetic', 'synthetic'), 'couldn’t confirm sign-in'],
  ['sign-out', () => signOut(), 'couldn’t confirm sign-out'],
  [
    'password change',
    () => changePassword('synthetic-old', 'synthetic-new'),
    'password may have changed',
  ],
] as const)('bounds a stalled %s without replaying it', async (_name, operation, message) => {
  vi.useFakeTimers()
  const fetchAuth = vi.fn(stalledFetch)
  vi.stubGlobal('fetch', fetchAuth)
  const outcome = operation().then(
    () => null,
    (error: unknown) => error,
  )
  await vi.advanceTimersByTimeAsync(15_000)
  expect(fetchAuth.mock.calls[0][1]?.signal?.aborted).toBe(true)
  await expect(outcome).resolves.toMatchObject({
    code: 'request_timeout',
    message: expect.stringContaining(message),
  })
  expect(fetchAuth).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('bounds the CSRF recheck and only retries sign-out after a confirmed CSRF rejection', async () => {
  vi.useFakeTimers()
  const expiredCsrf = () => jsonResponse({ code: 'csrf_failed', error: 'Token expired' }, 403)
  const fetchAuth = vi.fn(stalledFetch).mockResolvedValueOnce(expiredCsrf())
  vi.stubGlobal('fetch', fetchAuth)
  const stopped = signOut()
  const pending = expect(stopped).rejects.toMatchObject({ code: 'request_timeout' })
  await vi.advanceTimersByTimeAsync(15_000)
  await pending
  expect(fetchAuth.mock.calls.map(([path]) => path)).toEqual([
    '/api/auth/logout',
    '/api/auth/session',
  ])

  fetchAuth
    .mockClear()
    .mockResolvedValueOnce(expiredCsrf())
    .mockResolvedValueOnce(jsonResponse({ user: null, csrfToken: 'synthetic-csrf' }))
  const retried = signOut()
  const rejected = expect(retried).rejects.toMatchObject({ code: 'request_timeout' })
  await vi.advanceTimersByTimeAsync(15_000)
  await rejected
  expect(fetchAuth.mock.calls.map(([path]) => path)).toEqual([
    '/api/auth/logout',
    '/api/auth/session',
    '/api/auth/logout',
  ])
  expect(vi.getTimerCount()).toBe(0)
})

it('does not repeat sign-out after either a dropped response or an unconfirmed CSRF rejection', async () => {
  const fetchAuth = vi
    .fn()
    .mockRejectedValueOnce(new Error('Connection interrupted'))
    .mockResolvedValueOnce(jsonResponse({ code: 'csrf_failed', error: 'Service failed' }, 500))
  vi.stubGlobal('fetch', fetchAuth)
  await expect(signOut()).rejects.toMatchObject({
    code: 'network_error',
    message: expect.stringContaining('couldn’t confirm sign-out'),
  })
  await expect(signOut()).rejects.toMatchObject({ status: 500, code: 'csrf_failed' })
  expect(fetchAuth.mock.calls.map(([path]) => path)).toEqual([
    '/api/auth/logout',
    '/api/auth/logout',
  ])
})
