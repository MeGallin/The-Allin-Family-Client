import { useEffect, useMemo, useRef, useState } from 'react'
import { clearPrivateState } from '../../app/session-actions'
import { useAppDispatch } from '../../app/store-hooks'
import { useNow } from '../../hooks/useNow'
import { useOnline } from '../../hooks/useOnline'
import { ApiError } from '../../services/api-client'
import {
  getTownFuelSummary,
  type TownFuelSummary,
  type FuelGrade,
} from '../../services/fuel-prices-api'
import { weekContextApi } from '../../services/week-context-query'
import { widgetsApi } from '../../services/widgets-query'
import { useRemovals } from '../removals/useRemovals'
import {
  FUEL_GRADES,
  fuelChanges,
  fuelFeedAge,
  fuelPriceLabel,
  fuelWidgetPath,
  fuelTrend,
  matchingFuelObservation,
  isFuelPrice,
  observeFuelSummary,
  readFuelComparison,
  readFuelHomeSettings,
  reviewFuelChanges,
  type FuelChange,
  type FuelComparison,
  type FuelTrend,
  type ComparisonScope,
} from './home-fuel'

export type FuelOverview = { to: string; detail?: string; status?: string; refreshing?: boolean }
export type FuelRecap = {
  changes: FuelChange[]
  townLabel: string
  widgetId: string
  review: () => boolean
}
const HOME_FUEL_REFRESH_MS = 5 * 60_000
export type CalendarFuelData = {
  widgetId: string
  grade: FuelGrade
  townLabel: string
  radiusMiles: number
  checkedAt: string
  stale: boolean
  prices: Partial<Record<FuelGrade, { price: number; trend?: FuelTrend }>>
}
type Observation = {
  scope: ComparisonScope
  summary?: TownFuelSummary
  receivedAge?: number
  receivedAt?: number
  refreshFailed?: boolean
  comparison: FuelComparison
}

