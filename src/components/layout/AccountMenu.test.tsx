import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { AccountMenu } from './AccountMenu'
import { testUser } from '../../test/fixtures'

it('keeps account navigation open within the group and dismisses when focus leaves', () => {
  render(
    <MemoryRouter>
      <AccountMenu
        user={testUser}
        onChangePassword={vi.fn()}
        onLogout={vi.fn()}
        loggingOut={false}
      />
      <button>Outside</button>
    </MemoryRouter>,
  )
  const summary = screen
    .getByText(testUser.familyName, { selector: '.account-menu__name' })
    .closest('summary')!
  const menu = summary.closest('details')!
  menu.open = true
  const profile = screen.getByRole('link', { name: 'Your profile' })
  fireEvent.blur(summary, { relatedTarget: profile })
  expect(menu.open).toBe(true)
  const outside = screen.getByRole('button', { name: 'Outside' })
  outside.focus()
  fireEvent.blur(profile, { relatedTarget: outside })
  expect(menu.open).toBe(false)
  expect(document.activeElement).toBe(outside)
})

it('keeps the account trigger stable while showing profile sync or sign-out progress', () => {
  const menus = (syncingProfile: boolean, loggingOut: boolean) => (
    <MemoryRouter>
      <AccountMenu
        user={testUser}
        onChangePassword={vi.fn()}
        onLogout={vi.fn()}
        loggingOut={loggingOut}
        syncingProfile={syncingProfile}
      />
    </MemoryRouter>
  )
  const view = render(menus(true, false))
  const summary = screen.getByLabelText('Account options for ' + testUser.familyName)
  summary.focus()
  expect(screen.getByRole('status', { name: 'Updating your profile' })).toBeTruthy()
  view.rerender(menus(true, true))
  expect(screen.getByRole('status', { name: 'Signing out' })).toBeTruthy()
  expect(screen.queryByRole('status', { name: 'Updating your profile' })).toBeNull()
  expect(document.activeElement).toBe(summary)
  view.rerender(menus(false, false))
  expect(screen.queryByRole('status')).toBeNull()
  expect(document.activeElement).toBe(summary)
})
