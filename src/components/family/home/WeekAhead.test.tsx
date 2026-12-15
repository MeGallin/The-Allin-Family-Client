vi.mock('../../../features/widgets/useWidgets', () => ({
  useWidgets: () => ({
    widgets: [],
    ownerId: 1,
    removals: {},
    loading: false,
    error: '',
    refresh: vi.fn(),
  }),
}))
vi.mock('../../../features/family/useHomeOverview', () => ({
  useHomeOverview: (calendar: {
    dayCount: number
    visiblePlans: number
    upcomingPlans: number
    loading: boolean
    error: boolean
  }) => [
    {
      kind: 'plans',
      to: '/calendar',
      label: `Plans · next ${calendar.dayCount} days`,
      count: calendar.loading || calendar.error ? null : calendar.visiblePlans,
      detail:
        calendar.loading || calendar.error
          ? undefined
          : `${calendar.upcomingPlans} upcoming in calendar`,
    },
  ],
}))
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { FamilyEvent } from '../../../features/calendar/types'
import type { FamilyPollRecord } from '../../../features/polls/types'
import type { ShoppingItem } from '../../../features/shopping/types'
import type { WeekContext } from '../../../features/week-context/types'
import type { FoodAlertsFeed } from '../../../features/food-alerts/types'
import { WeekPlanner } from './WeekPlanner'
import { HomePriorities } from './HomePriorities'
import { HomeDestinations } from './HomeDestinations'

