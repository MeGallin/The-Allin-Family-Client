import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { WriteFailureHandler } from '../app/execute-write'
import { useCreateRecovery } from './useCreateRecovery'

it.each([0, 408, 500, 503])(
  'retains an uncertain %s create and only retries the submitted intent',
  async (status) => {
    const original = { title: 'Synthetic original', key: 'original-key' }
    const send = vi.fn(async (_attempt: typeof original, failed: WriteFailureHandler) => {
      failed({ status, message: 'Unconfirmed', code: '' })
      return false
    })
    const { result } = renderHook(() => useCreateRecovery(send))
    await act(async () => {
      await result.current.run(original)
    })
    expect(result.current.uncertain).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
    // A later definitive rejection does not establish whether the first attempt committed.
    send.mockImplementationOnce(async (_attempt, failed) => {
      failed({ status: 422, message: 'Deadline elapsed', code: '' })
      return false
    })
    await act(async () => {
      await result.current.run({ title: 'Changed', key: 'new-key' })
    })
    expect(send.mock.calls[1][0]).toBe(original)
    expect(result.current.uncertain).toBe(true)
    send.mockResolvedValueOnce(true)
    await act(async () => {
      expect(await result.current.retry()).toBe(true)
    })
    expect(send.mock.calls[2][0]).toBe(original)
    expect(result.current.uncertain).toBe(false)
  },
)

it.each([400, 401, 403, 409, 422])('leaves a first known %s rejection editable', async (status) => {
  const send = vi.fn(async (_attempt: string, failed: WriteFailureHandler) => {
    failed({ status, message: 'Rejected', code: '' })
    return false
  })
  const { result } = renderHook(() => useCreateRecovery(send))
  await act(async () => {
    await result.current.run('first')
  })
  expect(result.current.uncertain).toBe(false)
  send.mockResolvedValueOnce(true)
  await act(async () => {
    await result.current.run('corrected')
  })
  expect(send.mock.calls[1][0]).toBe('corrected')
})

it('blocks a simultaneous submission and does not make a blocked write uncertain', async () => {
  let finish!: (saved: boolean) => void
  const send = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        finish = resolve
      }),
  )
  const { result } = renderHook(() => useCreateRecovery(send))
  await act(async () => {
    const first = result.current.run('first')
    expect(await result.current.run('duplicate')).toBe(false)
    finish(false)
    await first
  })
  expect(send).toHaveBeenCalledTimes(1)
  expect(result.current.uncertain).toBe(false)
  await act(async () => {
    expect(await result.current.retry()).toBe(false)
  })
  expect(send).toHaveBeenCalledTimes(1)
})
