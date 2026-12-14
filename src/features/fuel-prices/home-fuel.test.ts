import { describe, expect, it, beforeEach } from 'vitest'
import type { TownFuelSummary } from '../../services/fuel-prices-api'
import {
  DEFAULT_FUEL_HOME_SETTINGS,
  fuelChanges,
  fuelTrend,
  matchingFuelObservation,
  observeFuelSummary,
  readFuelComparison,
  readFuelHomeSettings,
  reviewFuelChanges,
  saveFuelHomeSettings,
  type ComparisonScope,
} from './home-fuel'

const scope = {
  ownerId: 101,
  widgetId: 'fuel-fixture',
  townId: 11,
  radiusMiles: 5,
} satisfies ComparisonScope
const now = Date.parse('2026-12-14T12:00:00Z')

function summary(e10: number | null, diesel: number | null, minutesAgo: number): TownFuelSummary {
  return {
    town: { id: 11, label: 'Example Town' },
    checkedAt: new Date(now - minutesAgo * 60_000).toISOString(),
    stale: false,
    lowest: { E10: e10, B7_STANDARD: diesel },
  }
}

beforeEach(() => localStorage.clear())

describe('device fuel comparison', () => {
  it('uses separate defaults and persists radius and threshold per account and installation', () => {
    expect(readFuelHomeSettings(scope)).toEqual(DEFAULT_FUEL_HOME_SETTINGS)
    expect(
      saveFuelHomeSettings(scope, {
        radiusMiles: 3,
        threshold: 2.5,
        preferredGrade: 'B7_STANDARD',
      }),
    ).toBe(true)
    expect(readFuelHomeSettings(scope)).toEqual({
      radiusMiles: 3,
      threshold: 2.5,
      preferredGrade: 'B7_STANDARD',
    })
    expect(readFuelHomeSettings({ ...scope, ownerId: 202 })).toEqual(DEFAULT_FUEL_HOME_SETTINGS)
    expect(readFuelHomeSettings({ ...scope, widgetId: 'reinstalled' })).toEqual(
      DEFAULT_FUEL_HOME_SETTINGS,
    )
  })
  it('starts each grade silently, compares to the last review, and drops a reverted price', () => {
    expect(fuelChanges(observeFuelSummary(scope, summary(150.2, null, 8), now), 1)).toEqual([])
    expect(fuelChanges(observeFuelSummary(scope, summary(149.8, 165, 6), now), 1)).toEqual([])
    observeFuelSummary(scope, summary(149.2, 164.2, 4), now)
    const pending = fuelChanges(readFuelComparison(scope), 1)
    expect(pending).toMatchObject([{ grade: 'E10', from: 150.2, to: 149.2 }])
    expect(fuelChanges(readFuelComparison(scope), 1.1)).toEqual([])
    expect(fuelChanges(observeFuelSummary(scope, summary(150.2, 165, 3), now), 1)).toEqual([])
    observeFuelSummary(scope, summary(149, 165, 2), now)
    expect(
      fuelChanges(reviewFuelChanges(scope, fuelChanges(readFuelComparison(scope), 1))!, 1),
    ).toEqual([])
    expect(fuelChanges(observeFuelSummary(scope, summary(150, 165, 1), now), 1)).toMatchObject([
      { grade: 'E10', from: 149, to: 150 },
    ])
  })
  it('keeps movement from the previous distinct fresh snapshot, independent of recap review', () => {
    const first = summary(150, 160, 8)
    expect(
      fuelTrend(matchingFuelObservation(observeFuelSummary(scope, first, now), first, 'E10')!),
    ).toBeUndefined()
    const second = summary(148.5, 161, 6)
    const current = observeFuelSummary(scope, second, now)
    expect(fuelTrend(matchingFuelObservation(current, second, 'E10')!)).toEqual({
      direction: 'down',
      difference: 1.5,
    })
    expect(fuelTrend(matchingFuelObservation(current, second, 'B7_STANDARD')!)).toEqual({
      direction: 'up',
      difference: 1,
    })
    const reviewed = reviewFuelChanges(scope, fuelChanges(current, 1))!
    expect(fuelChanges(reviewed, 1)).toEqual([])
    expect(observeFuelSummary(scope, second, now)).toEqual(reviewed)
    const samePrice = summary(148.5, 161, 3)
    expect(
      fuelTrend(
        matchingFuelObservation(observeFuelSummary(scope, samePrice, now), samePrice, 'E10')!,
      ),
    ).toEqual({ direction: 'steady', difference: 0 })
  })
  it('ignores older, stale, expired, unavailable and different scopes without rewriting baselines', () => {
    observeFuelSummary(scope, summary(150, 165, 4), now)
    const original = readFuelComparison(scope)
    for (const unusable of [
      summary(140, 155, 5),
      { ...summary(140, 155, 1), stale: true },
      summary(140, 155, 60),
      summary(null, null, 1),
      { ...summary(140, 155, 1), town: { id: 22, label: 'Different Town' } },
    ])
      expect(observeFuelSummary(scope, unusable, now)).toEqual(original)
    expect(readFuelComparison({ ...scope, townId: 22 })).toEqual({})
    expect(readFuelComparison({ ...scope, radiusMiles: 3 })).toEqual({})
    expect(readFuelComparison({ ...scope, ownerId: 2 })).toEqual({})
    expect(JSON.stringify(Object.values(localStorage))).not.toContain('Example Town')
  })
  it('marks only the snapshot reviewed, preserving an observation updated by another tab', () => {
    observeFuelSummary(scope, summary(150, null, 5), now)
    const shown = fuelChanges(observeFuelSummary(scope, summary(149, null, 4), now), 1)
    observeFuelSummary(scope, summary(148, null, 3), now)
    const reviewed = reviewFuelChanges(scope, shown)
    expect(fuelChanges(reviewed!, 1)).toMatchObject([{ grade: 'E10', from: 149, to: 148 }])
  })
})
