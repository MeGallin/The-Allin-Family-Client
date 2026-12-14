import { useEffect, useRef } from 'react'
import { ChevronDown, Grid2X2, KeyRound, LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { Link } from 'react-router'
import type { FamilyUser } from '../../types/auth'
import { Icon } from '../ui/Icon'
import { Spinner } from '../ui/Spinner'
import './AccountMenu.css'

type Props = {
  user: FamilyUser
  onChangePassword: () => void
  onLogout: () => void
  loggingOut: boolean
  syncingProfile?: boolean
}

export function AccountMenu({
  user,
  onChangePassword,
  onLogout,
  loggingOut,
  syncingProfile,
}: Props) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !ref.current?.contains(event.target) && ref.current)
        ref.current.open = false
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && ref.current?.open) {
        ref.current.open = false
        ref.current.querySelector('summary')?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  function close() {
    if (ref.current) ref.current.open = false
  }
  return (
    <details
      className="account-menu"
      ref={ref}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close()
      }}
    >
      <summary aria-label={'Account options for ' + user.familyName}>
        {loggingOut ? (
          <Spinner label="Signing out" />
        ) : syncingProfile ? (
          <Spinner label="Updating your profile" />
        ) : (
          <Icon icon={UserRound} className="account-menu__person" />
        )}
        <span className="account-menu__name">{user.familyName}</span>
        <Icon icon={ChevronDown} className="account-menu__chevron" />
      </summary>
      <div className="account-menu__popover">
        <p className="account-menu__identity">
          Signed in as <strong>{user.familyName}</strong>
        </p>
        <Link to="/profile" onClick={close}>
          <Icon icon={UserRound} />
          Your profile
        </Link>
        <Link to="/my-space" onClick={close}>
          <Icon icon={Grid2X2} />
          Widgets
        </Link>
        {user.role === 'admin' && (
          <Link to="/admin" onClick={close}>
            <Icon icon={ShieldCheck} />
            Administration
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            close()
            onChangePassword()
          }}
        >
          <Icon icon={KeyRound} />
          Change password
        </button>
        <button
          type="button"
          className="account-menu__signout"
          disabled={loggingOut}
          onClick={() => {
            close()
            onLogout()
          }}
        >
          <Icon icon={LogOut} />
          {loggingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </details>
  )
}
