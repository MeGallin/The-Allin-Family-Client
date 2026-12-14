import { Link } from 'react-router'
import {
  FUEL_GRADES,
  fuelPriceLabel,
  fuelWidgetPath,
  type FuelTrend,
} from '../../../features/fuel-prices/home-fuel'
import type { CalendarFuelData } from '../../../features/fuel-prices/useHomeFuel'
import { FriendlyTime } from '../../ui/FriendlyTime'
import { Spinner } from '../../ui/Spinner'
import { Modal } from '../../ui/Modal'
import { HomeOverviewGlyph } from '../HomeOverviewGlyph'
import './CalendarFuel.css'

const DIRECTIONS = { down: '↓', up: '↑', steady: '→' }

function movementLabel(trend?: FuelTrend) {
  if (!trend) return 'First reading'
  if (trend.direction === 'steady') return 'Unchanged'
  return (trend.direction === 'down' ? 'Down ' : 'Up ') + fuelPriceLabel(trend.difference) + 'p/L'
}

export function CalendarFuelButton({
  fuel,
  busy = false,
  onOpen,
}: {
  fuel: CalendarFuelData
  busy?: boolean
  onOpen: () => void
}) {
  const reading = fuel.prices[fuel.grade]
  if (!reading) return null
  const grade = fuel.grade === 'E10' ? 'E10 petrol' : 'B7 diesel'
  const price = fuelPriceLabel(reading.price)
  const status = fuel.stale ? 'Saved price' : movementLabel(reading.trend)
  return (
    <button
      type="button"
      className="button-quiet calendar-fuel"
      data-saved={fuel.stale || undefined}
      aria-haspopup="dialog"
      aria-busy={busy || undefined}
      aria-label={`Fuel Prices · ${grade} ${price} pence per litre · ${status}${busy ? ' · Refreshing' : ''}`}
      onClick={onOpen}
    >
      {busy ? <CalendarFuelPending decorative /> : <HomeOverviewGlyph kind="fuel" />}
      <span>{price}p</span>
      {reading.trend && !fuel.stale && (
        <span
          className="calendar-fuel__trend"
          data-trend={reading.trend.direction}
          aria-hidden="true"
        >
          {DIRECTIONS[reading.trend.direction]}
        </span>
      )}
    </button>
  )
}

export function CalendarFuelPending({ decorative = false }: { decorative?: boolean }) {
  const glyph = (
    <span className="home-overview__glyph">
      <Spinner size="md" label={decorative ? undefined : 'Checking fuel prices'} />
    </span>
  )
  return decorative ? glyph : <span className="calendar-fuel--placeholder">{glyph}</span>
}

export function CalendarFuelDialog({
  fuel,
  busy,
  onClose,
}: {
  fuel?: CalendarFuelData
  busy?: boolean
  onClose: () => void
}) {
  return (
    <Modal title="Local fuel prices" onClose={onClose} className="calendar-fuel-dialog" scrollable>
      {fuel ? (
        <>
          <p className="note">
            {fuel.townLabel} · {fuel.radiusMiles} {fuel.radiusMiles === 1 ? 'mile' : 'miles'} ·{' '}
            {fuel.stale ? 'Saved prices · Feed checked ' : 'Feed checked '}
            <FriendlyTime value={fuel.checkedAt} showExact />
            {busy && (
              <>
                {' '}
                <Spinner size="xs" label="Refreshing fuel prices" />
              </>
            )}
          </p>
          <dl className="calendar-fuel-dialog__prices">
            {FUEL_GRADES.map(([grade, label]) => {
              const reading = fuel.prices[grade]
              return (
                <div key={grade}>
                  <dt>{label}</dt>
                  <dd>
                    {reading ? (
                      <>
                        <strong>{fuelPriceLabel(reading.price)}p/L</strong>
                        {!fuel.stale && (
                          <span
                            className="calendar-fuel__trend"
                            data-trend={reading.trend?.direction}
                          >
                            {movementLabel(reading.trend)}
                          </span>
                        )}
                      </>
                    ) : (
                      'Price unavailable'
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
          <Link to={fuelWidgetPath(fuel.widgetId, fuel.grade)} className="button-link">
            Open Fuel Prices
          </Link>
        </>
      ) : (
        <p className="note">
          These prices are no longer available. Close this dialog to return to the calendar.
        </p>
      )}
    </Modal>
  )
}
