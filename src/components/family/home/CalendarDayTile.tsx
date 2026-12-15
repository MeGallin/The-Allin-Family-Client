import { useEffect, useState, type ReactNode } from 'react'
import { format, isWeekend } from 'date-fns'
import { Link, useSearchParams } from 'react-router'
import { ArrowUpRight, Plus } from 'lucide-react'
import { Icon } from '../../ui/Icon'
import {
  IndicatorStrip,
  type CalendarIndicator,
  type PendingCalendarIndicator,
} from '../../ui/IndicatorStrip'
import { Modal } from '../../ui/Modal'
import type { CalendarFuelData } from '../../../features/fuel-prices/useHomeFuel'
import { CalendarFuelButton, CalendarFuelDialog, CalendarFuelPending } from './CalendarFuel'
import { CalendarZodiac } from './CalendarZodiac'
import { dateInputValue, formatEventTime } from '../../../lib/dates'
import { calendarEventPath } from '../../../features/calendar/calendar-selection'
import './CalendarDayTile.css'

export type CalendarDayTileProps = {
  agenda?: boolean
  date: Date
  calendarHref: string
  isToday: boolean
  monthLabel?: string
  plans: readonly { id: string; title: string; startsAt: string; allDay: boolean; detail: string }[]
  plansUnavailable: boolean
  plansLoading?: boolean
  holidayTitle?: string
  forecast: ReactNode
  indicators: readonly CalendarIndicator[]
  fuel?: CalendarFuelData
  fuelBusy?: boolean
  pendingIndicators?: readonly PendingCalendarIndicator[]
}

