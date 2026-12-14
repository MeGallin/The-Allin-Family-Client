import { describe, expect, it, vi } from 'vitest'
import { ApiError, setCsrfToken } from './api-client'
import { getTownFuelSummary, searchFuelPrices, searchTownFuelPrices } from './fuel-prices-api'
import { jsonResponse } from '../test/fixtures'

describe('private fuel search transport', () => {
  it('uses POST JSON, CSRF and no-store without placing the postcode in the URL', async () => {
    setCsrfToken('fixture-csrf')
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ checkedAt: '2026-12-14T10:00:00Z', stale: false, data: [] }),
      )
    vi.stubGlobal('fetch', fetch)
    await searchFuelPrices('SW1A1AA', 'B7_STANDARD', 3, new AbortController().signal)
    expect(fetch).toHaveBeenCalledWith(
      '/api/fuel-prices',
      expect.objectContaining({
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
        body: JSON.stringify({ postcode: 'SW1A1AA', fuel: 'B7_STANDARD', radiusMiles: 3 }),
        headers: expect.objectContaining({ 'X-CSRF-Token': 'fixture-csrf' }),
      }),
    )
  })
  it('uses the selected weather town without putting a postcode or coordinates in the request', async () => {
    const town = { id: 11, label: 'Fixture Town' }
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          town,
          checkedAt: '2026-12-14T10:00:00Z',
          stale: false,
          lowest: { E10: 146, B7_STANDARD: null },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ town, checkedAt: '2026-12-14T10:00:00Z', stale: false, data: [] }),
      )
    vi.stubGlobal('fetch', fetch)
    const signal = new AbortController().signal
    await expect(getTownFuelSummary(5, signal)).resolves.toMatchObject({
      town,
      lowest: { E10: 146, B7_STANDARD: null },
    })
    await expect(searchTownFuelPrices('B7_STANDARD', 3, signal)).resolves.toMatchObject({
      town,
      data: [],
    })
    expect(fetch.mock.calls.map(([url, init]) => [url, JSON.parse(init.body)])).toEqual([
      ['/api/fuel-prices', { useWeatherTown: true, fuel: 'both', radiusMiles: 5 }],
      ['/api/fuel-prices', { useWeatherTown: true, fuel: 'B7_STANDARD', radiusMiles: 3 }],
    ])
  })
  it('preserves the flat error code and retry delay', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ error: 'Wait', code: 'rate_limited', retryAfterSeconds: 30 }, 429),
      )
    vi.stubGlobal('fetch', fetch)
    await expect(
      searchFuelPrices('SW1A1AA', 'E10', 5, new AbortController().signal),
    ).rejects.toMatchObject({ status: 429, code: 'rate_limited', retryAfterSeconds: 30 })
    expect(new ApiError('Plain', 400, 'validation_error').retryAfterSeconds).toBeUndefined()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('refreshes an expired CSRF token once and retries the same private search', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'Expired CSRF', code: 'csrf_failed' }, 403))
      .mockResolvedValueOnce(jsonResponse({ user: null, csrfToken: 'refreshed-fixture' }))
      .mockResolvedValueOnce(
        jsonResponse({ checkedAt: '2026-12-14T10:00:00Z', stale: false, data: [] }),
      )
    vi.stubGlobal('fetch', fetch)
    await searchFuelPrices('SW1A1AA', 'E10', 5, new AbortController().signal)
    expect(fetch.mock.calls.map((call) => call[0])).toEqual([
      '/api/fuel-prices',
      '/api/auth/session',
      '/api/fuel-prices',
    ])
    expect(fetch.mock.calls[2][1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ postcode: 'SW1A1AA', fuel: 'E10', radiusMiles: 5 }),
      headers: { 'X-CSRF-Token': 'refreshed-fixture' },
    })
  })
})
