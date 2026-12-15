import { LoaderCircle } from 'lucide-react'
import './Spinner.css'

export function Spinner({
  size = 'sm',
  label,
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg'
  label?: string
}) {
  return (
    <span
      className={'loading-indicator-delay spinner spinner--' + size}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <LoaderCircle strokeWidth={2} aria-hidden="true" focusable="false" />
      {label && <span className="sr-only">{label}</span>}
    </span>
  )
}
