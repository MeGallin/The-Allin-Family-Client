import { RefreshCw } from 'lucide-react'
import { Icon } from './Icon'
import { Spinner } from './Spinner'

export function RefreshButton({
  label,
  disabled = false,
  busy = false,
  onClick,
}: {
  label: string
  disabled?: boolean
  busy?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="icon-button"
      aria-label={label}
      title={label}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick}
    >
      {busy ? <Spinner size="md" /> : <Icon icon={RefreshCw} />}
    </button>
  )
}
