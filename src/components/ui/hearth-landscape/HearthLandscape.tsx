import './HearthLandscape.css'

export function HearthLandscape({ className = '' }: { className?: string }) {
  return <div className={`hearth-landscape ${className}`} aria-hidden="true" />
}
