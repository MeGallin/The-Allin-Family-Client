import { PollTimeRemaining } from './polls/PollTimeRemaining'
import { Link } from 'react-router'
import type { FuelOverview } from '../../features/fuel-prices/useHomeFuel'
import type { HomeOverviewEntry } from '../../features/family/useHomeOverview'
import { Spinner } from '../ui/Spinner'
import { HomeOverviewGlyph } from './HomeOverviewGlyph'
import './HomeOverview.css'
/** Reusable summary presentation; callers supply data and source destinations. */
export function HomeOverview({
  entries,
  fuel,
}: {
  entries: HomeOverviewEntry[]
  fuel?: FuelOverview
}) {
  return (
    <nav
      id="family-overview"
      tabIndex={-1}
      className="home-overview"
      aria-label="Family at a glance"
    >
      <p className="home-overview__heading">Family at a glance</p>
      <ul className="home-overview__list">
        {entries.map((entry) => (
          <li key={entry.kind}>
            <Link
              to={entry.to}
              className="home-overview__item"
              aria-busy={!!entry.refreshing || entry.status === 'Loading…'}
            >
              {entry.refreshing ? (
                <span className="home-overview__glyph">
                  <Spinner size="md" label={'Checking ' + entry.label} />
                </span>
              ) : (
                <HomeOverviewGlyph kind={entry.kind} />
              )}
              <span className="home-overview__copy">
                <span className="home-overview__headline">
                  <strong className="home-overview__value">{entry.count ?? '—'}</strong>
                  <span className="home-overview__label">{entry.label}</span>
                  {entry.live && <span className="home-overview__live" aria-hidden="true" />}
                </span>
                {entry.detail && <span className="home-overview__detail">{entry.detail}</span>}
                {entry.deadline && (
                  <span className="home-overview__detail">
                    Next closes: <PollTimeRemaining value={entry.deadline} />
                  </span>
                )}
                {entry.status && <span className="home-overview__status">{entry.status}</span>}
              </span>
            </Link>
          </li>
        ))}
        {fuel && (
          <li>
            <Link
              to={fuel.to}
              className="home-overview__item home-overview__item--personal"
              aria-busy={fuel.refreshing || undefined}
            >
              {fuel.refreshing ? (
                <span className="home-overview__glyph">
                  <Spinner size="md" label="Checking local fuel prices" />
                </span>
              ) : (
                <HomeOverviewGlyph kind="fuel" />
              )}
              <span className="home-overview__copy">
                <span className="home-overview__label">Fuel Prices · Personal</span>
                {fuel.detail && <span className="home-overview__detail">{fuel.detail}</span>}
                {fuel.status && <span className="home-overview__status">{fuel.status}</span>}
              </span>
            </Link>
          </li>
        )}
      </ul>
    </nav>
  )
}
