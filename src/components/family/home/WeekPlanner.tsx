import { addDays, format, isWeekend, startOfDay } from 'date-fns'
import { Link, useSearchParams } from 'react-router'
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react'
import { ArrowUpRight, CalendarDays, Cake, Minus, Plus } from 'lucide-react'
import { useCalendar } from '../../../features/calendar/useCalendar'
import { useNow } from '../../../hooks/useNow'
import { dateInputValue, eventDate, upcomingEvents } from '../../../lib/dates'
import { EventCountdown } from '../calendar/EventCountdown'
import { Icon } from '../../ui/Icon'
import { Panel } from '../../ui/Panel'
import { Spinner } from '../../ui/Spinner'
import { LoadingState } from '../../ui/LoadingState'
import { HomeDataError } from './HomeDataError'
import { useWeekContext } from '../../../features/week-context/useWeekContext'
import { DayWeather } from './DayWeather'
import { HorizontalScroll } from '../../ui/HorizontalScroll'
import { useFoodCalendarIndicatorStatus } from './CalendarFoodAlerts'
import { weatherCalendarIndicator } from './CalendarWeatherWarnings'
import { CalendarDayTile } from './CalendarDayTile'
import { holidayCalendarIndicator } from './calendar-day-indicators'
import type { CalendarIndicator, PendingCalendarIndicator } from '../../ui/IndicatorStrip'
import { useWeatherWarnings } from '../../../features/weather-warnings/useWeatherWarnings'
import { weatherWarningView } from '../../../features/weather-warnings/warning-view'
import { useTravel } from '../../../features/travel/useTravel'
import { prepareTravelView } from '../../../features/travel/travel-view'
import { travelCalendarIndicator } from './CalendarTravel'
import { calendarDayPlans } from './calendar-day-plans'
import { calendarEventPath } from '../../../features/calendar/calendar-selection'
import { useHomeOverview } from '../../../features/family/useHomeOverview'
import type { CalendarFuelData, FuelOverview } from '../../../features/fuel-prices/useHomeFuel'
import { HomeOverview } from '../HomeOverview'
import { CockatielMascot } from '../../mascot/CockatielMascot'
import './WeekPlanner.css'
import './WeekPlannerLayout.css'

