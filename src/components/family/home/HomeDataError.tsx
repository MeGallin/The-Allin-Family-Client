import { BusyButtonContent } from '../../ui/BusyButtonContent'

/** Cached summaries can remain visible when a background refresh fails. */
export function HomeDataError({
  error,
  retry,
  busy = false,
}: {
  error: string
  retry: () => void
  busy?: boolean
}) {
  if (!error && !busy) return null
  return (
    <div className="home-data-error" role="alert">
      {error && <p>{error}</p>}
      <button
        type="button"
        className="secondary"
        onClick={retry}
        disabled={busy}
        aria-busy={busy || undefined}
      >
        <BusyButtonContent busy={busy}>Try again</BusyButtonContent>
      </button>
    </div>
  )
}
