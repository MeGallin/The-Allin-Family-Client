import type { ReactNode } from 'react'
import { Spinner } from './Spinner'
import './BusyButtonContent.css'

export function BusyButtonContent({
  busy,
  busyLabel,
  children,
  icon,
}: {
  busy: boolean
  busyLabel?: ReactNode
  children?: ReactNode
  icon?: ReactNode
}) {
  const changesLabel = busyLabel != null && busyLabel !== children

  return (
    <span className="busy-button-content" data-busy={busy}>
      <span className="busy-button-content__icon">
        <span className="busy-button-content__placeholder" />
        {icon != null && (
          <span className="busy-button-content__idle" aria-hidden={busy}>
            {icon}
          </span>
        )}
        {busy && <Spinner size="xs" />}
      </span>
      {changesLabel ? (
        <span className="busy-button-content__label">
          {children != null && (
            <span className="busy-button-content__idle" aria-hidden={busy}>
              {children}
            </span>
          )}
          <span className="busy-button-content__pending" aria-hidden={!busy}>
            {busyLabel}
          </span>
        </span>
      ) : (
        children != null && <span>{children}</span>
      )}
    </span>
  )
}
