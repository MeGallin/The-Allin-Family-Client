import { useEffect, useRef, useState, type RefObject } from 'react'

export function useManualRefresh<Control extends string>(
  refresh: () => Promise<void>,
  blocked: boolean,
  fallback?: RefObject<HTMLButtonElement | null>,
) {
  const [refreshingFrom, setRefreshingFrom] = useState<Control | null>(null)
  const lastFocused = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (refreshingFrom || !lastFocused.current) return
    const removed = !lastFocused.current.isConnected
    lastFocused.current = null
    if (removed && document.activeElement === document.body)
      fallback?.current?.focus({ preventScroll: true })
  }, [fallback, refreshingFrom])

  async function refreshFrom(control: Control, trigger?: HTMLButtonElement) {
    if (blocked || refreshingFrom) return
    setRefreshingFrom(control)
    try {
      await refresh()
    } finally {
      if (trigger && document.activeElement === trigger) lastFocused.current = trigger
      setRefreshingFrom(null)
    }
  }

  return { refreshingFrom, refreshFrom }
}
