import { useManualRefresh } from '../../../hooks/useManualRefresh'
import { ReportingPeriodSelect } from '../../ui/ReportingPeriodSelect'
import { useId } from 'react'
import { useAdminFilters } from '../../../features/admin/useAdminFilters'
import { usageApi } from '../../../services/usage-query'
import { shoppingError } from '../../../services/shopping-query'
import { usageDuration } from '../../../features/usage/usage-format'
import { FriendlyTime } from '../../ui/FriendlyTime'
import { LoadingState } from '../../ui/LoadingState'
import { BusyButtonContent } from '../../ui/BusyButtonContent'
import { UsageSessionRow } from './UsageSessionRow'
import './AdminUsage.css'

export default function AdminUsage() {
  const id = useId()
  const { params, days, setFilter } = useAdminFilters(true)
  const user = params.get('user') ?? ''
  const before = params.get('before') ?? ''
  const setBefore = (value: string) => setFilter('before', value)
  const query = usageApi.useGetAdminUsageQuery(
    { days, user, before },
    {
      pollingInterval: before ? 0 : 30_000,
      skipPollingIfUnfocused: true,
    },
  )
  const data = query.currentData
  const loading = !data && query.isFetching
  const { refreshingFrom, refreshFrom } = useManualRefresh<'refresh'>(async () => {
    await query.refetch()
  }, loading)
  const refreshing = refreshingFrom !== null
  const people = data?.people.filter((person) => !user || String(person.id) === user) ?? []
  const used = people.filter((person) => person.usedInPeriod).length
  const logins = people.reduce((total, person) => total + person.logins, 0)
  const seconds = people.reduce((total, person) => total + person.activeSeconds, 0)
  return (
    <section className="admin-usage content-surface" aria-labelledby={id + '-title'}>
      <header>
        <h2 id={id + '-title'}>Platform usage</h2>
        <p className="note">
          See who is using the family space, how often they sign in and where their visits end.
        </p>
      </header>
      <div className="admin-usage__filters">
        <ReportingPeriodSelect
          value={days}
          onChange={(value) => setFilter('days', value)}
          allowAll
          label="Session period"
        />
        <div>
          <label htmlFor={id + '-person'}>Usage for</label>
          <select
            id={id + '-person'}
            value={user}
            onChange={(e) => {
              setFilter('user', e.target.value)
            }}
          >
            <option value="">Everyone</option>
            {user && !data && <option value={user}>Loading member…</option>}
            {data?.people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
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
          <BusyButtonContent busy={refreshing}>Refresh usage</BusyButtonContent>
        </button>
      </div>
      <details className="data-method">
        <summary>How usage is measured</summary>
        <p className="note">
          Totals cover sessions started in the selected London calendar days. Last sign-in and last
          seen cover all recorded history. Tracking starts from this update.
        </p>
        <p className="note">
          Active time is an estimate from visible pages and recent interaction, checked about every
          30 seconds. Idle or hidden tabs stop adding time. No activity before tracking began can be
          reconstructed.
        </p>
      </details>
      {query.error && (
        <p className="feedback feedback--error" role="alert">
          {shoppingError(query.error)?.message ?? 'Unable to load usage.'}
        </p>
      )}
      {loading ? (
        <LoadingState label="Loading platform usage…" />
      ) : (
        data && (
          <>
            <dl className="data-summary">
              <div>
                <dt>Sign-ins</dt>
                <dd>{logins}</dd>
              </div>
              <div>
                <dt>Estimated active time</dt>
                <dd>{usageDuration(seconds)}</dd>
              </div>
              <div>
                <dt>Members using the site</dt>
                <dd>
                  {used} <span>of {people.length}</span>
                </dd>
              </div>
            </dl>
            <h3>Family members</h3>
            <ul className="admin-usage__people">
              {people.map((person) => (
                <li key={person.id}>
                  <div className="admin-usage__session-heading">
                    <strong>{person.name}</strong>
                    <span className="note">
                      {!person.enabled
                        ? 'Account disabled'
                        : person.usedInPeriod
                          ? 'Used in this period'
                          : 'No recorded use in this period'}
                    </span>
                  </div>
                  <p>
                    {person.logins} {person.logins === 1 ? 'sign-in' : 'sign-ins'} ·{' '}
                    {usageDuration(person.activeSeconds)} active
                  </p>
                  <dl className="admin-usage__member-dates">
                    <div>
                      <dt>Last sign-in</dt>
                      <dd>
                        {person.lastLoginAt ? (
                          <FriendlyTime value={person.lastLoginAt} showExact />
                        ) : (
                          'No recorded sign-in'
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Last seen</dt>
                      <dd>
                        {person.lastSeenAt ? (
                          <FriendlyTime value={person.lastSeenAt} showExact />
                        ) : (
                          'No recorded use'
                        )}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <h3>Recent sessions</h3>
            {data.sessions.length ? (
              <ol className="admin-usage__sessions">
                {data.sessions.map((session) => (
                  <UsageSessionRow session={session} key={session.id} />
                ))}
              </ol>
            ) : (
              <p className="note">No sessions match these filters.</p>
            )}
            <div className="actions">
              {before && (
                <button
                  type="button"
                  className="secondary"
                  disabled={loading || refreshing}
                  onClick={() => setBefore('')}
                >
                  Latest sessions
                </button>
              )}
              {data.nextCursor && (
                <button
                  type="button"
                  className="secondary"
                  disabled={loading || refreshing}
                  onClick={() => setBefore(data.nextCursor!)}
                >
                  Older sessions
                </button>
              )}
            </div>
          </>
        )
      )}
    </section>
  )
}