const state = vi.hoisted(() => ({
  now: Date.parse('2026-10-22T12:00:00Z'),
  events: [] as FamilyEvent[],
  polls: [] as FamilyPollRecord[],
  items: [] as ShoppingItem[],
  loading: false,
  error: '',
  retry: vi.fn(),
  context: undefined as WeekContext | undefined,
  food: undefined as FoodAlertsFeed | undefined,
}))
vi.mock('../../../features/travel/useTravel', () => ({
  useTravel: () => ({ data: undefined, isLoading: false, isError: false }),
}))
vi.mock('../../../features/food-alerts/useFoodAlerts', () => ({
  useFoodAlerts: () => ({ data: state.food, isLoading: !state.food, isError: false }),
}))
vi.mock('../../../features/weather-warnings/useWeatherWarnings', () => ({
  useWeatherWarnings: () => ({
    data: {
      status: 'ready',
      updatedAt: new Date(state.now).toISOString(),
      location: 'Guildford, Surrey, United Kingdom',
      data: [],
    },
    isLoading: false,
    isError: false,
  }),
}))
// Public context has its own service lifecycle; these tests isolate family navigation.
vi.mock('../../../features/week-context/useWeekContext', () => ({
  useWeekContext: () => ({
    data: state.context,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}))
vi.mock('../../../hooks/useNow', () => ({ useNow: () => state.now }))
vi.mock('../../../features/calendar/useCalendar', () => ({
  useCalendar: () => ({
    events: state.events,
    loading: state.loading,
    error: state.error,
    refresh: state.retry,
  }),
}))
vi.mock('../../../features/polls/usePolls', () => ({
  usePolls: () => ({
    polls: state.polls,
    loading: state.loading,
    error: state.error,
    refresh: state.retry,
  }),
}))
vi.mock('../../../features/shopping/useShopping', () => ({
  useShopping: () => ({
    items: state.items,
    loading: state.loading,
    error: state.error,
    refresh: state.retry,
  }),
}))
vi.mock('../../../features/memories/useMemories', () => ({
  useMemories: () => ({
    memories: [],
    loading: state.loading,
    error: state.error,
    refresh: state.retry,
  }),
}))
const actor = { id: 1, displayName: 'Dad' }
function event(id: string, title: string, startsAt = '2026-10-24T00:00:00Z'): FamilyEvent {
  return {
    id,
    title,
    startsAt,
    allDay: true,
    annually: false,
    timeZone: 'Europe/London',
    detail: '',
    version: 1,
    createdBy: actor,
    updatedBy: actor,
    createdAt: '2026-10-22T10:00:00Z',
    updatedAt: '2026-10-22T10:00:00Z',
  }
}
function poll(id: string, hours: number): FamilyPollRecord {
  return {
    id,
    title: 'Question ' + id,
    detail: '',
    closed: false,
    closesAt: new Date(state.now + hours * 3600000).toISOString(),
    version: 1,
    options: [],
    totalVotes: 0,
    ownOptionId: null,
    voteVersion: 0,
    createdBy: actor,
    updatedBy: actor,
    createdAt: new Date(state.now + Number(id)).toISOString(),
    updatedAt: new Date(state.now).toISOString(),
  }
}
function show(element: React.ReactNode) {
  return render(<MemoryRouter>{element}</MemoryRouter>)
}
function dayButtons(length: number) {
  return within(screen.getByRole('list', { name: `Next ${length} days` })).getAllByRole('button')
}
function expectCalendarSummary(plans: number, upcoming: number) {
  const overview = screen.getByRole('navigation', { name: 'Family at a glance' })
  const link = within(overview).getByRole('link')
  expect(within(link).getByText(String(plans), { exact: true })).toBeTruthy()
  expect(within(link).getByText('Plans · next 7 days')).toBeTruthy()
  expect(within(link).getByText(`${upcoming} upcoming in calendar`)).toBeTruthy()
}
beforeEach(() => {
  state.now = Date.parse('2026-10-22T12:00:00Z')
  state.events = []
  state.polls = []
  state.items = []
  state.loading = false
  state.error = ''
  state.context = undefined
  state.food = undefined
  vi.useFakeTimers()
  vi.setSystemTime(state.now)
})
describe('Week Ahead dashboard', () => {
  it('requires explicit valid Apply or Enter, clears reverted pending and disables after URL acceptance', async () => {
    show(<WeekPlanner />)
    const input = screen.getByLabelText(/day view — number of days/)
    expect((screen.getByRole('button', { name: 'Apply days' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    fireEvent.change(input, { target: { value: '14' } })
    expect(screen.getByRole('list', { name: 'Next 7 days' })).toBeTruthy()
    expect(screen.getByText('Preview range')).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Apply 14 days' }) as HTMLButtonElement).disabled,
    ).toBe(false)
    fireEvent.change(input, { target: { value: '7' } })
    expect(screen.queryByText('Preview range')).toBeNull()
    expect((screen.getByRole('button', { name: 'Apply days' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    for (const value of ['', '3', '361', '4.5']) {
      fireEvent.change(input, { target: { value } })
      expect(
        (screen.getByRole('button', { name: 'Apply days' }) as HTMLButtonElement).disabled,
      ).toBe(true)
      expect(screen.getByText('Enter a whole number from 4 to 360.')).toBeTruthy()
      fireEvent.submit(input.closest('form')!)
      expect(screen.getByRole('list', { name: 'Next 7 days' })).toBeTruthy()
    }
    fireEvent.change(input, { target: { value: '14' } })
    await act(async () => fireEvent.submit(input.closest('form')!))
    expect(screen.getByRole('list', { name: 'Next 14 days' })).toBeTruthy()
    expect(screen.getByText('Calendar window')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Apply days' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })
  it('retains today’s started plan in its tile while the next diary remains future-only', () => {
    state.now = new Date(2026, 9, 25, 13).getTime()
    const today = {
      ...event('31', 'Andie at con', new Date(2026, 9, 25, 12).toISOString()),
      allDay: false,
      detail: 'After lunch',
    }
    state.events = [today, event('30', 'Yesterday', '2026-10-24T00:00:00Z')]
    show(<WeekPlanner />)
    expect(
      screen
        .getByRole('button', { name: 'Sunday 25 October 2026, 1 plan' })
        .getAttribute('aria-current'),
    ).toBe('date')
    const agenda = within(screen.getByRole('region', { name: 'Today' }))
    const startedPlan = agenda.getByRole('link', { name: /Andie at con/ })
    expect(within(startedPlan).getByText('12:00')).toBeTruthy()
    expect(startedPlan.getAttribute('href')).toBe('/calendar?event=31&occurrence=2026-10-25')
    expectCalendarSummary(1, 0)
    expect(screen.getByText('A little breathing room.')).toBeTruthy()
    fireEvent.click(agenda.getByRole('button', { name: 'View 1 plan for Sunday 25 October' }))
    const dialog = screen.getByRole('dialog', { name: 'Plans for Sunday 25 October' })
    expect(within(dialog).getByText('After lunch')).toBeTruthy()
    expect(within(dialog).getByText('12:00')).toBeTruthy()
    expect(within(dialog).queryByText('Yesterday')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('places the food-warning badge in today’s separate agenda only', () => {
    state.food = {
      status: 'ready',
      updatedAt: new Date(state.now).toISOString(),
      data: [
        {
          id: 'FSA-AA-1-2026',
          title: 'Food alert',
          publishedAt: '2026-10-21',
          kind: 'allergy',
          url: 'https://alerts.food.gov.uk/a',
        },
      ],
    }
    show(<WeekPlanner />)
    const today = screen.getByRole('region', { name: 'Today' })
    const badge = within(today).getByRole('button', { name: /Latest food alerts/ })
    expect(badge.closest('a')).toBeNull()
    expect(screen.getAllByRole('button', { name: /Latest food alerts/ })).toHaveLength(1)
    expect(dayButtons(7)).toHaveLength(7)
    fireEvent.click(screen.getByRole('button', { name: 'Friday 23 October 2026' }))
    expect(screen.queryByRole('button', { name: /Latest food alerts/ })).toBeNull()
  })
  it('marks weekends and represents October, November and December in the same date rail', () => {
    render(
      <MemoryRouter initialEntries={['/?days=45']}>
        <WeekPlanner />
      </MemoryRouter>,
    )
    const dates = dayButtons(45)
    expect(dates).toHaveLength(45)
    expect(dates.filter((date) => date.dataset.weekend === 'true')).toHaveLength(13)
    expect(dates[0].dataset.weekend).toBeUndefined()
    expect(dates[2].dataset.weekend).toBe('true')
    expect(dates[3].dataset.weekend).toBe('true')
    expect(dates[4].dataset.weekend).toBeUndefined()
    expect(dates[9].getAttribute('aria-label')).toBe('Saturday 31 October 2026')
    expect(dates[10].getAttribute('aria-label')).toBe('Sunday 1 November 2026')
    expect(dates[10].textContent).toBe('Sun1Nov')
    expect(dates[39].getAttribute('aria-label')).toBe('Monday 30 November 2026')
    expect(dates[40].getAttribute('aria-label')).toBe('Tuesday 1 December 2026')
    fireEvent.click(dates[40])
    expect(screen.getByRole('region', { name: 'Tuesday 1 December' })).toBeTruthy()
  })
  it('changes to four days from today, then 360 days across the year boundary', async () => {
    show(<WeekPlanner />)
    const input = screen.getByLabelText(/day view — number of days/)
    fireEvent.change(input, { target: { value: '4' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply 4 days' })))
    const firstRange = dayButtons(4)
    expect(firstRange).toHaveLength(4)
    expect(firstRange[3].getAttribute('aria-label')).toBe('Sunday 25 October 2026')
    fireEvent.change(input, { target: { value: '360' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Apply 360 days' })))
    const dates = dayButtons(360)
    expect(dates).toHaveLength(360)
    expect(dates[0].getAttribute('aria-label')).toBe('Thursday 22 October 2026')
    expect(dates[359].getAttribute('aria-label')).toBe('Saturday 16 October 2027')
    const newYear = screen.getByRole('button', { name: 'Friday 1 January 2027' })
    fireEvent.click(newYear)
    expect(
      within(screen.getByRole('region', { name: 'Friday 1 January' }))
        .getByRole('link', {
          name: /\. Add a plan\.$/,
        })
        .getAttribute('href'),
    ).toBe('/calendar?compose=event&date=2027-01-01')
    fireEvent.click(dates[359])
    expect(
      within(screen.getByRole('region', { name: 'Saturday 16 October' }))
        .getByRole('link', {
          name: /\. Add a plan\.$/,
        })
        .getAttribute('href'),
    ).toBe('/calendar?compose=event&date=2027-10-16')
    expect(screen.getByText(/22 Oct 2026.*16 Oct 2027/)).toBeTruthy()
  }, 15000)
  it('restores a URL range and safely falls back for an invalid range', () => {
    const view = render(
      <MemoryRouter initialEntries={['/?days=30']}>
        <WeekPlanner />
      </MemoryRouter>,
    )
    expect(dayButtons(30)).toHaveLength(30)
    view.unmount()
    render(
      <MemoryRouter initialEntries={['/?days=361']}>
        <WeekPlanner />
      </MemoryRouter>,
    )
    expect(dayButtons(7)).toHaveLength(7)
  })
  it('renders the matching bank holiday and opens weather details without navigating or adding events', () => {
    state.now = Date.parse('2026-12-24T12:00:00Z')
    vi.setSystemTime(state.now)
    state.context = {
      weather: {
        location: 'Guildford',
        timeZone: 'Europe/London',
        status: 'ready',
        updatedAt: new Date(state.now).toISOString(),
        data: [{ date: '2026-12-25', code: 61, high: 7, low: 2, rain: 80 }],
      },
      holidays: {
        region: 'England and Wales',
        status: 'ready',
        updatedAt: new Date(state.now).toISOString(),
        data: [{ date: '2026-12-25', title: 'Christmas Day' }],
      },
    }
    show(<WeekPlanner />)
    const christmas = screen.getByRole('button', { name: 'Friday 25 December 2026, Christmas Day' })
    expect(christmas.dataset.holiday).toBe('true')
    fireEvent.click(christmas)
    expect(christmas.getAttribute('aria-pressed')).toBe('true')
    expect(
      screen
        .getByRole('link', { name: 'Friday 25 December, Christmas Day: no plans. Add a plan.' })
        .getAttribute('href'),
    ).toBe('/calendar?compose=event&date=2026-12-25')
    expectCalendarSummary(0, 0)
    expect(screen.queryByText(/Weather for Guildford/)).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: /Forecast for Friday 25 December.*high 7°C.*80%/ }),
    )
    expect(screen.getByRole('dialog', { name: 'Friday, 25 December' })).toBeTruthy()
    expect(screen.getByText('Guildford · Europe/London')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('selects dates into a single agenda with all titles, an accessible count and plan details', () => {
    state.events = [event('1', 'Andie at con'), event('2', 'Family lunch')]
    show(<WeekPlanner />)
    expect(dayButtons(7)).toHaveLength(7)
    expect(
      within(screen.getByRole('region', { name: 'Today' })).queryByRole('link', {
        name: /Andie at con/,
      }),
    ).toBeNull()
    const today = screen.getByRole('button', { name: 'Thursday 22 October 2026' })
    const saturday = screen.getByRole('button', { name: 'Saturday 24 October 2026, 2 plans' })
    expect(today.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(saturday)
    expect(today.getAttribute('aria-pressed')).toBe('false')
    expect(saturday.getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('region', { name: 'Today' })).toBeNull()
    const agenda = within(screen.getByRole('region', { name: 'Saturday 24 October' }))
    const firstPlan = agenda.getByRole('link', { name: /Andie at con/ })
    const secondPlan = agenda.getByRole('link', { name: /Family lunch/ })
    expect(within(firstPlan).getByText('All day')).toBeTruthy()
    expect(within(secondPlan).getByText('All day')).toBeTruthy()
    expect(firstPlan.getAttribute('href')).toBe('/calendar?event=1&occurrence=2026-10-24')
    expect(secondPlan.getAttribute('href')).toBe('/calendar?event=2&occurrence=2026-10-24')
    expect(agenda.queryByText('Dad', { exact: false })).toBeNull()
    const view = agenda.getByRole('button', { name: 'View 2 plans for Saturday 24 October' })
    expect(view.textContent).toContain('All plan details')
    view.focus()
    fireEvent.click(view)
    const dialog = within(screen.getByRole('dialog', { name: 'Plans for Saturday 24 October' }))
    expect(dialog.getByText('Andie at con')).toBeTruthy()
    expect(dialog.getByText('Family lunch')).toBeTruthy()
    fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(view)
    expectCalendarSummary(2, 2)
  })
  it('projects annual dates and excludes the eighth day from this week', () => {
    state.events = [
      { ...event('1', 'Birthday', '2025-10-24T00:00:00Z'), annually: true },
      event('2', 'Next week', '2026-10-29T00:00:00Z'),
    ]
    show(<WeekPlanner />)
    const saturday = screen.getByRole('button', { name: 'Saturday 24 October 2026, 1 plan' })
    fireEvent.click(saturday)
    const agenda = within(screen.getByRole('region', { name: 'Saturday 24 October' }))
    expect(agenda.getByRole('link', { name: /Birthday/ }).getAttribute('href')).toBe(
      '/calendar?event=1&occurrence=2026-10-24',
    )
    expect(agenda.queryByRole('link', { name: /Next week/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Thursday 29 October/ })).toBeNull()
    expectCalendarSummary(1, 2)
  })
  it('uses explicit loading/error states, supports retry and avoids misleading empty counts', () => {
    state.loading = true
    const view = show(<WeekPlanner />)
    expect(screen.getByText('Loading family plans…')).toBeTruthy()
    state.loading = false
    state.error = 'Connection unavailable'
    view.rerender(
      <MemoryRouter>
        <WeekPlanner />
      </MemoryRouter>,
    )
    expect(screen.getByRole('alert').textContent).toContain('Connection unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(state.retry).toHaveBeenCalledTimes(1)
    expect(screen.queryByText(/0 upcoming/)).toBeNull()
    expect(screen.queryByText('A little breathing room.')).toBeNull()
  })
  it('pairs the soonest poll with its deadline and switches to results when voting expires', () => {
    state.polls = [poll('1', 1), poll('2', 4)]
    const view = show(<HomePriorities />)
    const section = screen.getByRole('region', { name: 'Family polls' })
    expect(within(section).getByText('Live polls')).toBeTruthy()
    expect(within(section).getByText('2', { exact: true })).toBeTruthy()
    expect(within(section).getByRole('link').getAttribute('href')).toBe(
      '/my-space?show=open&view=family&tool=polls#poll-1',
    )
    expect(within(section).getByText('1h left')).toBeTruthy()
    state.now += 5 * 3600000
    vi.setSystemTime(state.now)
    view.rerender(
      <MemoryRouter>
        <HomePriorities />
      </MemoryRouter>,
    )
    expect(within(section).getByText(/Voting closed/)).toBeTruthy()
    expect(within(section).getByRole('link').getAttribute('href')).toBe(
      '/my-space?show=closed&view=family&tool=polls#poll-2',
    )
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('counts only needed shopping and needed important items, without inline actions', () => {
    const item: ShoppingItem = {
      id: '1',
      title: 'Milk',
      checked: false,
      important: true,
      version: 1,
      createdBy: actor,
      updatedBy: actor,
      createdAt: '',
      updatedAt: '',
    }
    state.items = [
      item,
      { ...item, id: '2', checked: true },
      { ...item, id: '3', important: false },
    ]
    show(<HomePriorities />)
    const summary = screen.getByRole('region', { name: 'Shopping summary' })
    expect(within(summary).getByText('Items to pick up')).toBeTruthy()
    expect(within(summary).getByText('2', { exact: true })).toBeTruthy()
    expect(within(summary).getByText('Important')).toBeTruthy()
    expect(within(summary).getByText('1', { exact: true })).toBeTruthy()
    expect(within(summary).getByRole('link').getAttribute('href')).toBe(
      '/my-space?show=needed&view=family&tool=shopping',
    )
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('keeps personal notes as a private destination without fetching their content', () => {
    show(<HomeDestinations name="Dad" />)
    expect(screen.getByRole('link', { name: /Dad’s personal notes/ }).getAttribute('href')).toBe(
      '/notes',
    )
    expect(
      screen.getByRole('link', { name: /Room for your next memory/ }).getAttribute('href'),
    ).toBe('/memories')
    expect(fetch).not.toHaveBeenCalled()
  })
})
