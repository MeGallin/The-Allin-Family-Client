import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../services/api-client'
import { clearPrivateState } from '../../app/session-actions'
import { useAppDispatch } from '../../app/store-hooks'
import {
  searchFuelPrices,
  searchTownFuelPrices,
  type FuelGrade,
  type FuelPrices,
  type FuelTown,
} from '../../services/fuel-prices-api'
import { weekContextApi } from '../../services/week-context-query'
import {
  FUEL_GRADES,
  FUEL_RADII,
  FUEL_WEATHER_SETTINGS_PATH,
  fuelFeedAge,
  fuelRadius,
  readFuelHomeSettings,
  type FuelRadius,
} from '../../features/fuel-prices/home-fuel'
import { useOnline } from '../../hooks/useOnline'
import { useNow } from '../../hooks/useNow'
import { useWidgets } from '../../features/widgets/useWidgets'
import type { FamilyWidget } from '../../features/widgets/types'
import { BusyButtonContent } from '../ui/BusyButtonContent'
import { ContentSurface } from '../ui/ContentSurface'
import { RemovalNotice } from '../removals/RemovalNotice'
import { WidgetAppIcon } from '../widgets/WidgetStoreArt'
import { FuelHomePreferences } from './FuelHomePreferences'
import { FUEL_SORTS, FuelPricesResults, type FuelSort } from './FuelPricesResults'
import './FuelPricesWorkspace.css'

const PAGE_SIZE = 10
type SearchLocation = { postcode: string } | { townId: number }
type SearchResult = FuelPrices & { town?: FuelTown }
type SearchRequest = {
  controller: AbortController
  location: SearchLocation
  feedbackTimer: number
}
type AppliedSearch = {
  prices: SearchResult
  location: SearchLocation
  fuel: FuelGrade
  radiusMiles: FuelRadius
  sort: FuelSort
  receivedAge: number
  receivedAt: number
}

function displayPostcode(normalized: string) {
  return normalized.slice(0, -3) + ' ' + normalized.slice(-3)
}

function SearchSummary({ search }: { search: AppliedSearch }) {
  const { prices, location, fuel, radiusMiles, sort } = search
  return (
    <>
      <strong>
        {'postcode' in location ? displayPostcode(location.postcode) : prices.town?.label}
      </strong>
      <span className="note">
        {fuel === 'E10' ? 'Petrol · E10' : 'Diesel · B7'} · {radiusMiles}{' '}
        {radiusMiles === 1 ? 'mile' : 'miles'} ·{' '}
        {sort === 'nearest' ? 'Nearest first' : 'Cheapest first'}
      </span>
    </>
  )
}

function errorMessage(error: ApiError) {
  switch (error.code) {
    case 'validation_error':
      return 'Check your postcode, fuel and radius, then search again.'
    case 'fuel_town_unset':
      return 'Set a weather town in your profile or search by UK postcode.'
    case 'postcode_not_found':
      return 'That postcode wasn’t found. Try another UK postcode.'
    case 'fuel_not_configured':
      return 'Fuel Prices isn’t set up yet. Please try another time.'
    case 'fuel_warming_up':
      return 'Prices are getting ready. Please wait before trying again.'
    case 'rate_limited':
      return 'Too many searches. Please wait before trying again.'
    case 'fuel_unavailable':
      return 'Fuel prices are temporarily unavailable. Please try again.'
    default:
      return error.message
  }
}

