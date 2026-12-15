import { useManualRefresh } from '../../../hooks/useManualRefresh'
import { ReportingPeriodSelect } from '../../ui/ReportingPeriodSelect'
import { chartDate, featureNames } from '../../../features/insights/chart-config'
import { useId } from 'react'
import { useAdminFilters } from '../../../features/admin/useAdminFilters'
import { activityApi } from '../../../services/activity-query'
import { membersApi } from '../../../services/members-query'
import { shoppingError } from '../../../services/shopping-query'
import { LoadingState } from '../../ui/LoadingState'
import { Spinner } from '../../ui/Spinner'
import { BusyButtonContent } from '../../ui/BusyButtonContent'
import { ActivityRow } from './ActivityRow'
const activityDay = (value: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'Europe/London' }).format(
    new Date(value),
  )
import './AdminActivity.css'
export default function AdminActivity() {
  const { params, days, setFilter } = useAdminFilters(true)
  const type = params.get('type') ?? ''
  const actor = params.get('actor') ?? ''
  const before = params.get('before') ?? ''
  const setBefore = (value: string) => setFilter('before', value)
  const id = useId()
  const query = activityApi.useGetAdminActivityQuery(
    { type, actor, before, days },
    { pollingInterval: before ? 0 : 15000, skipPollingIfUnfocused: true },
  )
  const users = membersApi.useGetAdminMembersQuery(undefined)
  // currentData avoids briefly showing another filter/page's rows while a request loads.
  const data = query.currentData
  const loading = !data && query.isFetching
  const { refreshingFrom, refreshFrom } = useManualRefresh<'refresh'>(async () => {
    await query.refetch()
  }, loading)
  const refreshing = refreshingFrom !== null
  return (
    <section className="admin-activity content-surface" aria-labelledby={id + '-title'}>
      <header>
        <h2 id={id + '-title'}>Family activity</h2>
        <p className="note">
          See changes to shared content and app lifecycle activity. Personal notes and private
          widget progress remain private.
        </p>
      </header>
      <div className="admin-activity__filters">
        <ReportingPeriodSelect
          value={days}
          onChange={(value) => setFilter('days', value)}
          allowAll
        />
        <div>
          <label htmlFor={id + '-type'}>Feature</label>
          <select
            id={id + '-type'}
            value={type}
            onChange={(e) => {
              setFilter('type', e.target.value)
            }}
          >
            {[
              ['', 'All activity'],
              ['shopping_item', 'Shopping'],
              ['calendar_event', 'Calendar'],
              ['memory', 'Memories and likes'],
              ['poll', 'Polls and votes'],
              ['user_profile', featureNames.user_profile],
              ['user_account', 'Family accounts'],
              ['widget', 'Widgets'],
              ['daily_word', 'Daily Word lifecycle'],
              ['focus_timer', 'Focus Timer lifecycle'],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={id + '-actor'}>
            Changed by {!users.data && users.isFetching && <Spinner size="xs" />}
          </label>
          <select
            id={id + '-actor'}
            value={actor}
            aria-busy={!users.data && users.isFetching}
            onChange={(e) => {
              setFilter('actor', e.target.value)
            }}
          >
            <option value="">Everyone</option>
            {users.data?.members.map((user) => (
              <option value={user.id} key={user.id}>
                {user.familyName}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="secondary"
          disabled={loading || refreshing}
          aria-busy={refreshing}
          onClick={() => void refreshFrom('refresh')}
        >
          <BusyButtonContent busy={refreshing}>Refresh activity</BusyButtonContent>
        </button>
      </div>
      <p className="note">
        {data && (
          <>
            {data.from
              ? `${chartDate(data.from)} – ${chartDate(data.through)}`
              : 'All recorded history'}{' '}
            · London calendar days.{' '}
          </>
        )}
        Newest changes first.{' '}
        {before ? 'Showing older activity.' : 'Updates refresh automatically.'}
      </p>
      {query.error && (
        <p className="feedback feedback--error" role="alert">
          {shoppingError(query.error)?.message ?? 'Unable to load activity.'}
        </p>
      )}
      {loading ? (
        <LoadingState label="Loading family activity…" />
      ) : data?.entries.length ? (
        <ol className="admin-activity__list">
          {data.entries.map((entry, index) => (
            <ActivityRow
              entry={entry}
              key={entry.id}
              day={
                index === 0 ||
                activityDay(entry.occurredAt) !== activityDay(data.entries[index - 1].occurredAt)
                  ? activityDay(entry.occurredAt)
                  : undefined
              }
            />
          ))}
        </ol>
      ) : (
        !query.error && <p className="note">No activity matches these filters.</p>
      )}
      <div className="actions">
        {before && (
          <button
            type="button"
            className="secondary"
            disabled={loading || refreshing}
            onClick={() => setBefore('')}
          >
            Latest activity
          </button>
        )}
        {data?.nextCursor && (
          <button
            type="button"
            className="secondary"
            disabled={loading || refreshing}
            onClick={() => setBefore(data.nextCursor!)}
          >
            Older activity
          </button>
        )}
      </div>
    </section>
  )
}
