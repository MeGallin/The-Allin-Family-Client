import { act, renderHook, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { beforeEach, expect, it, vi } from 'vitest'
import { createAppStore } from '../../app/store'
import { testUser } from '../../test/fixtures'
import { widgetsApi } from '../../services/widgets-query'
import { weekContextApi } from '../../services/week-context-query'
import { userReceived } from '../auth/auth-slice'
import type { FamilyWidget } from '../widgets/types'
import type { TownFuelSummary } from '../../services/fuel-prices-api'
import { observeFuelSummary, readFuelComparison, saveFuelHomeSettings } from './home-fuel'
import { useHomeFuel } from './useHomeFuel'

const fetchSummary = vi.hoisted(() => vi.fn())
vi.mock('../../services/fuel-prices-api', () => ({ getTownFuelSummary: fetchSummary }))

const town = { id: 11, label: 'Fixture Town, County, UK', timeZone: 'Europe/London' }
const widget: FamilyWidget = {
  id: 'fixture-fuel',
  kind: 'fuel-prices',
  title: 'Fuel Prices',
  visibility: 'private',
  owner: { id: testUser.id, name: 'Dad' },
  version: 1,
  hidden: false,
  createdAt: '2026-12-14T10:00:00Z',
  updatedAt: '2026-12-14T10:00:00Z',
  meals: [],
  spins: [],
  publications: [],
}

function latest(price: number | null, ago: number): TownFuelSummary {
  return {
    town,
    stale: false,
    checkedAt: new Date(Date.now() - ago).toISOString(),
    lowest: { E10: price, B7_STANDARD: null },
  }
}

async function setup(widgets: FamilyWidget[]) {
  const store = createAppStore()
  store.dispatch(userReceived(testUser))
  await store.dispatch(
    widgetsApi.util.upsertQueryData('getWidgets', testUser.id, { ownerId: testUser.id, widgets }),
  )
  await store.dispatch(
    weekContextApi.util.upsertQueryData('getWeekPreferences', undefined, {
      version: 1,
      region: '',
      town,
    }),
  )
  // HomeDinnerSummary keeps this shared cache subscribed while Home is visible.
  const widgetSubscription = store.dispatch(widgetsApi.endpoints.getWidgets.initiate(testUser.id))
  const view = renderHook(() => useHomeFuel(testUser.id), {
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  })
  return {
    ...view,
    unmount: () => {
      view.unmount()
      widgetSubscription.unsubscribe()
    },
  }
}

beforeEach(() => {
  fetchSummary.mockReset()
  localStorage.clear()
})

it.each([
  [],
  [{ ...widget, hidden: true }],
  [{ ...widget, visibility: 'family' as const }],
  [{ ...widget, owner: { ...widget.owner, id: testUser.id + 1 } }],
])(
  'does not request personal prices or show an indicator without an active owned installation',
  async (...fixture) => {
    const { result } = await setup(fixture)
    expect(result.current).toEqual({})
    expect(fetchSummary).not.toHaveBeenCalled()
  },
)

it('renders an eligible linked summary and reviews the fresh grade comparison', async () => {
  observeFuelSummary(
    { ownerId: testUser.id, widgetId: widget.id, townId: town.id, radiusMiles: 5 },
    latest(150, 600_000),
    Date.now(),
  )
  fetchSummary.mockResolvedValue(latest(148.5, 1_000))
  const { result } = await setup([widget])
  await waitFor(() => expect(result.current.recap?.changes).toHaveLength(1))
  expect(result.current.overview).toEqual({
    detail: 'E10\u00a0148.5p/L ↓1.5p · Fixture Town · 5\u00a0mi',
    status: undefined,
    to: '/my-space?view=widgets&widget=fixture-fuel',
  })
  expect(fetchSummary).toHaveBeenCalledTimes(1)
  act(() => expect(result.current.recap?.review()).toBe(true))
  expect(result.current.recap).toBeUndefined()
  expect(result.current.overview?.detail).toBe('E10\u00a0148.5p/L · Fixture Town · 5\u00a0mi')
})

it.each(['expired', 'stale', 'missing', 'wrong-town', 'unavailable'] as const)(
  'does not display an unmatched fuel change when the new feed is %s',
  async (condition) => {
    const scope = {
      ownerId: testUser.id,
      widgetId: widget.id,
      townId: town.id,
      radiusMiles: 5,
    } as const
    observeFuelSummary(scope, latest(150, 600_000), Date.now())
    observeFuelSummary(scope, latest(148, 120_000), Date.now())
    const candidate = latest(
      condition === 'missing' ? null : 148,
      condition === 'expired' ? 3_600_000 : 1_000,
    )
    if (condition === 'stale') candidate.stale = true
    if (condition === 'wrong-town') candidate.town = { id: 12, label: 'Other location' }
    if (condition === 'unavailable') fetchSummary.mockRejectedValue(new Error('Unavailable'))
    else fetchSummary.mockResolvedValue(candidate)
    const { result } = await setup([widget])
    await waitFor(() => expect(result.current.overview?.status).not.toBe('Loading…'))
    expect(result.current.recap).toBeUndefined()
  },
)

it('refreshes the open Home once per five minutes and preserves the trend when the snapshot repeats', async () => {
  vi.useFakeTimers({
    toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  })
  const first = latest(150, 0)
  const next = {
    ...latest(148.5, 0),
    checkedAt: new Date(Date.now() + 5 * 60_000).toISOString(),
  }
  fetchSummary.mockResolvedValueOnce(first).mockResolvedValue(next)
  const { result, unmount } = await setup([widget])
  await act(async () => vi.advanceTimersByTimeAsync(1))
  expect(result.current.calendar?.prices.E10).toEqual({ price: 150, trend: undefined })
  expect(fetchSummary).toHaveBeenCalledTimes(1)
  await act(async () => vi.advanceTimersByTimeAsync(5 * 60_000))
  expect(result.current.calendar?.prices.E10?.trend).toEqual({ direction: 'down', difference: 1.5 })
  await act(async () => vi.advanceTimersByTimeAsync(5 * 60_000))
  expect(result.current.calendar?.prices.E10?.trend).toEqual({ direction: 'down', difference: 1.5 })
  expect(fetchSummary).toHaveBeenCalledTimes(3)
  unmount()
  await act(async () => vi.advanceTimersByTimeAsync(10 * 60_000))
  expect(fetchSummary).toHaveBeenCalledTimes(3)
  vi.useRealTimers()
})

it('never revives the same snapshot after a wall-clock rollback, including after failed refreshes', async () => {
  vi.useFakeTimers({
    toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  })
  const scope = {
    ownerId: testUser.id,
    widgetId: widget.id,
    townId: town.id,
    radiusMiles: 5,
  } as const
  const reading = latest(148.5, 10 * 60_000)
  observeFuelSummary(scope, latest(150, 11 * 60_000), Date.now())
  fetchSummary
    .mockResolvedValueOnce(reading)
    .mockResolvedValueOnce(reading)
    .mockRejectedValueOnce(new Error('Temporary connection failure'))
    .mockResolvedValue(reading)
  const view = await setup([widget])
  try {
    await act(async () => vi.advanceTimersByTimeAsync(1))
    expect(view.result.current.calendar?.stale).toBe(false)
    act(() => expect(view.result.current.recap?.review()).toBe(true))
    vi.setSystemTime(Date.now() - 45 * 60_000)

    await act(async () => vi.advanceTimersByTimeAsync(5 * 60_000))
    expect(fetchSummary).toHaveBeenCalledTimes(2)
    expect(view.result.current.calendar?.stale).toBe(true)

    await act(async () => vi.advanceTimersByTimeAsync(45 * 60_000))
    expect(fetchSummary).toHaveBeenCalledTimes(11)
    expect(view.result.current.calendar).toBeUndefined()
    expect(view.result.current.overview?.status).toBe('Prices unavailable')
    expect(view.result.current.recap).toBeUndefined()
    expect(readFuelComparison(scope).E10?.reviewed).toMatchObject({ price: 148.5 })
  } finally {
    view.unmount()
    vi.useRealTimers()
  }
})

it('uses B7 when selected, shows saved prices without trend, and omits expired or unmatched prices', async () => {
  saveFuelHomeSettings(
    { ownerId: testUser.id, widgetId: widget.id },
    { radiusMiles: 3, threshold: 1, preferredGrade: 'B7_STANDARD' },
  )
  const saved = { ...latest(150, 20 * 60_000), stale: true, lowest: { E10: 150, B7_STANDARD: 166 } }
  fetchSummary.mockResolvedValueOnce(saved)
  const savedHook = await setup([widget])
  await waitFor(() =>
    expect(savedHook.result.current.calendar).toMatchObject({
      grade: 'B7_STANDARD',
      radiusMiles: 3,
      stale: true,
      prices: { B7_STANDARD: { price: 166 } },
    }),
  )
  expect(savedHook.result.current.calendar?.prices.B7_STANDARD?.trend).toBeUndefined()
  expect(fetchSummary).toHaveBeenLastCalledWith(3, expect.any(AbortSignal))
  savedHook.unmount()

  fetchSummary.mockResolvedValueOnce({
    ...saved,
    checkedAt: new Date(Date.now() - 60 * 60_000).toISOString(),
  })
  const expiredHook = await setup([widget])
  await waitFor(() =>
    expect(expiredHook.result.current.overview?.status).toBe('Prices unavailable'),
  )
  expect(expiredHook.result.current.calendar).toBeUndefined()
  expiredHook.unmount()

  fetchSummary.mockResolvedValueOnce(latest(150, 0))
  const missingHook = await setup([widget])
  await waitFor(() => expect(missingHook.result.current.overview?.detail).toContain('150.0p/L'))
  expect(missingHook.result.current.calendar).toBeUndefined()
})
