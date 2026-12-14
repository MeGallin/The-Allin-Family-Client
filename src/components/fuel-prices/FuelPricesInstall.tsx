import { useRef, useState } from 'react'
import { useAppDispatch, useAppStore } from '../../app/store-hooks'
import { useWidgets } from '../../features/widgets/useWidgets'
import { executeWidgetWrite } from '../../features/widgets/widgets-actions'
import { widgetsApi } from '../../services/widgets-query'
import { Spinner } from '../ui/Spinner'
import { Modal } from '../ui/Modal'

export default function FuelPricesInstall({
  onClose,
  onInstalled,
}: {
  onClose: () => void
  onInstalled: (id: string) => void
}) {
  const api = useWidgets()
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const key = useRef(crypto.randomUUID())
  const [saving, setSaving] = useState(false)
  return (
    <Modal title="Install Fuel Prices" busy={api.pending || saving} onClose={onClose}>
      <p>
        Compare nearby petrol and diesel prices. Your weather town can show local prices on Home and
        flag price changes for you.
      </p>
      <p className="note">
        If you search by postcode, it goes to Postcodes.io to locate nearby stations. Fuel activity
        isn’t shared with family. Home fuel settings and comparisons stay on this browser.
      </p>
      {api.error && (
        <p role="alert" className="error">
          {api.error}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          disabled={saving || api.pending || api.offline}
          aria-busy={saving || api.pending || undefined}
          onClick={async () => {
            if (saving || api.pending) return
            setSaving(true)
            const ownerId = api.ownerId
            const saved = await dispatch(
              executeWidgetWrite({
                action: 'add',
                body: {
                  kind: 'fuel-prices',
                  title: 'Fuel Prices',
                  visibility: 'private',
                  requestKey: key.current,
                },
              }),
            )
            if (saved && store.getState().auth.user?.id === ownerId) {
              const installed = widgetsApi.endpoints.getWidgets
                .select(ownerId!)(store.getState())
                .data?.widgets.find((widget) => widget.kind === 'fuel-prices')
              if (installed) onInstalled(installed.id)
            }
            setSaving(false)
          }}
        >
          {(saving || api.pending) && <Spinner size="xs" />}
          {saving || api.pending ? 'Installing…' : 'Install personal Fuel Prices'}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={saving || api.pending}
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </Modal>
  )
}
