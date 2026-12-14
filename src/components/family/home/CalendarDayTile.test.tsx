import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import type { CalendarIndicator } from '../../ui/IndicatorStrip'
import type { CalendarFuelData } from '../../../features/fuel-prices/useHomeFuel'
import { expect, it } from 'vitest'
import { CalendarDayTile } from './CalendarDayTile'

it('marks only available saved plans for the subtle background, preserving weekend and today states', () => {
  const props = {
    date: new Date(2026, 9, 24),
    calendarHref: '/calendar',
    isToday: true,
    plans: [
      {
        id: 'one',
        title: 'Saved family plan',
        startsAt: '2026-10-24T00:00:00Z',
        allDay: true,
        detail: '',
      },
    ],
    plansUnavailable: false,
    forecast: null,
    indicators: [],
  }
  const view = render(
    <MemoryRouter>
      <CalendarDayTile {...props} />
    </MemoryRouter>,
  )
  const tile = () => view.container.querySelector('.calendar-day-tile')!
  expect(tile().classList.contains('has-plans')).toBe(true)
  expect(tile().classList.contains('is-weekend')).toBe(true)
  expect(tile().classList.contains('is-today')).toBe(true)
  view.rerender(
    <MemoryRouter>
      <CalendarDayTile {...props} plans={[]} />
    </MemoryRouter>,
  )
  expect(tile().classList.contains('has-plans')).toBe(false)
  view.rerender(
    <MemoryRouter>
      <CalendarDayTile {...props} plansUnavailable />
    </MemoryRouter>,
  )
  expect(tile().classList.contains('has-plans')).toBe(false)
})

it('opens every saved plan in the shared modal without replacing the separate add-date link', () => {
  const plans = Array.from({ length: 5 }, (_, i) => ({
    id: String(i + 1),
    title: i < 2 ? 'Same plan' : 'Plan ' + (i + 1),
    startsAt: new Date(2026, 9, 25, 8 + i).toISOString(),
    allDay: i === 0,
    detail: 'Saved note ' + (i + 1),
  }))
  const view = render(
    <MemoryRouter>
      <CalendarDayTile
        date={new Date(2026, 9, 25)}
        calendarHref="/calendar?compose=event&date=2026-10-25"
        isToday
        plans={plans}
        plansUnavailable={false}
        forecast={null}
        indicators={[]}
      />
    </MemoryRouter>,
  )
  const add = screen.getByRole('link', { name: /\. Add a plan\.$/ })
  expect(add.getAttribute('href')).toBe('/calendar?compose=event&date=2026-10-25')
  expect(add.getAttribute('aria-label')).not.toContain('Same plan')
  const trigger = screen.getByRole('button', {
    name: 'Same plan. View all. 5 plans for Sunday 25 October',
  })
  expect(trigger.textContent).toContain('5 plans · View all')
  expect(trigger.closest('a')).toBeNull()
  trigger.focus()
  fireEvent.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Plans for Sunday 25 October' })
  expect(within(dialog).getAllByRole('listitem')).toHaveLength(5)
  expect(within(dialog).getAllByRole('heading', { name: 'Same plan' })).toHaveLength(2)
  expect(within(dialog).getByText('All day')).toBeTruthy()
  expect(within(dialog).getByText('Saved note 5')).toBeTruthy()
  expect(within(dialog).getAllByRole('link', { name: /Open .* in calendar/ })).toHaveLength(5)
  expect(
    within(dialog).getByRole('link', { name: 'Open Plan 5 in calendar' }).getAttribute('href'),
  ).toBe('/calendar?event=5&occurrence=2026-10-25')
  expect(within(dialog).getByRole('link', { name: 'Add another plan' }).getAttribute('href')).toBe(
    add.getAttribute('href'),
  )
  expect(view.container.querySelector('.calendar-day-tile .modal')).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(trigger)
})

it('closes an unavailable day dialog without reopening it automatically after recovery', () => {
  const props = {
    date: new Date(2026, 9, 25),
    calendarHref: '/calendar?compose=event&date=2026-10-25',
    isToday: true,
    plans: [
      { id: '1', title: 'Saved plan', startsAt: '2026-10-25T12:00:00Z', allDay: false, detail: '' },
    ],
    forecast: null,
    indicators: [],
  }
  const view = render(
    <MemoryRouter>
      <CalendarDayTile {...props} plansUnavailable={false} />
    </MemoryRouter>,
  )
  fireEvent.click(
    screen.getByRole('button', { name: 'Saved plan. View plan. 1 plan for Sunday 25 October' }),
  )
  expect(screen.getByRole('dialog')).toBeTruthy()
  view.rerender(
    <MemoryRouter>
      <CalendarDayTile {...props} plansUnavailable />
    </MemoryRouter>,
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  view.rerender(
    <MemoryRouter>
      <CalendarDayTile {...props} plansUnavailable={false} />
    </MemoryRouter>,
  )
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Saved plan. View plan. 1 plan for Sunday 25 October' }),
  ).toBeTruthy()
})

