import { Check, Moon, Palette, Sun } from 'lucide-react'
import { useId } from 'react'
import { useThemePreference } from '../../features/appearance/useAppearance'
import { Icon } from '../ui/Icon'
import { AccentPicker } from './AccentPicker'
import './ProfileAppearance.css'

const modes = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const

export function ProfileAppearance({ name }: { name: string }) {
  const modeGroup = useId()
  const { mode, modePersisted, choose } = useThemePreference()
  return (
    <div className="profile-appearance">
      <div className="profile-appearance__preview" aria-hidden="true">
        <span className="profile-appearance__orbit" />
        <span className="profile-appearance__initial">
          {Array.from(name.trim())[0]?.toLocaleUpperCase()}
        </span>
        <span className="profile-appearance__sample">
          <Icon icon={Check} />
          Appearance preview
        </span>
      </div>
      <fieldset className="preference-group profile-appearance__modes">
        <legend>Colour scheme</legend>
        <div className="profile-appearance__choices">
          {modes.map(({ value, label, icon }) => (
            <label className="profile-appearance__mode" key={value}>
              <input
                type="radio"
                name={modeGroup}
                value={value}
                checked={mode === value}
                onChange={() => choose(value)}
              />
              <Icon icon={icon} />
              {label}
            </label>
          ))}
        </div>
        {!modePersisted && (
          <p className="note" role="status">
            This colour scheme applies for this visit. Your browser couldn't save the choice.
          </p>
        )}
      </fieldset>
      <AccentPicker compact />
      <p className="profile-appearance__scope">
        <Icon icon={Palette} />
        These choices are personal to your account in this browser.
      </p>
    </div>
  )
}
