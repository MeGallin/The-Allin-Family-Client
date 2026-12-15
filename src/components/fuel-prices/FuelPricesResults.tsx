import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type {
  FuelGrade,
  FuelPrices,
  FuelStation,
  FuelStationPrice,
} from '../../services/fuel-prices-api'
import { FUEL_GRADES } from '../../features/fuel-prices/home-fuel'
import { FriendlyTime } from '../ui/FriendlyTime'

export type FuelSort = 'nearest' | 'cheapest'

export const FUEL_SORTS = [
  ['nearest', 'Nearest first'],
  ['cheapest', 'Cheapest first'],
] as const

const PRICE_FORMAT = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const COST_FORMAT = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })
const MIN_LITRES = 0.1
const MAX_LITRES = 1000

function compareStations(stations: FuelStation[], fuel: FuelGrade, sort: FuelSort) {
  const available = stations.flatMap((station) => {
    const price = station.prices[fuel]
    return price ? [{ station, price: price.pencePerLitre }] : []
  })
  if (!available.length) return null

  let lowest = Infinity
  let highest = -Infinity
  let total = 0
  for (const { price } of available) {
    lowest = Math.min(lowest, price)
    highest = Math.max(highest, price)
    total += price
  }
  available.sort((left, right) => {
    const distance = left.station.distanceMiles - right.station.distanceMiles
    const price = left.price - right.price
    return (
      (sort === 'nearest' ? distance || price : price || distance) ||
      left.station.name.localeCompare(right.station.name, 'en-GB') ||
      left.station.id.localeCompare(right.station.id, 'en-GB')
    )
  })
  return { available, lowest, mean: Number((total / available.length).toFixed(10)), highest }
}

function PriceCell({
  label,
  price,
  selected,
  litres,
}: {
  label: string
  price?: FuelStationPrice
  selected: boolean
  litres: number
}) {
  return (
    <div className="fuel-prices__price" data-selected={selected || undefined}>
      <span className="note">
        {label}
        {selected && <span className="sr-only"> (selected)</span>}
      </span>
      {price ? (
        <>
          <strong>
            {PRICE_FORMAT.format(price.pencePerLitre)} <small>p/litre</small>
          </strong>
          <p className="note">
            Price effective <FriendlyTime value={price.effectiveAt} showExact />
          </p>
          {litres > 0 && (
            <p className="note">
              {litres} L estimate · {COST_FORMAT.format((price.pencePerLitre * litres) / 100)}
            </p>
          )}
        </>
      ) : (
        <p className="note">Price unavailable</p>
      )}
    </div>
  )
}

export function FuelPricesResults({
  result,
  stale,
  fuel,
  radiusMiles,
  sort,
  visibleCount,
  onShowMore,
}: {
  result: FuelPrices
  stale: boolean
  fuel: FuelGrade
  radiusMiles: number
  sort: FuelSort
  visibleCount: number
  onShowMore: () => void
}) {
  const comparison = useMemo(
    () => compareStations(result.data, fuel, sort),
    [result.data, fuel, sort],
  )
  const stationList = useRef<HTMLOListElement>(null)
  const nextStation = useRef<number | null>(null)
  useEffect(() => {
    if (nextStation.current === null) return
    stationList.current?.children.item(nextStation.current)?.querySelector('h3')?.focus()
    nextStation.current = null
  }, [visibleCount])
  const litresErrorId = useId()
  const [litres, setLitres] = useState('')
  const [estimateOpen, setEstimateOpen] = useState(false)
  const amount = Number(litres)
  const validAmount = Number.isFinite(amount) && amount >= MIN_LITRES && amount <= MAX_LITRES
  const invalidAmount = litres !== '' && !validAmount
  return (
    <section className="fuel-prices__comparison" aria-label="Fuel search results">
      <p className="note">
        {stale ? 'Saved prices · Last national feed check ' : 'National feed checked '}
        <FriendlyTime value={result.checkedAt} showExact />
      </p>
      {stale && <p className="note">These saved prices may be out of date.</p>}
      {comparison ? (
        <>
          <dl
            className="fuel-prices__stats"
            aria-label={fuel === 'E10' ? 'E10 price range' : 'B7 price range'}
          >
            {(
              [
                ['Lowest', comparison.lowest],
                ['Mean', comparison.mean],
                ['Highest', comparison.highest],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {PRICE_FORMAT.format(value)} <small>p/litre</small>
                </dd>
              </div>
            ))}
          </dl>
          <p className="note">
            Across {comparison.available.length} {fuel === 'E10' ? 'E10' : 'B7'}{' '}
            {comparison.available.length === 1 ? 'price' : 'prices'} within {radiusMiles}{' '}
            {radiusMiles === 1 ? 'mile' : 'miles'}.
          </p>
          <div className="fuel-prices__results-layout">
            <details
              className="fuel-prices__estimate"
              onToggle={(event) => setEstimateOpen(event.currentTarget.open)}
            >
              <summary>Estimate fill cost</summary>
              <label>
                Litres
                <input
                  type="number"
                  inputMode="decimal"
                  min={MIN_LITRES}
                  max={MAX_LITRES}
                  step="any"
                  value={litres}
                  onChange={(event) => setLitres(event.target.value)}
                  aria-invalid={invalidAmount || undefined}
                  aria-describedby={invalidAmount ? litresErrorId : undefined}
                />
              </label>
              {invalidAmount && (
                <p className="note" id={litresErrorId}>
                  Enter an amount between {MIN_LITRES} and {MAX_LITRES} litres.
                </p>
              )}
            </details>
            <section className="fuel-prices__station-list" aria-label="Nearby stations">
              <p className="note" aria-live="polite">
                Showing {Math.min(visibleCount, comparison.available.length)} of{' '}
                {comparison.available.length}{' '}
                {comparison.available.length === 1 ? 'station' : 'stations'}
              </p>
              <ol className="fuel-prices__results" role="list" ref={stationList}>
                {comparison.available.slice(0, visibleCount).map(({ station }) => (
                  <li key={station.id}>
                    <div className="fuel-prices__station">
                      <div>
                        <h3 tabIndex={-1}>{station.name}</h3>
                        <p className="note">
                          {station.postcode} · {PRICE_FORMAT.format(station.distanceMiles)} mi
                        </p>
                      </div>
                      <a
                        className="fuel-prices__directions"
                        href={
                          'https://www.google.com/maps/dir/?api=1&destination=' +
                          encodeURIComponent(station.postcode)
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Directions <span aria-hidden="true">↗</span>
                        <span className="sr-only"> to {station.name} (opens in a new tab)</span>
                      </a>
                    </div>
                    <div className="fuel-prices__pair">
                      {FUEL_GRADES.map(([grade, label]) => (
                        <PriceCell
                          key={grade}
                          label={label}
                          price={station.prices[grade]}
                          selected={grade === fuel}
                          litres={estimateOpen && validAmount ? amount : 0}
                        />
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
              {visibleCount < comparison.available.length && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    nextStation.current = visibleCount
                    onShowMore()
                  }}
                >
                  Show more stations
                </button>
              )}
            </section>
          </div>
        </>
      ) : (
        <p>
          No matching stations within {radiusMiles} straight-line{' '}
          {radiusMiles === 1 ? 'mile' : 'miles'}. Try a wider radius, another postcode or fuel.
        </p>
      )}
    </section>
  )
}