const railFuel: CalendarFuelData = {
  widgetId: 'fixture-fuel',
  grade: 'B7_STANDARD',
  townLabel: 'Example Town',
  radiusMiles: 5,
  checkedAt: '2026-12-14T12:00:00Z',
  stale: false,
  prices: {
    E10: { price: 146.9 },
    B7_STANDARD: { price: 179.9, trend: { direction: 'down', difference: 1.3 } },
  },
}
const railServices: CalendarIndicator[] = Array.from({ length: 4 }, (_, priority) => ({
  id: 'alert-' + priority,
  label: 'Alert ' + priority,
  compactLabel: String(priority),
  accessibleLabel: 'Open alert ' + priority,
  description: 'Fixture alert',
  source: 'Fixture service',
  icon: ShieldAlert,
  tone: 'amber',
  priority,
  dialogTitle: 'Fixture alert ' + priority,
  details: () => <p>Details</p>,
}))
const railTile = {
  date: new Date(2026, 11, 14),
  calendarHref: '/calendar',
  isToday: true,
  plans: [],
  plansUnavailable: false,
  forecast: null,
}

it('reserves a spot for today’s fuel, retaining three alerts and overflow, and opens the grade-linked modal', () => {
  const view = render(
    <MemoryRouter>
      <CalendarDayTile {...railTile} indicators={railServices} fuel={railFuel} />
      <CalendarDayTile {...railTile} isToday={false} indicators={[]} fuel={railFuel} />
    </MemoryRouter>,
  )
  const rails = view.container.querySelectorAll('.indicator-strip--calendar')
  expect(rails[0].querySelectorAll('.indicator-strip__slot')).toHaveLength(6)
  expect(rails[1].querySelectorAll('.indicator-strip__slot')).toHaveLength(1)
  expect(screen.getAllByRole('button', { name: /Open alert/ })).toHaveLength(3)
  expect(screen.getByRole('button', { name: /View all 4 indicators/ })).toBeTruthy()

  const trigger = screen.getByRole('button', {
    name: /B7 diesel 179.9 pence per litre · Down 1.3p\/L/,
  })
  expect(trigger.textContent).toBe('179.9p↓')
  trigger.focus()
  fireEvent.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Local fuel prices' })
  expect(within(dialog).getByText('146.9p/L')).toBeTruthy()
  expect(within(dialog).getByText('179.9p/L')).toBeTruthy()
  expect(within(dialog).getByText('First reading')).toBeTruthy()
  expect(within(dialog).getByText('Down 1.3p/L')).toBeTruthy()
  expect(within(dialog).getByRole('link', { name: 'Open Fuel Prices' }).getAttribute('href')).toBe(
    '/my-space?view=widgets&widget=fixture-fuel&fuel=B7_STANDARD',
  )
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
  expect(document.activeElement).toBe(trigger)
})

it('keeps saved prices visible without a movement arrow or claim', () => {
  render(
    <MemoryRouter>
      <CalendarDayTile {...railTile} indicators={[]} fuel={{ ...railFuel, stale: true }} />
    </MemoryRouter>,
  )
  const trigger = screen.getByRole('button', { name: /179.9 pence per litre · Saved price/ })
  expect(trigger.textContent).toBe('179.9p')
  fireEvent.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Local fuel prices' })
  expect(within(dialog).getByText(/Saved prices · Feed checked/)).toBeTruthy()
  expect(within(dialog).queryByText('Down 1.3p/L')).toBeNull()
})

it('keeps pending feeds independent and retains prices and alert labels during refresh', () => {
  const pending = [
    { id: 'food', label: 'Food', status: 'Checking food alerts' },
    { id: 'travel', label: 'TfL', status: 'Checking TfL updates' },
    { id: 'weather', label: 'Weather', status: 'Checking weather warnings' },
  ]
  const view = render(
    <MemoryRouter>
      <CalendarDayTile {...railTile} indicators={[]} pendingIndicators={pending} fuelBusy />
    </MemoryRouter>,
  )
  for (const status of [...pending.map((entry) => entry.status), 'Checking fuel prices']) {
    expect(screen.getByRole('status', { name: status })).toBeTruthy()
  }
  expect(screen.queryByRole('button', { name: /Fuel Prices/ })).toBeNull()

  const busyIndicators = [{ ...railServices[0], refreshing: true }, railServices[1]]
  view.rerender(
    <MemoryRouter>
      <CalendarDayTile {...railTile} indicators={busyIndicators} fuel={railFuel} fuelBusy />
    </MemoryRouter>,
  )
  expect(
    screen.getByRole('button', { name: /Open alert 0 · Refreshing/ }).getAttribute('aria-busy'),
  ).toBe('true')
  expect(screen.getByRole('button', { name: 'Open alert 1' }).getAttribute('aria-busy')).toBeNull()
  const fuel = screen.getByRole('button', { name: /179.9 pence per litre.*Refreshing/ })
  expect(fuel.textContent).toContain('179.9p')
  expect(fuel.querySelector('.spinner')).toBeTruthy()

  view.rerender(
    <MemoryRouter>
      <CalendarDayTile {...railTile} indicators={railServices.slice(0, 2)} fuel={railFuel} />
    </MemoryRouter>,
  )
  expect(view.container.querySelector('.spinner')).toBeNull()
})
