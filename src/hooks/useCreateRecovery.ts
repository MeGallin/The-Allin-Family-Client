import { useRef, useState } from 'react'
import type { WriteFailureHandler } from '../app/execute-write'
import { serializableError } from '../services/shopping-query'

type Send<T> = (attempt: T, onFailure: WriteFailureHandler) => Promise<boolean>

/** Retain one create intent until its uncertain response is resolved by an explicit retry. */
export function useCreateRecovery<T>(send: Send<T>) {
  const retained = useRef<T | null>(null)
  const running = useRef(false)
  const [uncertain, setUncertain] = useState(false)

  async function run(attempt: T) {
    if (running.current) return false
    running.current = true
    const submitted = retained.current ?? attempt
    let unknown = retained.current !== null
    const failed: WriteFailureHandler = ({ status }) => {
      unknown ||= status === 0 || status === 408 || status >= 500
    }
    try {
      const saved = await send(submitted, failed)
      retained.current = saved || !unknown ? null : submitted
      setUncertain(retained.current !== null)
      return saved
    } catch (error) {
      failed(serializableError(error))
      retained.current = unknown ? submitted : null
      setUncertain(unknown)
      return false
    } finally {
      running.current = false
    }
  }

  return {
    uncertain,
    run,
    retry: () => (retained.current === null ? Promise.resolve(false) : run(retained.current)),
  }
}