export function WeekPlanner({
  diarySpotlight,
  fuel,
  calendarFuel,
  calendarFuelBusy,
}: {
  diarySpotlight?: ReactNode
  fuel?: FuelOverview
  calendarFuel?: CalendarFuelData
  calendarFuelBusy?: boolean
}) {
  const [search, setSearch] = useSearchParams()
  const rangeId = useId()
  const requestedDays = Number(search.get('days'))
  const dayCount =
    Number.isInteger(requestedDays) && requestedDays >= 4 && requestedDays <= 360
      ? requestedDays
      : 7
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [rangeDraft, setRangeDraft] = useState(() => String(dayCount))
  const [applying, startApplying] = useTransition()
  const applyInFlight = useRef(false)
  useEffect(() => setRangeDraft(String(dayCount)), [dayCount])
  useEffect(() => {
    if (!applying) applyInFlight.current = false
  }, [applying, dayCount])
  const proposedDays = Number(rangeDraft)
  const validRange =
    rangeDraft !== '' && Number.isInteger(proposedDays) && proposedDays >= 4 && proposedDays <= 360
  const rangeChanged = validRange && proposedDays !== dayCount
  const showRangeStatus = !validRange || applying
  const { events, loading, manuallyRefreshing, hasSnapshot, error, refresh } = useCalendar()
  const now = useNow()
  const context = useWeekContext()
  const food = useFoodCalendarIndicatorStatus()
  const warningFeed = useWeatherWarnings()
  const warningView = weatherWarningView(warningFeed.data, warningFeed.isError, now)
  const travelFeed = useTravel()
  const travelForDay = prepareTravelView(travelFeed.data, travelFeed.isError, now)
  const weather = context.data?.weather
  const today = startOfDay(now)
  const rangeEnd = addDays(today, dayCount - 1)
  const formatRange = (end: Date) =>
    `${format(today, today.getFullYear() === end.getFullYear() ? 'd MMM' : 'd MMM yyyy')} – ${format(end, 'd MMM yyyy')}`
  const stepRange = (step: number) => {
    if (applying || applyInFlight.current) return
    setRangeDraft((current) => {
      const value = Number(current)
      const base = current !== '' && Number.isInteger(value) ? value : dayCount
      return String(Math.min(360, Math.max(4, base + step)))
    })
  }
  const upcoming = upcomingEvents(events, now)
  const days = Array.from({ length: dayCount }, (_, index) => addDays(today, index))
  const visiblePlans = calendarDayPlans(events, now, dayCount)
  const overview = useHomeOverview({
    dayCount,
    visiblePlans: visiblePlans.length,
    upcomingPlans: upcoming.length,
    loading,
    hasSnapshot,
    error: !!error,
  })
  const plansByDay = new Map<string, typeof upcoming>()
  for (const event of visiblePlans) {
    const key = dateInputValue(eventDate(event))
    plansByDay.set(key, [...(plansByDay.get(key) ?? []), event])
  }
  const dayInRange = (key: string | null) => days.findIndex((day) => dateInputValue(day) === key)
  const requestedPlanIndex = dayInRange(search.get('plans'))
  const activeIndex =
    requestedPlanIndex >= 0 ? requestedPlanIndex : Math.max(0, dayInRange(selectedDay))
  const activeDay = days[activeIndex]
  const next = upcoming[0]
  // Annual events are the calendar's existing birthday/anniversary convention.
  const annual = upcoming.find((event) => event.annually && event.id !== next?.id)
  function selectedDayAgenda(day: Date, index: number) {
    const key = dateInputValue(day)
    const plans = plansByDay.get(key) ?? []
    const forecast = weather?.data?.find((entry) => entry.date === key)
    const holiday = context.data?.holidays.data?.find((entry) => entry.date === key)
    const warnings = warningView.warnings.filter(
      (warning) => warning.startsOn <= key && warning.endsOn >= key,
    )
    const warningIndicator = weatherCalendarIndicator({
      day: key,
      warnings,
      location: warningFeed.data?.location ?? '',
      updatedAt: warningFeed.data?.updatedAt ?? null,
      stale: warningView.stale,
    })
    const indicators: CalendarIndicator[] = []
    const pending: PendingCalendarIndicator[] = []
    const showWarningRefresh = index === 0 && !warningFeed.data && warningFeed.isFetching
    if (warningIndicator) {
      indicators.push(warningIndicator)
    } else if (showWarningRefresh) {
      pending.push({
        id: 'weather',
        label: 'Weather',
        status: 'Checking weather warnings',
      })
    }
    if (index === 0) {
      if (food.indicator) indicators.push(food.indicator)
      else if (food.refreshing)
        pending.push({ id: 'food', label: 'Food', status: 'Checking food alerts' })
    }
    const travelIndicator = travelCalendarIndicator(
      {
        day: key,
        ...travelForDay(key),
      },
      index === 0,
    )
    const showTravelRefresh = index === 0 && !travelFeed.data && travelFeed.isFetching
    if (travelIndicator) indicators.push(travelIndicator)
    else if (showTravelRefresh)
      pending.push({ id: 'travel', label: 'TfL', status: 'Checking TfL updates' })
    if (holiday)
      indicators.push(
        holidayCalendarIndicator(
          holiday.title,
          format(day, 'EEEE d MMMM'),
          context.data?.holidays.region ?? '',
        ),
      )
    return (
      <CalendarDayTile
        agenda
        key={key}
        date={day}
        calendarHref={`/calendar?compose=event&date=${key}`}
        isToday={index === 0}
        monthLabel={
          index === 0 || day.getDate() === 1
            ? format(day, day.getFullYear() === today.getFullYear() ? 'MMM' : 'MMM yy')
            : undefined
        }
        plans={plans}
        plansUnavailable={!!error && !hasSnapshot}
        plansLoading={loading}
        holidayTitle={holiday?.title}
        indicators={indicators}
        pendingIndicators={pending}
        fuel={index === 0 ? calendarFuel : undefined}
        fuelBusy={index === 0 && calendarFuelBusy}
        forecast={
          forecast && weather ? (
            <DayWeather
              day={forecast}
              location={weather.location}
              timeZone={weather.timeZone}
              updatedAt={weather.updatedAt}
              stale={
                weather.status === 'stale' ||
                context.isError ||
                (weather.updatedAt !== null && now - Date.parse(weather.updatedAt) > 1800000)
              }
            />
          ) : (
            <p className="calendar-day-tile__forecast-note">
              {index === 0 && !context.data && context.isFetching ? (
                <Spinner size="sm" label="Checking the forecast and bank holidays" />
              ) : context.isLoading ? (
                'Loading forecast…'
              ) : weather?.status === 'unconfigured' ? (
                'Weather off'
              ) : weather?.data?.length ? (
                'No forecast yet'
              ) : (
                'Forecast unavailable'
              )}
            </p>
          )
        }
      />
    )
  }
  return (
    <div className="home-diary content-surface">
      <Panel
        variant="plain"
        title="Days ahead"
        action={
          <Link to="/calendar">
            Open calendar <Icon icon={ArrowUpRight} />
          </Link>
        }
        className="week-planner"
      >
        <HomeDataError error={error} retry={refresh} busy={manuallyRefreshing} />
        <HorizontalScroll
          toolbarLayout="calendar"
          label="Week Ahead calendar"
          className="week-planner__scroll"
          toolbar={
            <form
              className="week-planner__range"
              aria-busy={applying}
              onSubmit={(event) => {
                event.preventDefault()
                if (!rangeChanged || applying || applyInFlight.current) return
                applyInFlight.current = true
                startApplying(() =>
                  setSearch(
                    (current) => {
                      const next = new URLSearchParams(current)
                      next.set('days', String(proposedDays))
                      return next
                    },
                    { replace: true },
                  ),
                )
              }}
            >
              <div className="week-planner__range-caption" role="status">
                <p className="week-planner__range-current">
                  <span className="week-planner__range-label">
                    {rangeChanged ? 'Preview range' : 'Calendar window'}
                  </span>
                  <strong>
                    {formatRange(rangeChanged ? addDays(today, proposedDays - 1) : rangeEnd)}
                  </strong>
                </p>
              </div>
              <div className="week-planner__stepper">
                <label htmlFor={rangeId} className="sr-only">
                  day view — number of days in calendar range (4 to 360)
                </label>
                <button
                  type="button"
                  className="icon-button secondary week-planner__step"
                  aria-label="Show one fewer day"
                  disabled={applying || (validRange && proposedDays <= 4)}
                  onClick={() => stepRange(-1)}
                >
                  <Icon icon={Minus} />
                </button>
                <div className="week-planner__day-count">
                  <input
                    id={rangeId}
                    name="days"
                    type="number"
                    inputMode="numeric"
                    min="4"
                    max="360"
                    step="1"
                    required
                    value={rangeDraft}
                    disabled={applying}
                    aria-describedby={
                      rangeId + '-hint' + (showRangeStatus ? ' ' + rangeId + '-status' : '')
                    }
                    aria-invalid={!validRange}
                    onChange={(event) => {
                      setRangeDraft(event.target.value)
                    }}
                  />
                  <span className="week-planner__day-count-caption" aria-hidden="true">
                    day view
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-button secondary week-planner__step"
                  aria-label="Show one more day"
                  disabled={applying || (validRange && proposedDays >= 360)}
                  onClick={() => stepRange(1)}
                >
                  <Icon icon={Plus} />
                </button>
              </div>
              <button
                type="submit"
                className={'week-planner__apply' + (rangeChanged ? '' : ' secondary')}
                aria-label={rangeChanged ? `Apply ${proposedDays} days` : 'Apply days'}
                disabled={!rangeChanged || applying}
                title="Apply day range"
              >
                Apply
              </button>
              <span id={rangeId + '-hint'} className="sr-only">
                Apply a whole number from 4 to 360 to update the displayed calendar.
              </span>
            </form>
          }
          toolbarStatus={
            showRangeStatus && (
              <div id={rangeId + '-status'} className="week-planner__range-status" role="status">
                <p className={!validRange ? 'week-planner__range-error' : undefined}>
                  {!validRange ? 'Enter a whole number from 4 to 360.' : 'Applying…'}
                </p>
              </div>
            )
          }
        >
          <ol className="week-planner__days" aria-label={`Next ${dayCount} days`}>
            {days.map((day, index) => {
              const key = dateInputValue(day)
              const count = plansByDay.get(key)?.length ?? 0
              const holiday = context.data?.holidays.data?.find((entry) => entry.date === key)
              return (
                <li key={key}>
                  <button
                    type="button"
                    className="week-planner__date-button"
                    aria-pressed={index === activeIndex}
                    aria-current={index === 0 ? 'date' : undefined}
                    aria-controls={rangeId + '-agenda'}
                    aria-label={`${format(day, 'EEEE d MMMM yyyy')}${holiday ? ', ' + holiday.title : ''}${count ? ', ' + count + (count === 1 ? ' plan' : ' plans') : ''}`}
                    data-weekend={isWeekend(day) || undefined}
                    data-holiday={!!holiday || undefined}
                    onClick={() => setSelectedDay(key)}
                  >
                    <span>{format(day, 'EEE')}</span>
                    <strong>{format(day, 'd')}</strong>
                    <span>{format(day, 'MMM')}</span>
                    {count > 0 && <span className="week-planner__date-dot" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ol>
        </HorizontalScroll>
        <section
          id={rangeId + '-agenda'}
          className="week-planner__agenda"
          aria-labelledby={rangeId + '-agenda-title'}
        >
          <div className="week-planner__agenda-heading">
            <h3 id={rangeId + '-agenda-title'} aria-live="polite">
              {activeIndex === 0 ? 'Today' : format(activeDay, 'EEEE d MMMM')}
            </h3>
            {activeIndex === 0 && <CockatielMascot className="week-planner__mascot" />}
          </div>
          {selectedDayAgenda(activeDay, activeIndex)}
        </section>
        {!warningFeed.isLoading && (warningView.unavailable || warningView.stale) && (
          <p className="weather-warnings-status" role="status">
            Weather warning updates are {warningView.unavailable ? 'unavailable' : 'delayed'}.{' '}
            <a
              href="https://www.metoffice.gov.uk/weather/warnings-and-advice/uk-warnings"
              target="_blank"
              rel="noopener noreferrer"
            >
              Check the Met Office<span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        )}
        {travelFeed.isError && !travelFeed.data && (
          <p className="weather-warnings-status" role="status">
            TfL updates are unavailable.{' '}
            <a
              href="https://tfl.gov.uk/tube-dlr-overground/status/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Check TfL<span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        )}
        <HomeOverview entries={overview} fuel={fuel} />
      </Panel>
      <aside className="home-diary__next" aria-labelledby={rangeId + '-next'}>
        <h2 id={rangeId + '-next'}>Next in your diary</h2>
        {loading ? (
          <LoadingState label="Loading family plans…" />
        ) : error && !hasSnapshot ? (
          <p className="home-diary__unavailable">Open the calendar to check upcoming dates.</p>
        ) : (
          <>
            {next ? (
              <Link className="week-planner__next" to={calendarEventPath(next)}>
                <span className="week-planner__date" aria-hidden="true">
                  <strong>{format(eventDate(next), 'd')}</strong>
                  <span>{format(eventDate(next), 'MMM')}</span>
                </span>
                <span className="week-planner__copy">
                  <small>Next on the calendar</small>
                  <strong>{next.title}</strong>
                  <span>
                    {format(eventDate(next), 'EEEE, d MMMM')} ·{' '}
                    {next.allDay ? 'All day' : format(eventDate(next), 'HH:mm')}
                  </span>
                  <EventCountdown event={next} />
                </span>
                <Icon icon={ArrowUpRight} />
              </Link>
            ) : (
              <div className="week-planner__quiet">
                <Icon icon={CalendarDays} />
                <div>
                  <strong>A little breathing room.</strong>
                  <p>No upcoming plans. Open the calendar to plan something together.</p>
                </div>
              </div>
            )}
            {annual && (
              <Link className="week-planner__annual" to={calendarEventPath(annual)}>
                <Icon icon={Cake} />
                <span>
                  <small>Another date to remember</small>
                  <strong>{annual.title}</strong>
                  <span>
                    {format(eventDate(annual), 'd MMMM')} · <EventCountdown event={annual} />
                  </span>
                </span>
                <Icon icon={ArrowUpRight} />
              </Link>
            )}
          </>
        )}
        {diarySpotlight}
      </aside>
    </div>
  )
}
