import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { ReactNode } from 'react'
import { createAppStore } from '../app/store'
import { clearPrivateState } from '../app/session-actions'
import { userReceived } from '../features/auth/auth-slice'
import { DraftProtectionProvider } from '../features/drafts/DraftProtection'
import { calendarApi } from '../services/calendar-query'
import { pollsApi } from '../services/polls-query'
import { memoriesApi } from '../services/memories-query'
import { testUser, jsonResponse } from '../test/fixtures'
import NoteComposer from './notes/NoteComposer'
import EventComposer from './family/calendar/EventComposer'
import PollComposer from './family/polls/PollComposer'
import MemoryComposer from './family/memories/MemoryComposer'

let store: ReturnType<typeof createAppStore> | undefined
afterEach(() => {
  if (store) clearPrivateState(store.dispatch)
  store = undefined
})
async function mount(content: ReactNode) {
  store = createAppStore()
  store.dispatch(userReceived(testUser))
  await act(async () => {
    await store!.dispatch(
      calendarApi.util.upsertQueryData('getCalendar', undefined, { events: [], activity: [] }),
    )
    await store!.dispatch(pollsApi.util.upsertQueryData('getPolls', undefined, { polls: [] }))
    await store!.dispatch(
      memoriesApi.util.upsertQueryData('getMemories', undefined, { memories: [], activity: [] }),
    )
  })
  const router = createMemoryRouter([
    { path: '*', element: <DraftProtectionProvider>{content}</DraftProtectionProvider> },
  ])
  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  )
}
function input(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } })
}

it.each([0, 503])(
  'locks a Note after an actual %s response failure and repeats its exact body/key',
  async (status) => {
    const writes: string[] = []
    vi.mocked(fetch).mockImplementation(async (_url, init) => {
      if (init?.body) {
        writes.push(String(init.body))
        if (writes.length === 1) {
          if (!status) throw new TypeError('Synthetic lost response')
          return jsonResponse({ error: 'Synthetic uncertain response' }, status)
        }
      }
      return jsonResponse({ ownerId: testUser.id, notes: [], activity: [] })
    })
    const close = vi.fn()
    await mount(<NoteComposer onClose={close} />)
    input('Title', 'Synthetic note')
    input('Body', 'Synthetic body')
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    await screen.findByRole('button', { name: 'Retry this save' })
    expect((screen.getByLabelText('Title') as HTMLInputElement).matches(':disabled')).toBe(true)
    expect(writes).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Retry this save' }))
    await waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(writes).toHaveLength(2)
    expect(writes[1]).toBe(writes[0])
  },
)

it('keeps a known rejected Note editable and sends corrected intent with a new key', async () => {
  const writes: Record<string, string>[] = []
  vi.mocked(fetch).mockImplementation(async (_url, init) => {
    if (init?.body) {
      writes.push(JSON.parse(String(init.body)))
      return jsonResponse({ error: 'Synthetic rejected title' }, 422)
    }
    return jsonResponse({ ownerId: testUser.id, notes: [], activity: [] })
  })
  await mount(<NoteComposer onClose={vi.fn()} />)
  input('Title', 'Rejected')
  input('Body', 'Synthetic body')
  fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
  await screen.findByText('Synthetic rejected title')
  expect((screen.getByLabelText('Title') as HTMLInputElement).matches(':disabled')).toBe(false)
  input('Title', 'Corrected')
  fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
  await waitFor(() => expect(writes).toHaveLength(2))
  expect(writes[1].title).toBe('Corrected')
  expect(writes[1].requestKey).not.toBe(writes[0].requestKey)
})

it('retries a Calendar create without re-reading disabled native controls or changing timezone/body/key', async () => {
  const writes: string[] = []
  vi.mocked(fetch).mockImplementation(async (_url, init) => {
    if (init?.body) {
      writes.push(String(init.body))
      if (writes.length === 1)
        return jsonResponse({ error: 'Synthetic lost calendar response' }, 503)
    }
    return jsonResponse({ events: [], activity: [] })
  })
  const close = vi.fn()
  await mount(<EventComposer onClose={close} initialDay="2026-12-15" />)
  input('What’s the plan?', 'Synthetic calendar plan')
  fireEvent.click(screen.getByRole('button', { name: 'Add event' }))
  await screen.findByRole('button', { name: 'Retry this save' })
  expect((screen.getByLabelText('Date') as HTMLInputElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Retry this save' }))
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(writes).toHaveLength(2)
  expect(writes[1]).toBe(writes[0])
})

it('resolves the same Poll create even after its original deadline passes', async () => {
  const writes: string[] = []
  vi.mocked(fetch).mockImplementation(async (_url, init) => {
    if (init?.body) {
      writes.push(String(init.body))
      if (writes.length === 1) return jsonResponse({ error: 'Synthetic lost poll response' }, 503)
    }
    return jsonResponse({ polls: [], activity: [] })
  })
  const close = vi.fn()
  await mount(<PollComposer onClose={close} />)
  input('Question', 'Synthetic question')
  input('Choice 1', 'First')
  input('Choice 2', 'Second')
  fireEvent.click(screen.getByRole('button', { name: 'Share poll' }))
  await screen.findByRole('button', { name: 'Retry this save' })
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse(JSON.parse(writes[0]).closesAt) + 1000)
  expect((screen.getByLabelText('Question') as HTMLInputElement).disabled).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Retry this save' }))
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(writes).toHaveLength(2)
  expect(writes[1]).toBe(writes[0])
})

it('retains the selected Memory File and multipart fields for an uncertain create retry', async () => {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:synthetic-memory')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const writes: FormData[] = []
  vi.mocked(fetch).mockImplementation(async (_url, init) => {
    if (init?.body instanceof FormData) {
      writes.push(init.body)
      if (writes.length === 1) return jsonResponse({ error: 'Synthetic lost upload response' }, 503)
    }
    return jsonResponse({ memories: [], activity: [] })
  })
  const close = vi.fn()
  await mount(<MemoryComposer onClose={close} />)
  input('Give it a title', 'Synthetic photo memory')
  const file = new File(['synthetic image'], 'synthetic.png', { type: 'image/png' })
  fireEvent.change(screen.getByLabelText(/Choose a photo/), { target: { files: [file] } })
  fireEvent.click(screen.getByRole('button', { name: 'Share memory' }))
  await screen.findByRole('button', { name: 'Retry this save' })
  expect((screen.getByLabelText(/Choose a photo/) as HTMLInputElement).matches(':disabled')).toBe(
    true,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Retry this save' }))
  await waitFor(() => expect(close).toHaveBeenCalledOnce())
  expect(writes).toHaveLength(2)
  expect(Array.from(writes[1].entries())).toEqual(Array.from(writes[0].entries()))
  expect(writes[1].get('photo')).toBe(file)
})