export function useHomeFuel(ownerId: number): {
  overview?: FuelOverview
  recap?: FuelRecap
  calendar?: CalendarFuelData
  calendarBusy?: boolean
} {
  const dispatch = useAppDispatch()
  const online = useOnline()
  useNow()
  const widgets = widgetsApi.endpoints.getWidgets.useQueryState(ownerId)
  const { removals } = useRemovals('widgets')
  const widgetId =
    widgets.currentData?.ownerId === ownerId
      ? widgets.currentData.widgets.find(
          (widget) =>
            widget.kind === 'fuel-prices' &&
            widget.visibility === 'private' &&
            widget.owner.id === ownerId &&
            !widget.hidden &&
            !removals[widget.id],
        )?.id
      : undefined
  const preferences = weekContextApi.useGetWeekPreferencesQuery(undefined, { skip: !widgetId })
  const town = preferences.currentData?.town
  const townId = town?.id
  const settings = useMemo(
    () => (widgetId ? readFuelHomeSettings({ ownerId, widgetId }) : undefined),
    [ownerId, widgetId],
  )
  const radiusMiles = settings?.radiusMiles
  const scope = useMemo(
    () =>
      widgetId && townId !== undefined && radiusMiles
        ? { ownerId, widgetId, townId, radiusMiles }
        : undefined,
    [ownerId, widgetId, townId, radiusMiles],
  )
  const [observation, setObservation] = useState<Observation>()
  const [pendingScope, setPendingScope] = useState<ComparisonScope>()
  const receiptClock = useRef<{ wallTime: number; monotonicTime: number } | undefined>(undefined)

  useEffect(() => {
    if (!scope) return
    if (!online) {
      setPendingScope(undefined)
      setObservation({ scope, comparison: readFuelComparison(scope) })
      return
    }
    let timer: number | undefined
    let request: AbortController | undefined
    let retryAt = 0
    const fuelScope = scope

    function schedule(delay: number) {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void refresh(), delay)
    }

    async function refresh() {
      if (document.hidden || request) return
      const wait = retryAt - performance.now()
      if (wait > 0) {
        schedule(wait)
        return
      }
      const controller = new AbortController()
      request = controller
      setPendingScope(fuelScope)
      retryAt = performance.now() + HOME_FUEL_REFRESH_MS
      const unavailable = () =>
        setObservation({ scope: fuelScope, comparison: readFuelComparison(fuelScope) })
      try {
        const summary = await getTownFuelSummary(fuelScope.radiusMiles, controller.signal)
        if (controller.signal.aborted) return
        if (summary.town.id !== fuelScope.townId) {
          unavailable()
          return
        }
        // Keep advancing the last receipt clock even if a refresh fails or wall time rolls back.
        const monotonicTime = performance.now()
        const previous = receiptClock.current
        const checkedAt = Date.parse(summary.checkedAt)
        const wallTime = Math.max(
          Date.now(),
          Number.isFinite(checkedAt) ? checkedAt : 0,
          previous ? previous.wallTime + Math.max(0, monotonicTime - previous.monotonicTime) : 0,
        )
        receiptClock.current = { wallTime, monotonicTime }
        setObservation({
          scope: fuelScope,
          summary,
          receivedAge: fuelFeedAge(summary.checkedAt, wallTime),
          receivedAt: monotonicTime,
          comparison: observeFuelSummary(fuelScope, summary, wallTime),
        })
      } catch (error) {
        if (controller.signal.aborted) return
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.code === 'password_change_required')
        ) {
          clearPrivateState(dispatch)
          return
        }
        if (error instanceof ApiError && error.retryAfterSeconds) {
          retryAt = Math.max(retryAt, performance.now() + error.retryAfterSeconds * 1000)
        }
        if (error instanceof ApiError && error.code === 'fuel_town_unset') {
          unavailable()
        } else {
          setObservation((current) =>
            current?.scope === fuelScope && current.summary
              ? { ...current, refreshFailed: true }
              : { scope: fuelScope, comparison: readFuelComparison(fuelScope) },
          )
        }
      } finally {
        request = undefined
        if (!controller.signal.aborted) {
          setPendingScope(undefined)
          schedule(Math.max(0, retryAt - performance.now()))
        }
      }
    }

    function resumeWhenVisible() {
      if (!document.hidden) void refresh()
    }

    schedule(0)
    document.addEventListener('visibilitychange', resumeWhenVisible)
    return () => {
      window.clearTimeout(timer)
      request?.abort()
      document.removeEventListener('visibilitychange', resumeWhenVisible)
    }
  }, [dispatch, online, scope])

  if (!widgetId) return {}

  const active = observation?.scope === scope ? observation : undefined
  const calendarBusy = online && !!scope && pendingScope === scope && !active
  const age =
    (active?.receivedAge ?? Infinity) + Math.max(0, performance.now() - (active?.receivedAt ?? 0))
  const summary = active?.summary
  const visible = online && summary && age < 60 * 60_000 ? summary : undefined
  const stale = !!visible && (visible.stale || !!active?.refreshFailed || age >= 15 * 60_000)
  const changes =
    visible && !stale && active && settings
      ? fuelChanges(active.comparison, settings.threshold).filter(
          (change) =>
            Date.parse(change.checkedAt) === Date.parse(visible.checkedAt) &&
            change.to === visible.lowest[change.grade],
        )
      : []
  const prices = visible
    ? FUEL_GRADES.flatMap(([grade, , short]) => {
        const price = visible.lowest[grade]
        if (price == null) return []
        const change = changes.find((entry) => entry.grade === grade)
        const movement = change
          ? (change.to > change.from ? ' ↑' : ' ↓') +
            fuelPriceLabel(Math.abs(change.to - change.from)) +
            'p'
          : ''
        return [short + '\u00a0' + fuelPriceLabel(price) + 'p/L' + movement]
      }).join(' · ')
    : ''
  let status: string | undefined
  if (!online) status = 'Offline'
  else if (preferences.isError && !town) status = 'Weather town unavailable'
  else if (!preferences.currentData) status = 'Loading…'
  else if (!town) status = 'Set a weather town'
  else if (!active) status = 'Loading…'
  else if (!visible) status = 'Prices unavailable'
  else if (!prices) status = 'No matching prices'
  else if (stale) status = 'Saved prices'

  const shortTown = town?.label.split(',')[0]?.trim() || town?.label
  const overview = {
    to: fuelWidgetPath(widgetId),
    detail:
      town && radiusMiles
        ? [prices, shortTown, radiusMiles + '\u00a0mi'].filter(Boolean).join(' · ')
        : undefined,
    status,
    refreshing:
      calendarBusy || (online && !preferences.currentData && preferences.isFetching) || undefined,
  }
  const available: CalendarFuelData['prices'] = {}
  if (visible && active) {
    for (const [grade] of FUEL_GRADES) {
      const price = visible.lowest[grade]
      if (!isFuelPrice(price)) continue
      if (stale) available[grade] = { price }
      else {
        const entry = matchingFuelObservation(active.comparison, visible, grade)
        if (entry) available[grade] = { price, trend: fuelTrend(entry) }
      }
    }
  }
  const grade = settings?.preferredGrade
  const calendar =
    visible && town && radiusMiles && grade && available[grade]
      ? {
          widgetId,
          grade,
          townLabel: town.label,
          radiusMiles,
          checkedAt: visible.checkedAt,
          stale,
          prices: available,
        }
      : undefined

  if (!changes.length || !scope || !town) return { overview, calendar, calendarBusy }

  const recap = {
    changes,
    widgetId,
    townLabel: town.label,
    review: () => {
      const comparison = reviewFuelChanges(scope, changes)
      if (!comparison) return false
      setObservation((current) => (current?.scope === scope ? { ...current, comparison } : current))
      return true
    },
  }
  return { overview, recap, calendar, calendarBusy }
}
