import { NonogramSync } from '../nonograms/NonogramSync'
import { nonogramPending, nonogramUiReset } from '../../features/nonograms/nonograms-ui-slice'
import { useAppDispatch, useAppSelector } from '../../app/store-hooks'
import { Modal } from '../ui/Modal'
import { Suspense, useLayoutEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { PanelTopClose, PanelTopOpen, ShieldCheck } from 'lucide-react'
import type { FamilyUser } from '../../types/auth'
import { Icon } from '../ui/Icon'
import { AccountMenu } from './AccountMenu'
import { FamilyNavigation } from './FamilyNavigation'
import { LoadingState } from '../ui/LoadingState'
import { Spinner } from '../ui/Spinner'
import { PageErrorBoundary } from '../ui/PageErrorBoundary'
import { PendingRemovals } from '../removals/PendingRemovals'
import { FamilyBrand } from '../brand/FamilyBrand'
import { FamilyFooter } from '../brand/FamilyFooter'
import { CockatielMascot } from '../mascot/CockatielMascot'
import { CurrentClock } from '../ui/current-clock/CurrentClock'
import { activeBuiltinWidget } from '../../features/widgets/builtin-widgets'
import './FamilyLayout.css'

type Props = {
  user: FamilyUser
  onChangePassword: () => void
  onLogout: () => void
  loggingOut: boolean
  error: string
}

export function FamilyLayout({ user, onChangePassword, onLogout, loggingOut, error }: Props) {
  const nonogram = useAppSelector((state) => state.nonogramUi)
  const dispatch = useAppDispatch()
  const [accountTransition, setAccountTransition] = useState<'password' | 'logout' | null>(null)
  function requestAccountTransition(kind: 'password' | 'logout') {
    if (nonogramPending(nonogram)) setAccountTransition(kind)
    else if (kind === 'password') onChangePassword()
    else onLogout()
  }
  const [navigationCompact, setNavigationCompact] = useState(true)
  const location = useLocation()
  const tool =
    location.pathname === '/my-space'
      ? activeBuiltinWidget(new URLSearchParams(location.search))?.id
      : undefined
  useLayoutEffect(() => {
    document.getElementById('family-content')?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname, tool])

  return (
    <div className="family-layout" data-navigation-compact={navigationCompact}>
      {accountTransition && (
        <Modal title="Unsaved puzzle marks" onClose={() => setAccountTransition(null)}>
          <p role="status">
            {nonogram.busy && <Spinner size="xs" />}{' '}
            {nonogram.busy
              ? 'Wait for your Nonograms save to finish before continuing.'
              : 'Your Nonograms marks have not all been saved. Keep your puzzle to retry saving, or discard any unsaved marks to continue.'}
          </p>
          <div className="actions">
            <button type="button" onClick={() => setAccountTransition(null)}>
              Keep puzzle
            </button>
            <button
              type="button"
              className="secondary"
              disabled={nonogram.busy}
              onClick={() => {
                dispatch(nonogramUiReset())
                setAccountTransition(null)
                if (accountTransition === 'password') onChangePassword()
                else onLogout()
              }}
            >
              {accountTransition === 'password'
                ? 'Discard and change password'
                : 'Sign out and discard'}
            </button>
          </div>
        </Modal>
      )}
      <a className="skip-link" href="#family-content">
        Skip to content
      </a>
      <header className="family-layout__header">
        <div className="family-layout__header-inner">
          <div className="family-layout__identity">
            <Link to="/" className="family-brand" aria-label="The Allin Family home">
              <FamilyBrand size="small" />
            </Link>
            <CockatielMascot className="family-layout__mascot" />
          </div>
          <div className="family-layout__navigation">
            <div id="family-navigation-content" className="family-layout__navigation-content">
              <FamilyNavigation compact={navigationCompact} familyName={user.familyName} />
              {user.role === 'admin' && (
                <NavLink
                  to="/admin"
                  className="family-navigation__link family-layout__admin"
                  aria-label="Administration"
                  title="Administration"
                >
                  <Icon icon={ShieldCheck} />
                  {!navigationCompact && <span>Administration</span>}
                </NavLink>
              )}
            </div>
            <button
              type="button"
              className="icon-button family-layout__navigation-toggle"
              aria-label={navigationCompact ? 'Expand navigation' : 'Collapse navigation'}
              title={navigationCompact ? 'Expand navigation' : 'Collapse navigation'}
              aria-expanded={!navigationCompact}
              aria-controls="family-navigation-content"
              onClick={() => setNavigationCompact((compact) => !compact)}
            >
              <Icon icon={navigationCompact ? PanelTopOpen : PanelTopClose} />
            </button>
          </div>
          <div className="family-layout__utilities">
            <CurrentClock ownerId={user.id} compact />
            <AccountMenu
              user={user}
              onChangePassword={() => requestAccountTransition('password')}
              onLogout={() => requestAccountTransition('logout')}
              loggingOut={loggingOut}
            />
          </div>
        </div>
      </header>
      <div className="family-layout__workspace">
        <main id="family-content" className="family-layout__content" tabIndex={-1}>
          <PendingRemovals />
          <NonogramSync />
          {error && (
            <p className="feedback feedback--error" role="alert">
              {error}
            </p>
          )}
          <PageErrorBoundary>
            <Suspense fallback={<LoadingState label="Opening this page…" />}>
              <Outlet />
            </Suspense>
          </PageErrorBoundary>
        </main>
        <div className="family-layout__footer">
          <FamilyFooter />
        </div>
        <FamilyNavigation mobile familyName={user.familyName} />
      </div>
    </div>
  )
}
