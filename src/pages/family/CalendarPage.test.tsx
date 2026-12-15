import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FamilyEvent } from '../../features/calendar/types'
import type { PendingRemoval } from '../../features/removals/removals-slice'
import CalendarPage from './CalendarPage'
import { CalendarDayTile } from '../../components/family/home/CalendarDayTile'

const state = vi.hoisted(() => ({
  events: [] as FamilyEvent[],
  now: Date.parse('2026-10-25T13:00:00Z'),
  pending: false,
  loading: false,
  refreshing: false,
  readError: '',
  refresh: vi.fn(),
  error: '',
  removals: {} as Record<string, PendingRemoval>,
}))
vi.mock('../../features/calendar/useCalendar', () => ({
  useCalendar: () => ({ ...state, activity: [], feedback: '' }),
}))
vi.mock('../../hooks/useNow', () => ({ useNow: () => state.now }))
vi.mock('../../features/removals/useRemovals', () => ({
  useRemovals: () => ({ removals: state.removals }),
}))
vi.mock('../../components/family/calendar/CalendarActivity', () => ({
  CalendarActivity: () => null,
}))
vi.mock('../../components/family/calendar/EventComposer', () => ({
  default: ({ event }: { event?: FamilyEvent }) => (
    <div role="dialog" aria-label="Explicit edit fixture">
      Editing {event?.id ?? 'new'}
    </div>
  ),
}))
const actor = { id: 101, displayName: 'Synthetic owner' }
function event(id: string, startsAt: string, title = 'Same title', annually = false): FamilyEvent {
  return {
    id,
    startsAt,
    title,
    annually,
    allDay: annually,
    timeZone: 'Europe/London',
    detail: 'Note ' + id,
    version: 1,
    createdBy: actor,
    updatedBy: actor,
    createdAt: '2026-10-01T12:00:00Z',
    updatedAt: '2026-10-01T12:00:00Z',
  }
}
function mount(url = '/calendar') {
  const router = createMemoryRouter(
    [
      { path: '/calendar', element: <CalendarPage /> },
      {
        path: '/',
        element: (
          <CalendarDayTile
            date={new Date(2026, 9, 25)}
            calendarHref="/calendar?compose=event&date=2026-10-25"
            isToday
            plans={state.events.filter((e) => e.startsAt.startsWith('2026-10-25'))}
            plansUnavailable={false}
            forecast={null}
            indicators={[]}
          />
        ),
      },
    ],
    { initialEntries: [url] },
  )
  render(<RouterProvider router={router} />)
  return Object.assign(router, {
    rerenderPage: () =>
      act(() =>
        router.navigate(router.state.location.pathname + router.state.location.search, {
          replace: true,
        }),
      ),
  })
}
beforeEach(() => {
  state.now = Date.parse('2026-10-25T13:00:00Z')
  state.events = [
    event('31', '2026-10-25T12:00:00Z'),
    event('32', '2026-10-25T12:00:00Z'),
    event('30', '2026-10-24T12:00:00Z'),
    event('40', '2026-10-26T12:00:00Z', 'Future'),
  ]
  state.pending = false
  state.loading = false
  state.refreshing = false
  state.readError = ''
  state.refresh.mockReset()
  state.error = ''
  state.removals = {}
})
it('preserves the preferred month day across year boundaries and shorter months', () => {
  state.now = new Date(2026, 11, 15, 12).getTime()
  state.events = [
    event('51', '2026-12-31T12:00:00Z', 'Family lunch'),
    event('52', '2026-12-31T13:00:00Z', 'New Year plans'),
  ]
  mount('/calendar')
  fireEvent.click(screen.getByRole('tab', { name: 'Month' }))
  const month = within(screen.getByRole('tabpanel', { name: 'Month' }))
  const next = month.getByRole('button', { name: 'Next month' })
  const previous = month.getByRole('button', { name: 'Previous month' })
  const selected = (name: string) => expect(month.getByRole('radio', { checked: true, name }))
  selected('Tuesday, 15 December 2026, 0 plans').toBeTruthy()
  fireEvent.click(next)
  selected('Friday, 15 January 2027, 0 plans').toBeTruthy()
  fireEvent.click(previous)
  selected('Tuesday, 15 December 2026, 0 plans').toBeTruthy()

  fireEvent.click(month.getByRole('radio', { name: 'Thursday, 31 December 2026, 2 plans' }))
  expect(month.getByText('Family lunch')).toBeTruthy()
  expect(month.getByText('New Year plans')).toBeTruthy()
  fireEvent.change(screen.getByRole('searchbox', { name: 'Name or event' }), {
    target: { value: 'Family lunch' },
  })
  selected('Thursday, 31 December 2026, 1 plan').toBeTruthy()
  expect(month.getByText('Family lunch')).toBeTruthy()
  expect(month.queryByText('New Year plans')).toBeNull()
  for (const date of [
    'Sunday, 31 January 2027',
    'Sunday, 28 February 2027',
    'Wednesday, 31 March 2027',
  ]) {
    fireEvent.click(next)
    selected(date + ', 0 plans').toBeTruthy()
  }
  for (const date of ['Sunday, 28 February 2027', 'Sunday, 31 January 2027']) {
    fireEvent.click(previous)
    selected(date + ', 0 plans').toBeTruthy()
  }
})
describe('Calendar successful groups and exact read-only event selection', () => {
  it('keeps the same dialog and linked annual occurrence through failure, retry and recovery', async () => {
    const saved = event('9', '2020-10-25T00:00:00Z', 'Annual date', true)
    state.events = []
    state.error = state.readError = 'Synthetic failed read'
    const router = mount('/calendar?q=Future&event=9&occurrence=2025-10-25')
    const originalSearch = router.state.location.search
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('alert').textContent).toContain('unavailable')
    expect(within(dialog).queryByText(/no longer available/)).toBeNull()
    state.refresh.mockImplementation(() => {
      state.loading = true
      state.refreshing = true
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Try again' }))
    expect(state.refresh).toHaveBeenCalledOnce()
    await router.rerenderPage()
    expect(screen.getByRole('dialog')).toBe(dialog)
    expect(within(dialog).getByText('Loading the selected calendar event…')).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Try again' })).toBeNull()
    expect(router.state.location.search).toBe(originalSearch)
    // A second failed read remains retryable without clearing the target.
    state.loading = state.refreshing = false
    await router.rerenderPage()
    expect(within(dialog).getByRole('button', { name: 'Try again' })).toBeTruthy()
    state.events = [saved]
    state.error = state.readError = ''
    await router.rerenderPage()
    expect(screen.getByRole('dialog', { name: 'Annual date' })).toBe(dialog)
    expect(within(dialog).getByText(/Saturday 25 October 2025/)).toBeTruthy()
    expect(router.state.location.search).toBe(originalSearch)
  })
  it('only reports a removed event after a successful empty read', async () => {
    state.events = []
    state.loading = true
    const router = mount('/calendar?event=99&occurrence=2026-10-25')
    expect(within(screen.getByRole('dialog')).queryByText(/no longer available/)).toBeNull()
    state.loading = false
    await router.rerenderPage()
    expect(within(screen.getByRole('dialog')).getByText(/no longer available/)).toBeTruthy()
  })
  it('does not hide readable event details for an unrelated write failure', () => {
    state.error = 'Synthetic failed write'
    mount('/calendar?event=31&occurrence=2026-10-25')
    expect(within(screen.getByRole('dialog')).getByText('Note 31')).toBeTruthy()
  })
  it('explains an off-filter exact selection and clears back to normal results', () => {
    const router = mount('/calendar?q=Future&event=31&occurrence=2026-10-25')
    const dialog = screen.getByRole('dialog', { name: 'Same title' })
    expect(within(dialog).getByText(/outside the current results/)).toBeTruthy()
    expect(document.querySelectorAll('.event-row')).toHaveLength(1)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open calendar' }))
    expect(router.state.location.search).toBe('')
    expect(document.querySelectorAll('.event-row')).toHaveLength(4)
  })
  it('leads with all today matches, keeps duplicate records and suppresses empty subgroup failure', () => {
    mount('/calendar?q=Same+title')
    expect(
      within(screen.getByRole('region', { name: 'Today' })).getAllByRole('listitem'),
    ).toHaveLength(2)
    expect(
      within(screen.getByRole('region', { name: 'Earlier plans' })).getAllByRole('listitem'),
    ).toHaveLength(1)
    expect(screen.queryByRole('region', { name: 'Coming up' })).toBeNull()
    expect(screen.queryByText(/No matching upcoming/)).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Reset view' })).toHaveLength(1)
    expect(document.querySelectorAll('.event-row')).toHaveLength(3)
  })
  it('shows one overall no-results state and a working reset', () => {
    const router = mount('/calendar?q=not-present&sort=name')
    expect(screen.getAllByText('No matching events')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(router.state.location.search).toBe('?sort=name')
    expect(screen.getByRole('region', { name: 'Today' })).toBeTruthy()
  })
  it('opens the exact same-title ID read-only on direct refresh and only edits explicitly', async () => {
    mount('/calendar?event=32&occurrence=2026-10-25')
    const dialog = screen.getByRole('dialog', { name: 'Same title' })
    expect(within(dialog).getByText('Note 32')).toBeTruthy()
    expect(within(dialog).queryByText('Note 31')).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Explicit edit fixture' })).toBeNull()
    expect(document.querySelectorAll('.event-row[aria-current="true"]')).toHaveLength(1)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Edit this event' }))
    expect(await screen.findByRole('dialog', { name: 'Explicit edit fixture' })).toHaveProperty(
      'textContent',
      'Editing 32',
    )
    expect(fetch).not.toHaveBeenCalled()
  })
  it('restores Home range and original day dialog on Back from the selected event', async () => {
    const router = mount('/?days=14')
    fireEvent.click(
      screen.getByRole('button', { name: 'Same title. View all. 2 plans for Sunday 25 October' }),
    )
    expect(router.state.location.search).toBe('?days=14&plans=2026-10-25')
    const home = screen.getByRole('dialog', { name: 'Plans for Sunday 25 October' })
    fireEvent.click(within(home).getAllByRole('link', { name: 'Open Same title in calendar' })[1])
    expect(router.state.location.search).toBe('?event=32&occurrence=2026-10-25')
    expect(screen.getByRole('dialog', { name: 'Same title' })).toBeTruthy()
    await act(() => router.navigate(-1))
    expect(router.state.location.search).toBe('?days=14&plans=2026-10-25')
    expect(screen.getByRole('dialog', { name: 'Plans for Sunday 25 October' })).toBeTruthy()
  })
  it('keeps requested annual occurrence distinct from the next projected row', () => {
    state.events = [event('9', '2020-10-25T00:00:00Z', 'Annual date', true)]
    mount('/calendar?event=9&occurrence=2025-10-25')
    expect(within(screen.getByRole('dialog')).getByText(/Saturday 25 October 2025/)).toBeTruthy()
    expect(document.querySelectorAll('.event-row[aria-current="true"]')).toHaveLength(0)
  })
  it('reveals a selected matched record beyond the initial collection window', () => {
    state.events = Array.from({ length: 30 }, (_, i) =>
      event(String(i + 1), '2026-10-25T12:00:00Z'),
    )
    mount('/calendar?event=30&occurrence=2026-10-25')
    expect(document.querySelector('.event-row[aria-current="true"]')!.textContent).toContain(
      'Note 30',
    )
    expect(within(screen.getByRole('dialog')).getByText('Note 30')).toBeTruthy()
  })
  it.each(['missing', 'invalid'])(
    'explains %s targets with a Calendar fallback and no edit',
    (kind) => {
      const router = mount(
        '/calendar?event=' + (kind === 'missing' ? '999' : 'bad') + '&occurrence=2026-10-25',
      )
      const dialog = screen.getByRole('dialog')
      expect(
        within(dialog).getByText(kind === 'missing' ? /no longer available/ : /not valid/),
      ).toBeTruthy()
      expect(within(dialog).queryByRole('button', { name: 'Edit this event' })).toBeNull()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Open calendar' }))
      expect(router.state.location.search).toBe('')
    },
  )
  it.each(['pending', 'removing'])('preserves %s edit guards on the deep view', (kind) => {
    if (kind === 'pending') state.pending = true
    else
      state.removals['31'] = {
        key: 'calendar:31',
        domain: 'calendar',
        item: { id: '31', title: 'Same title', version: 1 },
        token: 'fixture',
        deadline: state.now + 20000,
        sending: false,
        ownerId: 101,
        generation: 1,
      }
    mount('/calendar?event=31&occurrence=2026-10-25')
    expect(
      (
        within(screen.getByRole('dialog')).getByRole('button', {
          name: 'Edit this event',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true)
    expect(screen.queryByRole('dialog', { name: 'Explicit edit fixture' })).toBeNull()
  })
})
