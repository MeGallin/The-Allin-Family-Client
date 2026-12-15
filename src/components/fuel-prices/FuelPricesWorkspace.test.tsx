import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router'
import { readFuelHomeSettings, saveFuelHomeSettings } from '../../features/fuel-prices/home-fuel'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppStore } from '../../app/store'
import { userReceived } from '../../features/auth/auth-slice'
import { testUser, deferred } from '../../test/fixtures'
import { ApiError } from '../../services/api-client'
import type { FuelPrices } from '../../services/fuel-prices-api'
import type { FamilyWidget } from '../../features/widgets/types'
import FuelPricesWorkspace from './FuelPricesWorkspace'

const { search, searchTown, preferences } = vi.hoisted(() => ({
  search: vi.fn(),
  searchTown: vi.fn(),
  preferences: { town: null as { id: number; label: string } | null },
}))
vi.mock('../../services/fuel-prices-api', () => ({
  searchFuelPrices: search,
  searchTownFuelPrices: searchTown,
}))
vi.mock('../../services/week-context-query', async (importOriginal) => {
  const current = await importOriginal<typeof import('../../services/week-context-query')>()
  return {
    weekContextApi: {
      ...current.weekContextApi,
      useGetWeekPreferencesQuery: () => ({ currentData: preferences }),
    },
  }
})
vi.mock('../../features/widgets/useWidgets', () => ({
  useWidgets: () => ({ removals: {}, pending: false }),
}))
const widget: FamilyWidget = {
  id: 'fuel-1',
  kind: 'fuel-prices',
  title: 'Fuel Prices',
  visibility: 'private',
  owner: { id: 101, name: 'Dad' },
  version: 1,
  hidden: false,
  createdAt: '2026-12-14T10:00:00Z',
  updatedAt: '2026-12-14T10:00:00Z',
  meals: [],
  spins: [],
  publications: [],
}
const prices: FuelPrices = {
  checkedAt: '2026-12-14T10:00:00Z',
  stale: false,
  data: [
    {
      id: '1',
      name: 'Example Station',
      postcode: 'SW1A 2AA',
      distanceMiles: 1.2,
      prices: {
        E10: { pencePerLitre: 145.9, effectiveAt: '2026-12-14T09:00:00Z' },
        B7_STANDARD: { pencePerLitre: 159.4, effectiveAt: '2026-12-14T08:00:00Z' },
      },
    },
  ],
}
function setup(initialFuel?: 'B7_STANDARD') {
  const store = createAppStore()
  store.dispatch(userReceived(testUser))
  const workspace = () => (
    <Provider store={store}>
      <MemoryRouter>
        <FuelPricesWorkspace widget={widget} initialFuel={initialFuel} onRemove={vi.fn()} />
      </MemoryRouter>
    </Provider>
  )
  const view = render(workspace())
  return { ...view, store, refreshPreferences: () => view.rerender(workspace()) }
}
function submit(postcode = 'sw1a 1aa') {
  fireEvent.change(screen.getByRole('textbox', { name: 'UK postcode' }), {
    target: { value: postcode },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
}
beforeEach(() => {
  search.mockReset()
  searchTown.mockReset()
  preferences.town = null
  localStorage.clear()
  prices.checkedAt = new Date().toISOString()
})
describe('Fuel Prices workspace', () => {
  it('opens the weather town with the linked grade and Home radius and allows a postcode override', async () => {
    preferences.town = { id: 11, label: 'Fixture Town, UK' }
    saveFuelHomeSettings(
      { ownerId: widget.owner.id, widgetId: widget.id },
      { radiusMiles: 3, threshold: 1, preferredGrade: 'E10' },
    )
    searchTown.mockResolvedValue({ ...prices, town: preferences.town })
    search.mockResolvedValue(prices)
    setup('B7_STANDARD')
    await screen.findByText('Fixture Town, UK')
    expect(searchTown).toHaveBeenCalledWith('B7_STANDARD', 3, expect.any(AbortSignal))
    expect(search).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Edit search' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Search near' }), {
      target: { value: 'postcode' },
    })
    submit()
    await screen.findByText('SW1A 1AA')
    expect(search).toHaveBeenCalledWith('SW1A1AA', 'B7_STANDARD', 3, expect.any(AbortSignal))
  })
  it('cancels an automatic search for the old town and ignores its late response', async () => {
    const previous = { id: 11, label: 'Fixture Town, UK' }
    const updated = { id: 12, label: 'New Fixture Town, UK' }
    const first = deferred<FuelPrices & { town: typeof previous }>()
    const second = deferred<FuelPrices & { town: typeof updated }>()
    preferences.town = previous
    searchTown.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const view = setup()
    await waitFor(() => expect(searchTown).toHaveBeenCalledOnce())

    preferences.town = updated
    view.refreshPreferences()
    await waitFor(() => expect(searchTown).toHaveBeenCalledTimes(2))
    const oldSignal = searchTown.mock.calls[0][2] as AbortSignal
    expect(oldSignal.aborted).toBe(true)
    await act(async () => first.resolve({ ...prices, town: previous }))
    expect(screen.queryByText('Example Station')).toBeNull()
    expect(screen.queryByText(/stations? found/)).toBeNull()
    await act(async () => second.resolve({ ...prices, town: updated }))
    expect(screen.getByText(updated.label)).toBeTruthy()
    expect(screen.getByText('Example Station')).toBeTruthy()
  })

  it('keeps a manual postcode search when the weather town changes', async () => {
    preferences.town = { id: 11, label: 'Fixture Town, UK' }
    const pending = deferred<FuelPrices>()
    search.mockReturnValue(pending.promise)
    const view = setup()
    fireEvent.change(screen.getByRole('combobox', { name: 'Search near' }), {
      target: { value: 'postcode' },
    })
    submit()
    preferences.town = { id: 12, label: 'New Fixture Town, UK' }
    view.refreshPreferences()
    const signal = search.mock.calls[0][3] as AbortSignal
    expect(signal.aborted).toBe(false)
    await act(async () => pending.resolve(prices))
    expect(screen.getByText('SW1A 1AA')).toBeTruthy()
    expect(searchTown).not.toHaveBeenCalled()
  })

  it('recovers from a disabled weather town with a private postcode search', async () => {
    preferences.town = { id: 11, label: 'Fixture Town, UK' }
    searchTown.mockRejectedValue(new ApiError('Unset', 422, 'fuel_town_unset'))
    search.mockResolvedValue(prices)
    setup()
    await screen.findByRole('alert')
    expect(screen.getByRole('textbox', { name: 'UK postcode' })).toBeTruthy()
    submit()
    await screen.findByText('SW1A 1AA')
    expect(search).toHaveBeenCalledOnce()
  })
  it('saves a browser-specific Home radius and change threshold without running a postcode search', () => {
    setup()
    screen.getByText('Fuel prices on Home').closest('details')!.open = true
    fireEvent.change(screen.getByRole('combobox', { name: 'Home radius' }), {
      target: { value: '20' },
    })
    fireEvent.change(screen.getByRole('combobox', { name: 'Calendar fuel' }), {
      target: { value: 'B7_STANDARD' },
    })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Price change threshold (p/litre)' }), {
      target: { value: '2.5' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save Home settings' }))
    expect(readFuelHomeSettings({ ownerId: widget.owner.id, widgetId: widget.id })).toEqual({
      radiusMiles: 20,
      threshold: 2.5,
      preferredGrade: 'B7_STANDARD',
    })
    expect(screen.getByText('Saved for Home on this browser.')).toBeTruthy()
    expect(search).not.toHaveBeenCalled()
    expect(searchTown).not.toHaveBeenCalled()
  })
  it('ages open prices to saved and expired without polling, despite a backward wall-clock change', async () => {
    vi.useFakeTimers()
    search.mockResolvedValue(prices)
    setup()
    await act(async () => submit())
    expect(screen.getByText('Example Station')).toBeTruthy()
    await act(async () => vi.advanceTimersByTime(15 * 60_000))
    expect(screen.getByText(/These saved prices may be out of date/)).toBeTruthy()
    vi.setSystemTime(Date.now() - 24 * 60 * 60_000)
    await act(async () => vi.advanceTimersByTime(45 * 60_000))
    expect(screen.queryByText('Example Station')).toBeNull()
    expect(screen.getByText(/These prices are over an hour old/)).toBeTruthy()
    expect(search).toHaveBeenCalledTimes(1)
  })
  it('keeps the applied results and their criteria until the replacement search succeeds', async () => {
    const replacement = deferred<FuelPrices>()
    search.mockResolvedValueOnce(prices).mockReturnValueOnce(replacement.promise)
    setup()
    expect(search).not.toHaveBeenCalled()
    submit()
    await screen.findByText('Example Station')
    expect(search).toHaveBeenCalledWith('SW1A1AA', 'E10', 5, expect.any(AbortSignal))
    const station = screen.getByRole('listitem')
    expect(within(station).getByText('145.9')).toBeTruthy()
    expect(within(station).getByText('159.4')).toBeTruthy()
    expect(within(station).getAllByText('p/litre')).toHaveLength(2)
    expect(screen.getByText(/National feed checked/)).toBeTruthy()
    expect(Array.from(station.querySelectorAll('time'), (time) => time.dateTime)).toEqual([
      '2026-12-14T09:00:00Z',
      '2026-12-14T08:00:00Z',
    ])
    expect(screen.queryByRole('textbox', { name: 'UK postcode' })).toBeNull()
    const edit = screen.getByRole('button', { name: 'Edit search' })
    expect(edit.parentElement?.textContent).toContain('Petrol · E10 · 5 miles · Nearest first')
    fireEvent.click(edit)
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'UK postcode' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Radius' }), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Diesel · B7' }))
    expect(screen.getByText('Example Station')).toBeTruthy()
    expect(screen.getByText('Petrol · E10 · 5 miles · Nearest first')).toBeTruthy()
    submit('GU3 1NA')
    await waitFor(() =>
      expect(search).toHaveBeenLastCalledWith('GU31NA', 'B7_STANDARD', 10, expect.any(AbortSignal)),
    )
    expect(screen.getByText('Example Station')).toBeTruthy()
    expect(screen.getByText('SW1A 1AA')).toBeTruthy()
    expect(screen.getByLabelText('E10 price range')).toBeTruthy()
    await act(async () => replacement.resolve({ ...prices, data: [] }))
    expect(screen.queryByText('Example Station')).toBeNull()
    expect(screen.getByText('GU3 1NA')).toBeTruthy()
    expect(screen.getByText('Diesel · B7 · 10 miles · Nearest first')).toBeTruthy()
  })
  it('compares every selected-grade price, pages ten at a time, and sorts existing results', async () => {
    const example = prices.data[0]
    const data = Array.from({ length: 12 }, (_, index) => ({
      ...example,
      id: String(index),
      name: 'Fixture Station ' + (index + 1),
      distanceMiles: 0.8 + index * 0.3,
      prices: {
        E10: {
          pencePerLitre: index === 10 ? 141 : index === 11 ? 175 : 150,
          effectiveAt: '2026-12-14T09:00:00Z',
        },
      },
    })).reverse()
    search.mockResolvedValue({ ...prices, data })
    setup()
    const postcode = screen.getByRole('textbox', { name: 'UK postcode' })
    postcode.focus()
    submit()
    const first = await screen.findByRole('heading', { name: 'Fixture Station 1' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit search' }))
    expect(first.closest('li')).toBe(screen.getAllByRole('listitem')[0])
    expect(screen.getAllByRole('listitem')).toHaveLength(10)
    const stats = screen.getByLabelText('E10 price range')
    for (const price of ['141.0', '151.3', '175.0']) {
      expect(within(stats).getByText(price)).toBeTruthy()
    }
    const links = within(first.closest('li')!).getByRole('link', {
      name: /Directions to Fixture Station 1/,
    })
    const destination = new URL((links as HTMLAnchorElement).href)
    expect(destination.searchParams.get('destination')).toBe('SW1A 2AA')
    expect(destination.searchParams.has('origin')).toBe(false)
    expect(links.getAttribute('target')).toBe('_blank')
    expect(within(first.closest('li')!).getByText('Price unavailable')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Show more stations' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Fixture Station 11' }))
    fireEvent.click(screen.getByRole('button', { name: 'Edit search' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'cheapest' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(within(screen.getAllByRole('listitem')[0]).getByText('Fixture Station 11')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(10)
    expect(search).toHaveBeenCalledTimes(1)
  })
  it('estimates both available grades using the entered litres', async () => {
    search.mockResolvedValue(prices)
    setup()
    submit()
    await screen.findByText('Example Station')
    const disclosure = screen.getByText('Estimate fill cost').closest('details')!
    disclosure.open = true
    fireEvent(disclosure, new Event('toggle'))
    const amount = screen.getByRole('spinbutton', { name: 'Litres' })
    fireEvent.change(amount, { target: { value: '40' } })
    expect(screen.getByText('40 L estimate · £58.36')).toBeTruthy()
    expect(screen.getByText('40 L estimate · £63.76')).toBeTruthy()
    fireEvent.change(amount, { target: { value: '0.05' } })
    expect(screen.queryByText(/0.05 L estimate/)).toBeNull()
    expect(screen.getByText(/between 0.1 and 1000 litres/)).toBeTruthy()
    fireEvent.change(amount, { target: { value: '0.1' } })
    expect(screen.getByText('0.1 L estimate · £0.15')).toBeTruthy()
    fireEvent.change(amount, { target: { value: '1001' } })
    expect(screen.queryByText(/ L estimate · /)).toBeNull()
  })
  it('retains postcode on correctable errors and rejects invalid format locally', async () => {
    search.mockRejectedValue(new ApiError('Missing', 404, 'postcode_not_found'))
    setup()
    submit('wrong')
    expect(search).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('valid UK postcode')
    submit()
    await screen.findByText(/That postcode wasn’t found/)
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('sw1a 1aa')
  })
  it('cancels and ignores a late response, and aborts on leaving', async () => {
    const first = deferred<FuelPrices>()
    search.mockResolvedValueOnce(prices).mockReturnValueOnce(first.promise)
    const view = setup()
    submit()
    await screen.findByText('Example Station')
    fireEvent.click(screen.getByRole('button', { name: 'Edit search' }))
    submit('GU3 1NA')
    const signal = search.mock.calls[1][3] as AbortSignal
    fireEvent.click(screen.getByRole('button', { name: 'Cancel search' }))
    expect(signal.aborted).toBe(true)
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'UK postcode' }))
    await act(async () => first.resolve({ ...prices, data: [] }))
    expect(screen.getByText('Example Station')).toBeTruthy()
    expect(screen.getByText('SW1A 1AA')).toBeTruthy()
    const next = deferred<FuelPrices>()
    search.mockReturnValue(next.promise)
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    const nextSignal = search.mock.calls[2][3] as AbortSignal
    view.unmount()
    expect(nextSignal.aborted).toBe(true)
  })
  it('distinguishes saved prices and successful empty searches', async () => {
    search
      .mockResolvedValueOnce({ ...prices, stale: true })
      .mockResolvedValueOnce({ ...prices, data: [] })
    setup()
    submit()
    await screen.findByText(/These saved prices may be out of date/)
    fireEvent.click(screen.getByRole('button', { name: 'Edit search' }))
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await screen.findByText(/No matching stations within 5/)
    expect(screen.queryByText('Example Station')).toBeNull()
  })
  it('respects retryAfterSeconds without polling and clears the session on expired auth', async () => {
    search
      .mockRejectedValueOnce(new ApiError('Wait', 503, 'fuel_warming_up', 2))
      .mockRejectedValueOnce(new ApiError('Expired', 401, ''))
    const { store } = setup()
    submit()
    await screen.findByRole('button', { name: /Wait 2s/ })
    expect((screen.getByRole('button', { name: /Wait/ }) as HTMLButtonElement).disabled).toBe(true)
    expect(search).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Search' })).toBeTruthy(), {
      timeout: 4000,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(store.getState().auth.user).toBeNull())
  })
})
