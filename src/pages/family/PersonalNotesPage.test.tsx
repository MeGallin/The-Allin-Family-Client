import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { createAppStore } from '../../app/store'
import { userReceived } from '../../features/auth/auth-slice'
import { deferred, jsonResponse, testUser } from '../../test/fixtures'
import PersonalNotesPage from './PersonalNotesPage'

function openNotes() {
  const store = createAppStore()
  store.dispatch(userReceived(testUser))
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/notes']}>
        <PersonalNotesPage onSessionExpired={vi.fn()} />
      </MemoryRouter>
    </Provider>,
  )
}

it.each(['success', 'error'] as const)(
  'shows one loader while retrying a failed initial Notes request and recovers on %s',
  async (outcome) => {
    const retry = deferred<Response>()
    const fetchNotes = vi
      .fn(async () => jsonResponse({ error: 'Notes unavailable' }, 503))
      .mockImplementationOnce(async () => jsonResponse({ error: 'First lookup failed' }, 503))
      .mockImplementationOnce(() => retry.promise)
    vi.stubGlobal('fetch', fetchNotes)
    const { container } = openNotes()

    await screen.findByText('First lookup failed')
    const refresh = screen.getByRole<HTMLButtonElement>('button', { name: 'Refresh notes' })
    expect(refresh.disabled).toBe(false)
    fireEvent.click(refresh)

    await screen.findByText('Opening your private notebook…')
    expect(container.querySelectorAll('.spinner')).toHaveLength(1)
    expect(refresh.disabled).toBe(true)
    fireEvent.click(refresh)
    expect(fetchNotes).toHaveBeenCalledTimes(2)

    await act(async () => {
      retry.resolve(
        outcome === 'success'
          ? jsonResponse({ ownerId: testUser.id, notes: [], activity: [] })
          : jsonResponse({ error: 'Retry lookup failed' }, 503),
      )
    })
    await screen.findByText(
      outcome === 'success' ? 'A little space for yourself' : 'Retry lookup failed',
    )
    expect(container.querySelector('.spinner')).toBeNull()
    expect(refresh.disabled).toBe(false)
  },
)

it('shows an offline state without fetching until the connection returns', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  const fetchNotes = vi.fn(async () =>
    jsonResponse({ ownerId: testUser.id, notes: [], activity: [] }),
  )
  vi.stubGlobal('fetch', fetchNotes)
  const { container } = openNotes()

  expect(screen.getByText('You’re offline. Reconnect to load your notes.')).toBeTruthy()
  expect(container.querySelector('.spinner')).toBeNull()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Refresh notes' }).disabled).toBe(
    true,
  )
  expect(fetchNotes).not.toHaveBeenCalled()

  online.mockReturnValue(true)
  act(() => window.dispatchEvent(new Event('online')))
  await screen.findByText('A little space for yourself')
  expect(screen.queryByText(/You’re offline/)).toBeNull()
  expect(fetchNotes).toHaveBeenCalledTimes(1)
})

it('retains the current owner’s cached notes when the connection goes offline', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
  const note = {
    id: '1',
    title: 'Cached synthetic note',
    header: '',
    body: 'Synthetic note body',
    footer: '',
    noteDate: '2026-12-14',
    createdAt: '2026-12-14T10:00:00Z',
    updatedAt: '2026-12-14T10:00:00Z',
    version: 1,
  }
  const fetchNotes = vi.fn(async () =>
    jsonResponse({ ownerId: testUser.id, notes: [note], activity: [] }),
  )
  vi.stubGlobal('fetch', fetchNotes)
  const { container } = openNotes()
  await screen.findByRole('heading', { name: note.title })
  online.mockReturnValue(false)
  act(() => window.dispatchEvent(new Event('offline')))
  expect(
    screen.getByText('You’re offline. Showing notes already loaded on this device.'),
  ).toBeTruthy()
  expect(screen.getByRole('heading', { name: note.title })).toBeTruthy()
  expect(container.querySelector('.spinner')).toBeNull()
  expect(fetchNotes).toHaveBeenCalledTimes(1)
})