export default function FuelPricesWorkspace({
  widget,
  onRemove,
  initialFuel = 'E10',
}: {
  widget: FamilyWidget
  onRemove: () => void
  initialFuel?: FuelGrade
}) {
  const { removals, pending } = useWidgets()
  const dispatch = useAppDispatch()
  const online = useOnline()
  useNow()
  const removal = removals[widget.id]
  const [postcode, setPostcode] = useState('')
  const preferences = weekContextApi.useGetWeekPreferencesQuery()
  const town = preferences.currentData?.town
  const townId = town?.id
  const [chosenMode, setChosenMode] = useState<'town' | 'postcode' | null>(null)
  const mode = town && chosenMode !== 'postcode' ? 'town' : 'postcode'
  const [fuel, setFuel] = useState<FuelGrade>(initialFuel)
  const [radiusMiles, setRadiusMiles] = useState(
    () => readFuelHomeSettings({ ownerId: widget.owner.id, widgetId: widget.id }).radiusMiles,
  )
  const [sort, setSort] = useState<FuelSort>('nearest')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [editing, setEditing] = useState(false)
  const [lastResult, setResult] = useState<AppliedSearch | null>(null)
  const result = lastResult?.prices.town && lastResult.prices.town.id !== townId ? null : lastResult
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [showProgress, setShowProgress] = useState(false)
  const [retryAt, setRetryAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const formId = useId()
  const form = useRef<HTMLFormElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const postcodeInput = useRef<HTMLInputElement>(null)
  const locationSelect = useRef<HTMLSelectElement>(null)
  const focusEdit = useRef(false)
  const request = useRef<SearchRequest | null>(null)
  const receiptClock = useRef<{ wallTime: number; monotonicTime: number } | null>(null)
  const age = result ? result.receivedAge + Math.max(0, performance.now() - result.receivedAt) : 0
  const expired = !!result && age >= 60 * 60_000
  const stale = !!result && (result.prices.stale || age >= 15 * 60_000)
  const locked = !!removal || !online
  const showForm = editing || expired || !result || locked
  const canClose = editing && !!result && !expired && !locked
  const checkingPreferences = online && !preferences.currentData && preferences.isFetching
  useEffect(() => {
    if (showForm && editing) (postcodeInput.current ?? locationSelect.current)?.focus()
    if (!showForm && focusEdit.current) {
      focusEdit.current = false
      editButton.current?.focus()
    }
  }, [editing, showForm])
  function collapseForm(searchStartedInForm = false) {
    const activeElement = document.activeElement
    focusEdit.current =
      !!form.current?.contains(activeElement) ||
      (searchStartedInForm && activeElement === document.body)
    setEditing(false)
  }
  useEffect(
    () => () => {
      if (request.current) {
        window.clearTimeout(request.current.feedbackTimer)
        request.current.controller.abort()
      }
      request.current = null
    },
    [],
  )
  useEffect(() => {
    if (locked) {
      resetSearchFeedback()
      setResult(null)
    }
  }, [locked])
  useEffect(() => {
    if (!retryAt) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= retryAt) setRetryAt(0)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [retryAt])
  const wait = Math.max(0, Math.ceil((retryAt - now) / 1000))
  function resetSearchFeedback() {
    if (request.current) {
      window.clearTimeout(request.current.feedbackTimer)
      request.current.controller.abort()
    }
    request.current = null
    setBusy(false)
    setShowProgress(false)
    setError('')
    setStatus('')
  }
  function cancelOrCloseSearch() {
    resetSearchFeedback()
    if (busy) {
      setStatus('Search cancelled.')
      const input = postcodeInput.current ?? locationSelect.current
      input?.focus()
    } else if (canClose && result) {
      const { location } = result
      if ('postcode' in location) {
        setChosenMode('postcode')
        setPostcode(displayPostcode(location.postcode))
      } else setChosenMode('town')
      setFuel(result.fuel)
      setRadiusMiles(result.radiusMiles)
      setSort(result.sort)
      collapseForm()
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (request.current || locked || wait) return
    if (mode === 'town' && townId !== undefined) {
      search({ townId })
      return
    }
    const normalized = postcode.trim().toUpperCase().replace(/\s+/g, '')
    if (!/^(?:GIR0AA|[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2})$/.test(normalized)) {
      resetSearchFeedback()
      setError('Enter a valid UK postcode, such as SW1A 1AA.')
      return
    }
    search({ postcode: normalized })
  }

  function search(location: SearchLocation) {
    const sameLocation =
      'postcode' in location
        ? result?.location &&
          'postcode' in result.location &&
          result.location.postcode === location.postcode
        : result?.location &&
          'townId' in result.location &&
          result.location.townId === location.townId
    if (
      result &&
      !expired &&
      sameLocation &&
      result.fuel === fuel &&
      result.radiusMiles === radiusMiles &&
      result.sort !== sort
    ) {
      resetSearchFeedback()
      setResult({ ...result, sort })
      setVisibleCount(PAGE_SIZE)
      collapseForm()
      return
    }
    void runSearch(location)
  }

  async function runSearch(location: SearchLocation) {
    resetSearchFeedback()
    const searchStartedInForm = form.current?.contains(document.activeElement)
    const active = {
      controller: new AbortController(),
      location,
      feedbackTimer: window.setTimeout(() => setShowProgress(true), 300),
    }
    const signal = active.controller.signal
    request.current = active
    setBusy(true)
    try {
      const prices: SearchResult =
        'postcode' in location
          ? await searchFuelPrices(location.postcode, fuel, radiusMiles, signal)
          : await searchTownFuelPrices(fuel, radiusMiles, signal)
      if (signal.aborted || request.current !== active) return
      if ('townId' in location && prices.town?.id !== location.townId) {
        throw new ApiError(
          'Your weather town changed. Check your profile or search by postcode.',
          409,
          'fuel_town_changed',
        )
      }
      const receivedAt = performance.now()
      const previousClock = receiptClock.current
      const checkedAt = Date.parse(prices.checkedAt)
      const wallTime = Math.max(
        Date.now(),
        Number.isFinite(checkedAt) ? checkedAt : 0,
        previousClock
          ? previousClock.wallTime + Math.max(0, receivedAt - previousClock.monotonicTime)
          : 0,
      )
      receiptClock.current = { wallTime, monotonicTime: receivedAt }
      setResult({
        prices,
        location,
        fuel,
        radiusMiles,
        sort,
        receivedAge: fuelFeedAge(prices.checkedAt, wallTime),
        receivedAt,
      })
      setVisibleCount(PAGE_SIZE)
      if ('postcode' in location) setPostcode(displayPostcode(location.postcode))
      collapseForm(searchStartedInForm)
      setStatus(`${prices.data.length} ${prices.data.length === 1 ? 'station' : 'stations'} found.`)
    } catch (failure) {
      if (signal.aborted || request.current !== active) return
      if (failure instanceof ApiError) {
        if (failure.status === 401 || failure.code === 'password_change_required') {
          clearPrivateState(dispatch)
          return
        }
        if (failure.code === 'fuel_town_unset') setChosenMode('postcode')
        setError(errorMessage(failure))
        const seconds =
          failure.retryAfterSeconds ??
          (failure.code === 'fuel_warming_up' ? 10 : failure.status === 429 ? 30 : 0)
        setNow(Date.now())
        setRetryAt(seconds ? Date.now() + seconds * 1000 : 0)
      } else setError('The search failed. Please try again.')
      setStatus('')
    } finally {
      if (request.current === active) {
        window.clearTimeout(active.feedbackTimer)
        request.current = null
        setBusy(false)
        setShowProgress(false)
      }
    }
  }
  const invalidateChangedTown = useEffectEvent((id: number | undefined) => {
    const active = request.current
    const changedRequest = active && 'townId' in active.location && active.location.townId !== id
    const changedResult = lastResult?.prices.town && lastResult.prices.town.id !== id
    if (changedRequest) resetSearchFeedback()
    if (changedResult) setResult(null)
    return !!(changedRequest || changedResult)
  })
  const autoLoadTown = useEffectEvent((id: number, replacedTown: boolean) => {
    if (
      chosenMode === 'postcode' ||
      (!replacedTown && chosenMode !== null) ||
      result ||
      request.current ||
      wait
    )
      return
    void runSearch({ townId: id })
  })
  useLayoutEffect(() => {
    // Make the old request ineligible before its response can update the new town's view.
    const replacedTown = invalidateChangedTown(townId)
    if (locked || townId === undefined) return
    const timer = window.setTimeout(() => autoLoadTown(townId, replacedTown), 0)
    return () => window.clearTimeout(timer)
  }, [locked, townId])

  return (
    <ContentSurface className="fuel-prices">
      <header className="fuel-prices__heading">
        <WidgetAppIcon id="fuel" compact />
        <div>
          <h2>Find a nearby fuel price</h2>
          <p className="note">Personal · Search near your weather town or a UK postcode.</p>
        </div>
      </header>
      <RemovalNotice removal={removal} />
      <details className="fuel-prices__help">
        <summary>Help &amp; privacy</summary>
        <p className="note">
          When you search by postcode, it is sent to Postcodes.io. Fuel searches stay out of family
          activity. Home settings and price comparisons for your weather town stay on this browser.
        </p>
        <p className="note">
          Distances are straight-line miles. If you open Directions, Google Maps receives the
          station postcode. Check the pump price and opening hours before travelling.
        </p>
        <p className="note">
          <Link to={FUEL_WEATHER_SETTINGS_PATH}>Change your weather town in Profile</Link>.
        </p>
      </details>
      {!showForm && result && (
        <div className="fuel-prices__applied">
          <p>
            <SearchSummary search={result} />
          </p>
          <button
            ref={editButton}
            type="button"
            className="secondary"
            aria-expanded={false}
            aria-controls={formId}
            onClick={() => setEditing(true)}
          >
            Edit search
          </button>
        </div>
      )}
      <form
        id={formId}
        ref={form}
        onSubmit={submit}
        className="fuel-prices__form fuel-prices__form--search"
        hidden={!showForm}
      >
        <div className="fuel-prices__location">
          {town && (
            <label>
              Search near
              <select
                ref={locationSelect}
                value={mode}
                disabled={!!removal}
                onChange={(event) => {
                  resetSearchFeedback()
                  setChosenMode(event.target.value === 'town' ? 'town' : 'postcode')
                }}
              >
                <option value="town">Weather town · {town.label}</option>
                <option value="postcode">UK postcode</option>
              </select>
            </label>
          )}
          {mode !== 'town' && (
            <label>
              UK postcode
              <input
                ref={postcodeInput}
                value={postcode}
                maxLength={12}
                autoComplete="off"
                spellCheck={false}
                autoCapitalize="characters"
                disabled={!!removal}
                onChange={(event) => {
                  resetSearchFeedback()
                  setChosenMode('postcode')
                  setPostcode(event.target.value)
                }}
              />
            </label>
          )}
        </div>
        <fieldset disabled={!!removal} className="fuel-prices__grade">
          <legend>Fuel</legend>
          <div>
            {FUEL_GRADES.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name={formId + '-grade'}
                  value={value}
                  checked={fuel === value}
                  onChange={() => {
                    resetSearchFeedback()
                    setFuel(value)
                  }}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Radius
          <select
            value={radiusMiles}
            disabled={!!removal}
            onChange={(event) => {
              resetSearchFeedback()
              setRadiusMiles(fuelRadius(Number(event.target.value)))
            }}
          >
            {FUEL_RADII.map((miles) => (
              <option key={miles} value={miles}>
                {miles} {miles === 1 ? 'mile' : 'miles'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select
            value={sort}
            disabled={!!removal}
            onChange={(event) => {
              const order = event.target.value === 'cheapest' ? 'cheapest' : 'nearest'
              resetSearchFeedback()
              setSort(order)
            }}
          >
            {FUEL_SORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="fuel-prices__search-actions">
          <button
            type="submit"
            disabled={locked || wait > 0}
            aria-disabled={busy || undefined}
            aria-busy={busy || undefined}
            aria-label={busy ? 'Searching…' : wait ? 'Wait ' + wait + 's' : 'Search'}
          >
            <BusyButtonContent busy={busy} busyLabel="Search">
              {wait ? 'Wait ' + wait + 's' : 'Search'}
            </BusyButtonContent>
          </button>
          <button
            type="button"
            className="secondary"
            aria-label={busy ? 'Cancel search' : 'Close settings'}
            aria-hidden={!busy && !canClose ? true : undefined}
            data-inactive={!busy && !canClose ? '' : undefined}
            disabled={locked || (!busy && !canClose)}
            onClick={cancelOrCloseSearch}
          >
            <span data-inactive={busy ? undefined : ''}>Cancel search</span>
            <span data-inactive={busy ? '' : undefined}>Close settings</span>
          </button>
        </div>
      </form>
      {showForm && !town && !checkingPreferences && (
        <p className="note">
          <Link to={FUEL_WEATHER_SETTINGS_PATH}>Set your weather town in Profile</Link> to use it
          for Fuel Prices.
        </p>
      )}
      {!online && (
        <p role="status" className="note">
          You’re offline. Reconnect to search for prices.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="sr-only" role="status">
        {locked
          ? ''
          : showProgress
            ? result && !expired
              ? 'Updating results…'
              : 'Searching nearby stations…'
            : status}
      </p>
      {expired && (
        <p role="status" className="note">
          These prices are over an hour old. Search again to check available prices.
        </p>
      )}
      {result && !expired && !locked && (
        <div className="fuel-prices__previous-results">
          {showForm && (
            <p className="fuel-prices__previous-summary">
              <span className="fuel-prices__previous-status note" data-updating={showProgress}>
                <span aria-hidden={showProgress}>Previous results</span>
                <span aria-hidden={!showProgress}>Updating results…</span>
              </span>
              <SearchSummary search={result} />
            </p>
          )}
          <FuelPricesResults
            result={result.prices}
            stale={stale}
            fuel={result.fuel}
            radiusMiles={result.radiusMiles}
            sort={result.sort}
            visibleCount={visibleCount}
            onShowMore={() => setVisibleCount((count) => count + PAGE_SIZE)}
          />
        </div>
      )}
      {!removal && <FuelHomePreferences ownerId={widget.owner.id} widgetId={widget.id} />}
      <p className="note">Source: GOV.UK Fuel Finder. Reported prices may change.</p>
      <button
        type="button"
        className="text-button"
        disabled={pending || !!removal}
        onClick={onRemove}
      >
        Remove Fuel Prices
      </button>
    </ContentSurface>
  )
}
