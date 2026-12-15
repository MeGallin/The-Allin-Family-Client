import { LoadingState } from '../../ui/LoadingState'
import { BusyButtonContent } from '../../ui/BusyButtonContent'
import { useManualRefresh } from '../../../hooks/useManualRefresh'
import { ShieldAlert } from 'lucide-react'
import { useId } from 'react'
import { useFoodAlerts } from '../../../features/food-alerts/useFoodAlerts'
import { useNow } from '../../../hooks/useNow'
import { foodAlertView } from '../../../features/food-alerts/food-alert-view'
import { FoodAlertItem, FoodAlertSummary } from './FoodAlertItem'
import { Accordion } from '../../ui/Accordion'
import { AlertSource } from '../../ui/AlertBriefing'
import { FriendlyTime } from '../../ui/FriendlyTime'
import './FoodAlerts.css'

const allAlerts = 'https://www.food.gov.uk/news-alerts/search/alerts'

/** Shared FSA notice content, loaded on demand inside the calendar dialog. */
export function FoodAlerts() {
  const titleId = useId()
  const { data, isLoading, isError, refetch } = useFoodAlerts()
  const refresh = useManualRefresh(async () => {
    await refetch()
  }, false)
  const retrying = refresh.refreshingFrom === 'retry'
  const { alerts, unavailable, stale } = foodAlertView(data, isError, useNow())
  return (
    <section id="food-alerts" tabIndex={-1} className="food-alerts" aria-labelledby={titleId}>
      <h3 id={titleId} className="sr-only">
        Food alerts
      </h3>
      <AlertSource
        provider="Food Standards Agency"
        description="Official UK food safety notices"
        icon={ShieldAlert}
        href={allAlerts}
        linkLabel="View all alerts"
      />
      {isLoading && !retrying ? (
        <LoadingState label="Checking the latest food alerts…" />
      ) : (
        <>
          {(unavailable || stale || retrying) && (
            <p className="alert-briefing__status" role="status">
              {alerts?.length
                ? 'Updates are temporarily unavailable. These notices were last checked earlier; check the FSA for the latest advice.'
                : 'Food alerts are temporarily unavailable. Check the FSA for the latest advice.'}{' '}
              <button
                type="button"
                className="text-button food-alerts__retry"
                onClick={() => void refresh.refreshFrom('retry')}
                aria-disabled={retrying || undefined}
                aria-busy={retrying || undefined}
              >
                <BusyButtonContent busy={retrying} busyLabel="Checking…">
                  Try again
                </BusyButtonContent>
              </button>
            </p>
          )}
          {!!alerts?.length && (
            <Accordion
              itemClassName="food-alert-item alert-briefing__item"
              summaryClassName="food-alerts__notice alert-briefing__summary"
              items={alerts.map((alert) => ({
                id: alert.id,
                title: <FoodAlertSummary alert={alert} />,
                content: <FoodAlertItem alert={alert} />,
              }))}
            />
          )}
          {!unavailable && !retrying && !alerts?.length && (
            <p className="alert-briefing__status">
              No notices returned by the FSA. View all alerts for official advice.
            </p>
          )}
        </>
      )}
      {data?.updatedAt && (
        <p className="alert-briefing__footer">
          Last checked <FriendlyTime value={data.updatedAt} />
          {stale && ' · updates delayed'}
        </p>
      )}
    </section>
  )
}