/** Split glance presentation only. The parent supplies saved data and service indicators. */
export function CalendarDayTile({
  agenda = false,
  date,
  calendarHref,
  isToday,
  monthLabel,
  plans,
  plansUnavailable,
  plansLoading = false,
  holidayTitle,
  forecast,
  indicators,
  fuel,
  fuelBusy,
  pendingIndicators,
}: CalendarDayTileProps) {
  const weekend = isWeekend(date)
  const holiday =
    !!holidayTitle ||
    (!plansUnavailable &&
      plans.some((plan) => plan.allDay && plan.detail.startsWith('Bank holiday: ')))
  const [search, setSearch] = useSearchParams()
  const [showFuel, setShowFuel] = useState(false)
  const dayKey = dateInputValue(date)
  const showPlans = search.get('plans') === dayKey
  function closePlans() {
    setSearch(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('plans')
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }
  useEffect(() => {
    if (plansUnavailable && showPlans)
      setSearch(
        (current) => {
          const next = new URLSearchParams(current)
          next.delete('plans')
          return next
        },
        { replace: true, preventScrollReset: true },
      )
  }, [plansUnavailable, showPlans, setSearch])
  const dayLabel = format(date, 'EEEE d MMMM')
  const summary = plansLoading
    ? 'checking plans'
    : plansUnavailable
      ? 'plans unavailable'
      : plans.length
        ? `${plans.length} ${plans.length === 1 ? 'plan' : 'plans'}`
        : 'no plans'
  const label = `${dayLabel}${isToday ? ', today' : ''}${holidayTitle ? ', ' + holidayTitle : ''}: ${summary}`
  const planAction = plans.length > 1 ? 'View all' : 'View plan'
  const planSummary = (
    <>
      <span>
        <strong>
          {plansLoading
            ? 'Checking plans…'
            : plansUnavailable
              ? 'Check calendar'
              : (plans[0]?.title ?? 'No plans yet')}
        </strong>
        {!plansLoading && !plansUnavailable && plans.length > 0 && (
          <small>{plans.length > 1 ? `${plans.length} plans · ${planAction}` : planAction}</small>
        )}
      </span>
      <Icon icon={plans.length ? ArrowUpRight : Plus} />
    </>
  )
  return (
    <>
      <div
        className={
          'calendar-day-tile week-planner__day' +
          (!plansUnavailable && plans.length ? ' has-plans' : '') +
          (agenda ? ' calendar-day-tile--agenda' : '') +
          (isToday ? ' is-today' : '') +
          (weekend ? ' is-weekend' : '') +
          (holiday ? ' is-holiday' : '')
        }
      >
        <div className="calendar-day-tile__calendar week-planner__day-main">
          <Link
            to={calendarHref}
            className="calendar-day-tile__identity"
            aria-label={label + '. Add a plan.'}
            title={'Add a plan · ' + dayLabel}
            aria-current={isToday ? 'date' : undefined}
          >
            <strong>{format(date, 'd')}</strong>
            <span className="calendar-day-tile__date-copy">
              <span className="week-planner__day-label">
                {format(date, 'EEE')}
                {monthLabel && (
                  <span className="week-planner__month" aria-hidden="true">
                    {monthLabel}
                  </span>
                )}
              </span>
              {(isToday || weekend) && <small>{isToday ? 'Today' : 'Weekend'}</small>}
            </span>
          </Link>
          {!plansUnavailable && plans.length ? (
            <button
              type="button"
              className="button-quiet calendar-day-tile__plan has-plan"
              aria-label={
                agenda
                  ? `View ${summary} for ${dayLabel}`
                  : `${plans[0].title}. ${planAction}. ${summary} for ${dayLabel}`
              }
              onClick={() =>
                setSearch(
                  (current) => {
                    const next = new URLSearchParams(current)
                    next.set('plans', dayKey)
                    return next
                  },
                  { replace: true, preventScrollReset: true },
                )
              }
            >
              {agenda ? (
                <>
                  <span>{plans.length === 1 ? 'Plan details' : 'All plan details'}</span>
                  <Icon icon={ArrowUpRight} />
                </>
              ) : (
                planSummary
              )}
            </button>
          ) : (
            <Link
              className="calendar-day-tile__plan"
              to={plansUnavailable ? '/calendar' : calendarHref}
              aria-label={`${plansLoading || plansUnavailable ? 'Check calendar' : 'Make a plan'} for ${dayLabel}`}
            >
              {planSummary}
            </Link>
          )}
        </div>
        {agenda && !plansUnavailable && plans.length > 0 && (
          <ul className="calendar-day-tile__agenda">
            {plans.map((plan) => (
              <li key={plan.id}>
                <Link to={calendarEventPath(plan, dayKey)}>
                  <span>{plan.allDay ? 'All day' : formatEventTime(plan.startsAt)}</span>
                  <strong>{plan.title}</strong>
                  <Icon icon={ArrowUpRight} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="calendar-day-tile__forecast button-quiet-scope">{forecast}</div>
        <div className="calendar-day-tile__footer">
          <IndicatorStrip
            indicators={indicators}
            pending={pendingIndicators}
            dayLabel={dayLabel}
            quiet
            rail={{
              first: <CalendarZodiac date={date} />,
              last:
                isToday && fuel ? (
                  <CalendarFuelButton
                    fuel={fuel}
                    busy={fuelBusy}
                    onOpen={() => setShowFuel(true)}
                  />
                ) : isToday && fuelBusy ? (
                  <CalendarFuelPending />
                ) : undefined,
            }}
          />
        </div>
      </div>
      {showFuel && (
        <CalendarFuelDialog
          fuel={isToday ? fuel : undefined}
          busy={fuelBusy}
          onClose={() => setShowFuel(false)}
        />
      )}
      {showPlans && !plansUnavailable && (
        <Modal
          title={`Plans for ${format(date, 'EEEE d MMMM')}`}
          onClose={closePlans}
          scrollable
          className="calendar-day-plans"
        >
          <p className="note">
            {plans.length} {plans.length === 1 ? 'saved family plan' : 'saved family plans'} · Times
            shown in {Intl.DateTimeFormat().resolvedOptions().timeZone}.
          </p>
          <ul className="calendar-day-plans__list">
            {plans.map((plan) => (
              <li key={plan.id}>
                <span className="calendar-day-plans__time">
                  {plan.allDay ? 'All day' : formatEventTime(plan.startsAt)}
                </span>
                <h3>{plan.title}</h3>
                {plan.detail && <p>{plan.detail}</p>}
                <Link
                  to={calendarEventPath(plan, dayKey)}
                  aria-label={`Open ${plan.title} in calendar`}
                >
                  Open in calendar <Icon icon={ArrowUpRight} />
                </Link>
              </li>
            ))}
          </ul>
          <div className="calendar-day-plans__actions">
            <Link to={calendarHref} className="button-link">
              Add another plan
            </Link>
          </div>
        </Modal>
      )}
    </>
  )
}
