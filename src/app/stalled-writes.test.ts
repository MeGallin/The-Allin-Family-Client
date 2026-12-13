import { afterEach, expect, it, vi } from 'vitest'
import { createAppStore } from './store'
import { clearPrivateState } from './session-actions'
import { userReceived } from '../features/auth/auth-slice'
import { executeNoteWrite } from '../features/notes/notes-actions'
import { executeCalendarWrite } from '../features/calendar/calendar-actions'
import { executePollWrite } from '../features/polls/polls-actions'
import { executeMemoryWrite } from '../features/memories/memories-actions'
import { getNotes } from '../services/notes-api'
import { getCalendar } from '../services/calendar-api'
import { getPolls } from '../services/polls-api'
import { getMemories } from '../services/memories-api'
import { jsonResponse, testUser } from '../test/fixtures'

const flows = [
  {
    name: 'Notes',
    write: (failed: Parameters<typeof executeNoteWrite>[1]) =>
      executeNoteWrite({ action: 'edit', body: { id: 'synthetic', version: 1 } }, failed),
    read: getNotes,
    busy: 'notesUi',
  },
  {
    name: 'Calendar',
    write: (failed: Parameters<typeof executeCalendarWrite>[2]) =>
      executeCalendarWrite('edit', { id: 'synthetic', version: 1 }, failed),
    read: getCalendar,
    busy: 'calendarUi',
  },
  {
    name: 'Polls',
    write: (failed: Parameters<typeof executePollWrite>[1]) =>
      executePollWrite({ action: 'edit', body: { id: 'synthetic', version: 1 } }, failed),
    read: getPolls,
    busy: 'pollsUi',
  },
  {
    name: 'Memories',
    write: (failed: Parameters<typeof executeMemoryWrite>[3]) =>
      executeMemoryWrite('edit', { id: 'synthetic', version: 1 }, undefined, failed),
    read: getMemories,
    busy: 'memoriesUi',
  },
] as const
let store: ReturnType<typeof createAppStore> | undefined
afterEach(() => {
  if (store) clearPrivateState(store.dispatch)
  store = undefined
})
function setup() {
  vi.useFakeTimers()
  store = createAppStore()
  store.dispatch(userReceived(testUser))
  return store
}
function stall(signal?: AbortSignal | null): Promise<Response> {
  return new Promise((_, reject) =>
    signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), {
      once: true,
    }),
  )
}
it.each(flows)(
  '$name aborts a stalled edit, releases busy and never automatically replays it',
  async ({ write, busy }) => {
    const s = setup(),
      failed = vi.fn()
    vi.mocked(fetch).mockImplementation((_, init) => stall(init?.signal))
    const pending = s.dispatch(write(failed))
    expect(s.getState()[busy].busy).toBe(true)
    await vi.advanceTimersByTimeAsync(14_999)
    expect(s.getState()[busy].busy).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(await pending).toBe(false)
    expect(s.getState()[busy].busy).toBe(false)
    expect(failed).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'request_timeout', status: 0 }),
    )
    expect(vi.mocked(fetch).mock.calls[0][1]?.signal?.aborted).toBe(true)
    expect(fetch).toHaveBeenCalledOnce()
  },
)
it.each(flows)(
  '$name releases busy when a conflict refresh stalls, without another write',
  async ({ write, busy }) => {
    const s = setup(),
      failed = vi.fn()
    vi.mocked(fetch).mockImplementation(async (_, init) =>
      init?.method === 'POST'
        ? jsonResponse({ error: 'Synthetic conflict' }, 409)
        : stall(init?.signal),
    )
    const pending = s.dispatch(write(failed))
    await vi.advanceTimersByTimeAsync(15_000)
    expect(await pending).toBe(false)
    expect(s.getState()[busy].busy).toBe(false)
    expect(failed).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }))
    expect(vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(
      1,
    )
    expect(vi.mocked(fetch).mock.calls[1][1]?.signal?.aborted).toBe(true)
  },
)
it.each(flows)(
  '$name bounds reads with read wording and preserves caller cancellation',
  async ({ read }) => {
    vi.useFakeTimers()
    vi.mocked(fetch).mockImplementation((_, init) => stall(init?.signal))
    const pending = read()
    const check = expect(pending).rejects.toMatchObject({
      code: 'request_timeout',
      message: expect.not.stringContaining('saved'),
    })
    await vi.advanceTimersByTimeAsync(15_000)
    await check
    const controller = new AbortController()
    const cancelled = read(controller.signal)
    const cancelCheck = expect(cancelled).rejects.toMatchObject({ name: 'AbortError' })
    controller.abort()
    await cancelCheck
    expect(vi.getTimerCount()).toBe(0)
  },
)
it.each(flows)(
  '$name cancels a pending edit on session reset without feedback leaking',
  async ({ write, busy }) => {
    const s = setup(),
      failed = vi.fn()
    vi.mocked(fetch).mockImplementation((_, init) => stall(init?.signal))
    const pending = s.dispatch(write(failed))
    clearPrivateState(s.dispatch)
    expect(await pending).toBe(false)
    expect(s.getState()[busy].busy).toBe(false)
    expect(s.getState()[busy].feedback).toBe('')
    expect(failed).not.toHaveBeenCalled()
    expect(vi.mocked(fetch).mock.calls[0][1]?.signal?.aborted).toBe(true)
  },
)
