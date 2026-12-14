import type { LucideIcon } from 'lucide-react'
import { Icon } from './Icon'
import { Spinner } from './Spinner'
import './ActionIndicator.css'

export function ActionIndicator({ busy, icon }: { busy: boolean; icon?: LucideIcon }) {
  return (
    <span className="action-indicator" aria-hidden="true">
      {busy ? <Spinner size="md" /> : icon && <Icon icon={icon} />}
    </span>
  )
}
