import { useEffect, useRef, useState } from 'react'
import { messageFor } from '../../../lib/errors'
import { getAdvertMetadataExport } from '../../../services/advertising-api'
import { BusyButtonContent } from '../../ui/BusyButtonContent'

export function AdvertMetadataExport() {
  const active = useRef<AbortController | null>(null)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => active.current?.abort(), [])

  async function download() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setExporting(true)
    setError('')
    try {
      const blob = await getAdvertMetadataExport(controller.signal)
      if (controller.signal.aborted) return
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      try {
        link.href = url
        link.download = 'advertising-settings.json'
        link.hidden = true
        document.body.append(link)
        link.click()
      } finally {
        link.remove()
        // Let the browser take ownership of the download before releasing the URL.
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(messageFor(failure))
    } finally {
      active.current = null
      if (!controller.signal.aborted) setExporting(false)
    }
  }

  return (
    <div>
      <button
        type="button"
        className="secondary"
        disabled={exporting}
        aria-busy={exporting}
        onClick={() => void download()}
      >
        <BusyButtonContent busy={exporting} busyLabel="Exporting configuration metadata…">
          Export configuration metadata
        </BusyButtonContent>
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
