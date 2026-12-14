import type { FuelGrade, TownFuelSummary } from '../../services/fuel-prices-api'

export const FUEL_GRADES = [
  ['E10', 'Petrol · E10', 'E10'],
  ['B7_STANDARD', 'Diesel · B7', 'B7'],
] as const

export const FUEL_RADII = [1, 3, 5, 10, 20] as const
export type FuelRadius = (typeof FUEL_RADII)[number]
export type FuelHomeSettings = {
  radiusMiles: FuelRadius
  threshold: number
  preferredGrade: FuelGrade
}

export const DEFAULT_FUEL_HOME_SETTINGS: FuelHomeSettings = {
  radiusMiles: 5,
  threshold: 1,
  preferredGrade: 'E10',
}
export const FUEL_WEATHER_SETTINGS_PATH = '/profile?view=weather'

const PRICE = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

export function fuelPriceLabel(price: number) {
  return PRICE.format(price)
}

export function fuelRadius(value: number): FuelRadius {
  return FUEL_RADII.find((radius) => radius === value) ?? DEFAULT_FUEL_HOME_SETTINGS.radiusMiles
}

export function fuelWidgetPath(widgetId: string, grade?: FuelGrade) {
  const query = new URLSearchParams({ view: 'widgets', widget: widgetId })
  if (grade) query.set('fuel', grade)
  return '/my-space?' + query
}

export function fuelFeedAge(checkedAt: string, now: number) {
  const checked = Date.parse(checkedAt)
  return Number.isFinite(checked) ? Math.max(0, now - checked) : Infinity
}

export function freshFuelSummary(summary: TownFuelSummary, now: number) {
  return !summary.stale && fuelFeedAge(summary.checkedAt, now) < 15 * 60_000
}

type Price = { price: number; checkedAt: string }
type ComparedGrade = { reviewed: Price; latest: Price; previous?: Price }
export type FuelTrend = { direction: 'down' | 'up' | 'steady'; difference: number }
export type FuelComparison = Partial<Record<FuelGrade, ComparedGrade>>
export type FuelChange = { grade: FuelGrade; from: number; to: number; checkedAt: string }
type Scope = { ownerId: number; widgetId: string }
export type ComparisonScope = Scope & { townId: number; radiusMiles: FuelRadius }

function settingsKey({ ownerId, widgetId }: Scope) {
  return 'allin:fuel-settings:' + ownerId + ':' + widgetId
}

function comparisonKey({ ownerId, widgetId, townId, radiusMiles }: ComparisonScope) {
  return 'allin:fuel-comparison:' + ownerId + ':' + widgetId + ':' + townId + ':' + radiusMiles
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as unknown
  } catch {
    return null
  }
}

function write(key: string, value: object) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

export function isFuelPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 50 && value <= 500
}

export function isFuelThreshold(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0.1 && value <= 500
}

export function readFuelHomeSettings(scope: Scope): FuelHomeSettings {
  const data = record(read(settingsKey(scope)))
  return {
    radiusMiles: fuelRadius(Number(data.radiusMiles)),
    threshold: isFuelThreshold(data.threshold)
      ? data.threshold
      : DEFAULT_FUEL_HOME_SETTINGS.threshold,
    preferredGrade: data.preferredGrade === 'B7_STANDARD' ? 'B7_STANDARD' : 'E10',
  }
}

export function saveFuelHomeSettings(scope: Scope, settings: FuelHomeSettings) {
  return write(settingsKey(scope), settings)
}

function readPrice(value: unknown): Price | undefined {
  const raw = record(value)
  return isFuelPrice(raw.price) &&
    typeof raw.checkedAt === 'string' &&
    Number.isFinite(Date.parse(raw.checkedAt))
    ? { price: raw.price, checkedAt: raw.checkedAt }
    : undefined
}

export function readFuelComparison(scope: ComparisonScope): FuelComparison {
  const data = record(read(comparisonKey(scope)))
  const comparison: FuelComparison = {}
  for (const [grade] of FUEL_GRADES) {
    const saved = record(data[grade])
    const reviewed = readPrice(saved.reviewed)
    const latest = readPrice(saved.latest)
    const previous = readPrice(saved.previous)
    if (reviewed && latest && Date.parse(latest.checkedAt) >= Date.parse(reviewed.checkedAt)) {
      comparison[grade] = {
        reviewed,
        latest,
        previous:
          previous && Date.parse(previous.checkedAt) < Date.parse(latest.checkedAt)
            ? previous
            : undefined,
      }
    }
  }
  return comparison
}

export function observeFuelSummary(scope: ComparisonScope, summary: TownFuelSummary, now: number) {
  const comparison = readFuelComparison(scope)
  if (scope.townId !== summary.town.id || !freshFuelSummary(summary, now)) return comparison
  let changed = false
  for (const [grade] of FUEL_GRADES) {
    const price = summary.lowest[grade]
    if (!isFuelPrice(price)) continue
    const current = comparison[grade]
    if (current && Date.parse(summary.checkedAt) <= Date.parse(current.latest.checkedAt)) continue
    const latest = { price, checkedAt: summary.checkedAt }
    comparison[grade] = { reviewed: current?.reviewed ?? latest, latest, previous: current?.latest }
    changed = true
  }
  if (changed) write(comparisonKey(scope), comparison)
  return comparison
}

export function fuelChanges(comparison: FuelComparison, threshold: number): FuelChange[] {
  return FUEL_GRADES.flatMap(([grade]) => {
    const entry = comparison[grade]
    if (!entry) return []
    const { reviewed, latest } = entry
    const difference = Number((latest.price - reviewed.price).toFixed(8))
    return Math.abs(difference) >= threshold
      ? [{ grade, from: reviewed.price, to: latest.price, checkedAt: latest.checkedAt }]
      : []
  })
}

export function reviewFuelChanges(scope: ComparisonScope, changes: FuelChange[]) {
  const comparison = readFuelComparison(scope)
  for (const change of changes) {
    const entry = comparison[change.grade]
    // A newer observation from another tab can remain pending after this review.
    if (entry && Date.parse(change.checkedAt) > Date.parse(entry.reviewed.checkedAt)) {
      comparison[change.grade] = {
        ...entry,
        reviewed: { price: change.to, checkedAt: change.checkedAt },
      }
    }
  }
  return write(comparisonKey(scope), comparison) ? comparison : null
}

export function matchingFuelObservation(
  comparison: FuelComparison,
  summary: TownFuelSummary,
  grade: FuelGrade,
) {
  const entry = comparison[grade]
  return entry &&
    Date.parse(entry.latest.checkedAt) === Date.parse(summary.checkedAt) &&
    entry.latest.price === summary.lowest[grade]
    ? entry
    : undefined
}

export function fuelTrend(entry: ComparedGrade): FuelTrend | undefined {
  if (!entry.previous) return undefined
  const difference = Number((entry.latest.price - entry.previous.price).toFixed(8))
  return {
    direction: difference < 0 ? 'down' : difference > 0 ? 'up' : 'steady',
    difference: Math.abs(difference),
  }
}
