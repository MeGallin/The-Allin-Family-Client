import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { RefreshButton } from './RefreshButton'
import { Spinner } from './Spinner'

it('announces a labelled spinner while decorative button spinners stay out of the accessibility tree', () => {
  const press = vi.fn()
  const view = render(
    <>
      <Spinner label="Refreshing weather warnings" />
      <RefreshButton busy label="Refresh warnings" onClick={press} />
    </>,
  )
  expect(screen.getByRole('status', { name: 'Refreshing weather warnings' })).toBeTruthy()
  const button = screen.getByRole('button', { name: 'Refresh warnings' }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  expect(button.getAttribute('aria-busy')).toBe('true')
  expect(button.querySelector('.spinner')?.getAttribute('aria-hidden')).toBe('true')
  fireEvent.click(button)
  expect(press).not.toHaveBeenCalled()
  view.rerender(<RefreshButton disabled label="Refresh warnings" onClick={press} />)
  const disabled = screen.getByRole('button', { name: 'Refresh warnings' }) as HTMLButtonElement
  expect(disabled.disabled).toBe(true)
  expect(disabled.querySelector('.spinner')).toBeNull()
  view.rerender(<RefreshButton label="Refresh warnings" onClick={press} />)
  fireEvent.click(screen.getByRole('button', { name: 'Refresh warnings' }))
  expect(press).toHaveBeenCalledOnce()
})
