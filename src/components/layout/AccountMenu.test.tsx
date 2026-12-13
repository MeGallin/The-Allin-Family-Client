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
