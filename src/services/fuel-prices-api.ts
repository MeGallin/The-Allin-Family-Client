import { writeRequest } from './write-request'
import { withRequestTimeout } from './request-timeout'

export type FuelGrade = 'E10' | 'B7_STANDARD'
export type FuelStationPrice = {
  pencePerLitre: number
  effectiveAt: string
}
export type FuelStation = {
  id: string
  name: string
  postcode: string
  distanceMiles: number
  prices: Partial<Record<FuelGrade, FuelStationPrice>>
}
export type FuelPrices = {
  checkedAt: string
  stale: boolean
  data: FuelStation[]
}

export type FuelTown = { id: number; label: string }

export type TownFuelPrices = FuelPrices & { town: FuelTown }
export type TownFuelSummary = Pick<FuelPrices, 'checkedAt' | 'stale'> & {
  town: FuelTown
  lowest: Record<FuelGrade, number | null>
}

function requestFuelPrices<T>(body: object, signal: AbortSignal) {
  return withRequestTimeout(
    (boundedSignal) => writeRequest<T>('/fuel-prices', body, boundedSignal),
    signal,
    20_000,
    'The search took too long. Please try again.',
  )
}

export function searchFuelPrices(
  postcode: string,
  fuel: FuelGrade,
  radiusMiles: number,
  signal: AbortSignal,
) {
  return requestFuelPrices<FuelPrices>({ postcode, fuel, radiusMiles }, signal)
}

export function searchTownFuelPrices(fuel: FuelGrade, radiusMiles: number, signal: AbortSignal) {
  return requestFuelPrices<TownFuelPrices>({ useWeatherTown: true, fuel, radiusMiles }, signal)
}

export function getTownFuelSummary(radiusMiles: number, signal: AbortSignal) {
  return requestFuelPrices<TownFuelSummary>(
    { useWeatherTown: true, fuel: 'both', radiusMiles },
    signal,
  )
}
