import { Spinner } from './Spinner'
import './LoadingState.css'

export function LoadingState({ label = 'Loading your family space…' }: { label?: string }) {
  return (
    <div className="loading-state" role="status">
      <Spinner size="md" />
      <span>{label}</span>
    </div>
  )
}
