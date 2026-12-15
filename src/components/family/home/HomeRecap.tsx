import { BusyButtonContent } from '../../ui/BusyButtonContent'
import { useManualRefresh } from '../../../hooks/useManualRefresh'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Bell, ChevronDown } from 'lucide-react'
import { homeRecapApi, type HomeRecapItem } from '../../../services/home-recap-query'
import { shoppingError } from '../../../services/shopping-query'
import { builtinWidgetPath } from '../../../features/widgets/builtin-widgets'
import { calendarEventPath } from '../../../features/calendar/calendar-selection'
import { fuelPriceLabel, fuelWidgetPath } from '../../../features/fuel-prices/home-fuel'
import type { FuelRecap } from '../../../features/fuel-prices/useHomeFuel'
import { useOnline } from '../../../hooks/useOnline'
import { Icon } from '../../ui/Icon'
import { FriendlyTime } from '../../ui/FriendlyTime'
import './HomeRecap.css'

function sourcePath(item: HomeRecapItem) {
  if (item.source === 'calendar')
    return item.startsAt
      ? calendarEventPath({ id: item.recordId, startsAt: item.startsAt, allDay: !!item.allDay })
      : '/calendar'
  return builtinWidgetPath('shopping', 'show=all')
}

export function HomeRecap({ ownerId, fuel }: { ownerId: number; fuel?: FuelRecap }) {
  const online = useOnline()
  const [expanded, setExpanded] = useState(false)
  const [reviewRetryRequested, setReviewRetryRequested] = useState(false)
  const [fuelReviewFailed, setFuelReviewFailed] = useState(false)
  const disclosureId = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const query = homeRecapApi.useGetHomeRecapQuery(ownerId, {
    pollingInterval: 30_000,
    skipPollingIfUnfocused: true,
    refetchOnMountOrArgChange: true,
  })
  const [review, mutation] = homeRecapApi.useReviewHomeRecapMutation()
  const refresh = useManualRefresh(
    async () => {
      await query.refetch()
    },
    !online || mutation.isLoading,
    triggerRef,
  )
  const retrying = refresh.refreshingFrom === 'retry'
  const loading = online && !query.currentData && query.isFetching && !retrying
  const returnFocus = useRef<HTMLElement | null>(null)
  const items = query.currentData?.items ?? []
  const fetchError = shoppingError(query.error)?.message
  const reviewError = shoppingError(mutation.error)?.message
  const retryingReview = mutation.isLoading && reviewRetryRequested
  const markingReviewed = mutation.isLoading && !reviewRetryRequested
  const error = fetchError ?? reviewError
  useEffect(() => {
    if (returnFocus.current && !returnFocus.current.isConnected) {
      triggerRef.current?.focus()
      returnFocus.current = null
    }
  }, [items.length, reviewError, retryingReview])
  useEffect(() => {
    if (!expanded) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        returnFocus.current = null
        setExpanded(false)
      }
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && rootRef.current?.contains(document.activeElement)) {
        event.preventDefault()
        setExpanded(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded])
  const fuelCount = fuel?.changes.length ?? 0
  const total = items.length + fuelCount
  const caughtUp = online && !query.isLoading && !!query.currentData && !total && !error
  const calendarCount = items.filter((item) => item.source === 'calendar').length
  const status = total
    ? `${total} new ${total === 1 ? 'update' : 'updates'}${reviewError ? ' · Couldn’t mark reviewed' : fetchError ? ' · Couldn’t refresh' : !online ? ' · Offline' : ''}`
    : reviewError
      ? 'Couldn’t mark reviewed'
      : fetchError
        ? 'Couldn’t check updates'
        : !online
          ? 'Offline'
          : query.isLoading || !query.currentData
            ? 'Checking updates…'
            : 'No new updates'
  return (
    <section
      ref={rootRef}
      className="home-recap"
      aria-label="Since your last visit"
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          setExpanded(false)
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={'home-recap__tag' + (total ? ' home-recap__tag--new' : '')}
        aria-expanded={expanded}
        aria-label={`Since your last visit · ${status}`}
        aria-busy={loading || undefined}
        aria-controls={disclosureId}
        onClick={() => setExpanded((current) => !current)}
      >
        <Icon icon={Bell} />
        <span className="home-recap__tag-label">
          <span className="home-recap__status">{status}</span>
          <span className={total || caughtUp ? 'home-recap__context' : 'sr-only'}>
            since your last visit
          </span>
        </span>
        <Icon icon={ChevronDown} className="home-recap__chevron" />
      </button>
      <div
        id={disclosureId}
        className={'home-recap__disclosure' + (expanded ? ' home-recap__disclosure--open' : '')}
        inert={!expanded}
        aria-hidden={!expanded}
      >
        <div className="home-recap__clip">
          <div
            className={
              'content-surface home-recap__details' +
              (caughtUp ? ' home-recap__details--caught-up' : '')
            }
          >
            {loading && <p className="note">Checking family updates…</p>}
            {(fetchError || retrying) && (
              <div role="alert" className="home-recap__error">
                {fetchError && <p>{fetchError}</p>}
                <button
                  type="button"
                  className="secondary"
                  disabled={!online || mutation.isLoading}
                  aria-disabled={retrying || undefined}
                  aria-busy={retrying || undefined}
                  onClick={(event) => void refresh.refreshFrom('retry', event.currentTarget)}
                >
                  <BusyButtonContent busy={retrying} busyLabel="Checking…">
                    Try again
                  </BusyButtonContent>
                </button>
              </div>
            )}
            {(reviewError || retryingReview) && (
              <div role="alert" className="home-recap__error">
                {reviewError && <p>Couldn’t mark these updates reviewed. {reviewError}</p>}
                {mutation.originalArgs && (
                  <button
                    type="button"
                    className="secondary"
                    aria-busy={retryingReview || undefined}
                    aria-disabled={retryingReview || undefined}
                    disabled={!online || markingReviewed}
                    onBlur={() => {
                      returnFocus.current = null
                    }}
                    onClick={async (event) => {
                      if (reviewRetryRequested || !mutation.originalArgs) return
                      returnFocus.current =
                        document.activeElement === event.currentTarget ? event.currentTarget : null
                      setReviewRetryRequested(true)
                      try {
                        await review(mutation.originalArgs)
                      } finally {
                        setReviewRetryRequested(false)
                      }
                    }}
                  >
                    <BusyButtonContent busy={retryingReview} busyLabel="Marking reviewed…">
                      Try marking reviewed again
                    </BusyButtonContent>
                  </button>
                )}
              </div>
            )}
            {!online && (
              <p className="note">You’re offline. Reconnect to check and review updates.</p>
            )}
            {caughtUp && (
              <p className="home-recap__caught-up">No new calendar or shopping updates.</p>
            )}
            {fuel && !!fuelCount && (
              <>
                <p className="home-recap__categories">Fuel prices · Personal</p>
                <ol className="home-recap__list">
                  {fuel.changes.map((change) => (
                    <li key={change.grade}>
                      <span className="home-recap__meta">
                        {fuel.townLabel} · <FriendlyTime value={change.checkedAt} />
                      </span>
                      <p>
                        Lowest {change.grade === 'E10' ? 'E10' : 'B7'}{' '}
                        {change.to > change.from ? 'rose' : 'fell'} from{' '}
                        {fuelPriceLabel(change.from)} to {fuelPriceLabel(change.to)}p/L.
                      </p>
                      <Link to={fuelWidgetPath(fuel.widgetId, change.grade)}>Open Fuel Prices</Link>
                    </li>
                  ))}
                </ol>
                <div className="home-recap__actions">
                  <button
                    type="button"
                    className="secondary"
                    onClick={(event) => {
                      const saved = fuel.review()
                      setFuelReviewFailed(!saved)
                      if (saved && document.activeElement === event.currentTarget)
                        triggerRef.current?.focus()
                    }}
                  >
                    Mark fuel reviewed
                  </button>
                  <span className="home-recap__hint">Reviewed on this browser.</span>
                  {fuelReviewFailed && (
                    <p role="alert">Couldn’t save your fuel review. Try again.</p>
                  )}
                </div>
              </>
            )}
            {!!items.length && (
              <>
                <p className="home-recap__categories">
                  Calendar {calendarCount} · Shopping {items.length - calendarCount}
                </p>
                <p className="home-recap__hint">
                  Latest change per item from other family members.
                </p>
                <ol className="home-recap__list">
                  {items.map((item) => (
                    <li key={item.id}>
                      <span className="home-recap__meta">
                        {item.source === 'calendar' ? 'Calendar' : 'Shopping'} ·{' '}
                        <strong>{item.actor}</strong> · <FriendlyTime value={item.occurredAt} />
                      </span>
                      <p>
                        {item.change} “{item.title}”
                      </p>
                      <Link to={sourcePath(item)}>
                        {item.source === 'calendar' ? 'Open calendar' : 'Open shopping list'}
                      </Link>
                    </li>
                  ))}
                </ol>
                <div className="home-recap__actions">
                  <button
                    type="button"
                    className="secondary"
                    aria-busy={markingReviewed || undefined}
                    disabled={!online || mutation.isLoading || query.isFetching || !!query.error}
                    onBlur={() => {
                      returnFocus.current = null
                    }}
                    onClick={(event) => {
                      returnFocus.current =
                        document.activeElement === event.currentTarget ? event.currentTarget : null
                      if (query.currentData) void review({ throughId: query.currentData.throughId })
                    }}
                  >
                    <BusyButtonContent busy={markingReviewed} busyLabel="Marking reviewed…">
                      Mark reviewed
                    </BusyButtonContent>
                  </button>
                  <span className="home-recap__hint">
                    Opening Home or a source keeps these updates here.
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
