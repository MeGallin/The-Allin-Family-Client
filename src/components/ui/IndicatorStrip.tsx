import { Suspense, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Accordion } from './Accordion'
import { AlertSummary } from './AlertBriefing'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { LoadingState } from './LoadingState'
import { Spinner } from './Spinner'
import './IndicatorStrip.css'

export type CalendarIndicator = {
  id: string
  label: string
  compactLabel?: string
  accessibleLabel: string
  description: string
  source: string
  icon: LucideIcon
  tone: 'error' | 'yellow' | 'amber' | 'red' | 'accent' | 'muted'
  priority: number
  refreshing?: boolean
  dialogTitle: string
  details: () => ReactNode
}

/** A service group occupies one slot; its own notice count belongs in its label. */
export type PendingCalendarIndicator = { id: string; label: string; status: string }

export function IndicatorStrip({
  indicators,
  dayLabel,
  quiet = false,
  rail,
  pending = [],
}: {
  indicators: readonly CalendarIndicator[]
  dayLabel: string
  quiet?: boolean
  rail?: { first: ReactNode; last?: ReactNode }
  pending?: readonly PendingCalendarIndicator[]
}) {
  const [view, setView] = useState<{ id: string } | 'all' | null>(null)
  const ordered = [...indicators].sort(
    (a, b) => a.priority - b.priority || a.id.localeCompare(b.id),
  )
  const visible = ordered.slice(0, 3)
  const remaining = ordered.length - visible.length
  const selected =
    typeof view === 'object' && view ? ordered.find((item) => item.id === view.id) : undefined
  const more =
    remaining > 0 ? (
      <button
        type="button"
        className="indicator-strip__more"
        title={`View all ${ordered.length} indicators for ${dayLabel}`}
        aria-label={`View all ${ordered.length} indicators for ${dayLabel}; ${remaining} more`}
        aria-haspopup="dialog"
        data-more-count={'+' + remaining}
        onClick={() => setView('all')}
      >
        +{remaining} more
      </button>
    ) : null
  return (
    <div
      className={
        'indicator-strip' +
        (quiet ? ' button-quiet-scope' : '') +
        (rail ? ' indicator-strip--calendar' : '')
      }
      aria-label={'Indicators for ' + dayLabel}
    >
      {rail && <div className="indicator-strip__slot">{rail.first}</div>}
      {visible.map((item) => {
        const button = (
          <button
            key={item.id}
            type="button"
            className={
              'indicator-strip__item indicator-strip--' +
              item.tone +
              (item.compactLabel ? ' has-compact-label' : '')
            }
            title={'View ' + item.source + ' · ' + item.description}
            aria-busy={item.refreshing || undefined}
            aria-label={item.accessibleLabel + (item.refreshing ? ' · Refreshing' : '')}
            aria-haspopup="dialog"
            onClick={() => setView({ id: item.id })}
          >
            <span className="indicator-strip__icon">
              {item.refreshing ? <Spinner /> : <Icon icon={item.icon} />}
            </span>
            <span className="indicator-strip__label">{item.label}</span>
            {item.compactLabel && (
              <span className="indicator-strip__compact-label" aria-hidden="true">
                {item.compactLabel}
              </span>
            )}
          </button>
        )
        return rail ? (
          <div key={item.id} className="indicator-strip__slot">
            {button}
          </div>
        ) : (
          button
        )
      })}
      {rail && more ? <div className="indicator-strip__slot">{more}</div> : more}
      {pending.map((item) => (
        <div
          key={item.id}
          className={rail ? 'indicator-strip__slot indicator-strip__slot--pending' : undefined}
        >
          <span className="indicator-strip__item indicator-strip--muted">
            <span className="indicator-strip__icon">
              <Spinner label={item.status} />
            </span>
            <span className="indicator-strip__label" aria-hidden="true">
              {item.label}
            </span>
          </span>
        </div>
      ))}
      {rail?.last && <div className="indicator-strip__slot">{rail.last}</div>}
      {!rail && !ordered.length && (
        <span className="indicator-strip__quiet">No extra indicators</span>
      )}
      {view !== null && (
        <Modal
          title={selected?.dialogTitle ?? 'Indicators · ' + dayLabel}
          onClose={() => setView(null)}
          className="indicator-dialog"
          scrollable
        >
          {selected ? (
            <Suspense fallback={<LoadingState label="Opening details…" />}>
              {selected.details()}
            </Suspense>
          ) : ordered.length ? (
            <Accordion
              lazy
              itemClassName="alert-briefing__item"
              summaryClassName="alert-briefing__summary"
              items={ordered.map((item) => ({
                id: item.id,
                title: (
                  <AlertSummary
                    icon={item.icon}
                    label={item.source}
                    tone={item.tone}
                    headline={item.description}
                    preview={item.label}
                  />
                ),
                content: (
                  <div className="indicator-dialog__detail">
                    <Suspense fallback={<LoadingState label="Opening details…" />}>
                      {item.details()}
                    </Suspense>
                  </div>
                ),
              }))}
            />
          ) : (
            <p>
              These indicators are no longer available. Close this dialog to check the calendar.
            </p>
          )}
        </Modal>
      )}
    </div>
  )
}
