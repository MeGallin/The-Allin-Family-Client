import { request } from './api-client'
import { writeRequest } from './write-request'
import { withRequestTimeout } from './request-timeout'
import type { CalendarSnapshot } from '../features/calendar/types'
export const getCalendar = (signal?: AbortSignal) =>
  withRequestTimeout(
    (bounded) => request<CalendarSnapshot>('/calendar', undefined, bounded),
    signal,
    15_000,
    'Loading the calendar is taking longer than expected. Please refresh to try again.',
  )
export const changeCalendar = (
  action: 'add' | 'edit' | 'remove',
  body: object,
  signal?: AbortSignal,
) =>
  withRequestTimeout(
    (bounded) => writeRequest<CalendarSnapshot>('/calendar/' + action, body, bounded),
    signal,
  )
