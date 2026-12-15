import { useId, useState } from 'react'
import { addMonths, eachDayOfInterval, endOfMonth, setDate, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { calendarView, type CalendarSort } from '../../../features/calendar/calendar-view'
import type { FamilyEvent } from '../../../features/calendar/types'
import { useCollectionWindow } from '../../../hooks/useCollectionWindow'
import { dateInputValue, eventDate, upcomingEvents } from '../../../lib/dates'
import { CollectionMore } from '../../ui/CollectionMore'
import { Icon } from '../../ui/Icon'
import { Panel } from '../../ui/Panel'
import { EventList } from './EventList'
import './CalendarMonth.css'

const monthFormat = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const dayFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' })
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function CalendarMonth({
  events,
  now,
  query,
  sort,
  disabled,
  onEdit,
}: {
  events: FamilyEvent[]
  now: number
  query: string
  sort: CalendarSort
  disabled: boolean
  onEdit: (event: FamilyEvent) => void
}) {
  const id = useId()
  const [{ month: start, preferredDay }, setCalendar] = useState(() => ({
    month: startOfMonth(now),
    preferredDay: new Date(now).getDate(),
  }))
  const end = endOfMonth(start)
  const selection = setDate(start, Math.min(preferredDay, end.getDate()))
  const selectedDay = dateInputValue(selection)
  const today = dateInputValue(new Date(now))
  const monthEvents = upcomingEvents(events, start.getTime()).filter(
    (event) => eventDate(event) <= end,
  )
  const byDay = new Map<string, FamilyEvent[]>()
  for (const event of calendarView(monthEvents, query, sort)) {
    const key = dateInputValue(eventDate(event))
    const day = byDay.get(key)
    if (day) day.push(event)
    else byDay.set(key, [event])
  }
  const collection = useCollectionWindow(byDay.get(selectedDay) ?? [], {
    viewKey: selectedDay + ':' + query + ':' + sort,
  })
  function stepMonth(direction: number) {
    setCalendar((current) => ({ ...current, month: addMonths(current.month, direction) }))
  }
  return (
    <Panel
      className="calendar-month"
      title={monthFormat.format(start)}
      action={
        <div className="calendar-month__steppers">
          <button
            type="button"
            className="secondary"
            aria-label="Previous month"
            onClick={() => stepMonth(-1)}
          >
            <Icon icon={ChevronLeft} />
          </button>
          <button
            type="button"
            className="secondary"
            aria-label="Next month"
            onClick={() => stepMonth(1)}
          >
            <Icon icon={ChevronRight} />
          </button>
        </div>
      }
    >
      <fieldset className="calendar-month__grid">
        <legend className="sr-only">Choose a day in {monthFormat.format(start)}</legend>
        {weekdays.map((day) => (
          <span key={day} className="calendar-month__weekday" aria-hidden="true">
            {day}
          </span>
        ))}
        {Array.from({ length: (start.getDay() + 6) % 7 }, (_, index) => (
          <span key={index} aria-hidden="true" />
        ))}
        {eachDayOfInterval({ start, end }).map((day) => {
          const key = dateInputValue(day)
          const count = byDay.get(key)?.length ?? 0
          return (
            <label className="calendar-month__day" key={key}>
              <input
                className="sr-only"
                type="radio"
                name={id}
                checked={key === selectedDay}
                onChange={() =>
                  setCalendar((current) => ({ ...current, preferredDay: day.getDate() }))
                }
                aria-label={
                  dayFormat.format(day) + ', ' + count + (count === 1 ? ' plan' : ' plans')
                }
                aria-current={key === today ? 'date' : undefined}
              />
              <span aria-hidden="true">
                {day.getDate()}
                {count > 0 && <i className="calendar-month__marker" />}
              </span>
            </label>
          )
        })}
      </fieldset>
      <h3 className="calendar-month__selected" aria-live="polite">
        {dayFormat.format(selection)}
        {collection.total > 0 && (
          <span>
            {collection.total} {collection.total === 1 ? 'plan' : 'plans'}
          </span>
        )}
      </h3>
      {collection.total > 0 ? (
        <>
          <EventList events={collection.items} disabled={disabled} onEdit={onEdit} />
          <CollectionMore {...collection} label="plans" />
        </>
      ) : (
        <p className="note">
          {query ? 'No matching plans on this date.' : 'No plans on this date.'}
        </p>
      )}
    </Panel>
  )
}
