import { useState, type FormEvent } from 'react'
import {
  FUEL_GRADES,
  FUEL_RADII,
  fuelRadius,
  isFuelThreshold,
  readFuelHomeSettings,
  saveFuelHomeSettings,
} from '../../features/fuel-prices/home-fuel'

export function FuelHomePreferences({ ownerId, widgetId }: { ownerId: number; widgetId: string }) {
  const scope = { ownerId, widgetId }
  const [settings, setSettings] = useState(() => readFuelHomeSettings(scope))
  const [threshold, setThreshold] = useState(String(settings.threshold))
  const [feedback, setFeedback] = useState('')
  const [failed, setFailed] = useState(false)
  function submit(event: FormEvent) {
    event.preventDefault()
    const value = Number(threshold)
    const saved =
      isFuelThreshold(value) && saveFuelHomeSettings(scope, { ...settings, threshold: value })
    setFailed(!saved)
    setFeedback(
      saved
        ? 'Saved for Home on this browser.'
        : isFuelThreshold(value)
          ? 'Couldn’t save your Home settings on this browser.'
          : 'Enter a threshold between 0.1 and 500 pence.',
    )
  }

  return (
    <details className="fuel-prices__help">
      <summary>Fuel prices on Home</summary>
      <form className="fuel-prices__form fuel-prices__settings" onSubmit={submit}>
        <label>
          Home radius
          <select
            value={settings.radiusMiles}
            onChange={(event) => {
              setSettings({ ...settings, radiusMiles: fuelRadius(Number(event.target.value)) })
              setFeedback('')
            }}
          >
            {FUEL_RADII.map((radius) => (
              <option key={radius} value={radius}>
                {radius} {radius === 1 ? 'mile' : 'miles'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Calendar fuel
          <select
            value={settings.preferredGrade}
            onChange={(event) => {
              setSettings({
                ...settings,
                preferredGrade: event.target.value === 'B7_STANDARD' ? 'B7_STANDARD' : 'E10',
              })
              setFeedback('')
            }}
          >
            {FUEL_GRADES.map(([grade, label]) => (
              <option key={grade} value={grade}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Price change threshold (p/litre)
          <input
            type="number"
            min="0.1"
            max="500"
            step="any"
            required
            inputMode="decimal"
            value={threshold}
            onChange={(event) => {
              setThreshold(event.target.value)
              setFeedback('')
            }}
          />
        </label>
        <div className="fuel-prices__actions">
          <button type="submit" className="secondary">
            Save Home settings
          </button>
        </div>
        <p className="note">
          Home uses your weather town. Today’s calendar shows the fuel you choose here. Settings and
          price comparisons stay on this browser.
        </p>
        {feedback && (
          <p className={failed ? 'error' : 'note'} role={failed ? 'alert' : 'status'}>
            {feedback}
          </p>
        )}
      </form>
    </details>
  )
}
