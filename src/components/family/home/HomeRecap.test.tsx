import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import { HomeRecap } from './HomeRecap'

const state = vi.hoisted(() => ({
  refetch: vi.fn(),
  review: vi.fn(),
  fetchError: undefined as unknown,
  reviewError: undefined as unknown,
  empty: false,
}))
vi.mock('../../../services/home-recap-query', () => ({
  homeRecapApi: {
    useGetHomeRecapQuery: () => ({
      currentData: {
        throughId: '17',
        items: state.empty
          ? []
          : [
              {
                id: '17',
                source: 'calendar',
                recordId: '3',
                title: 'Removed fixture',
                change: 'Removed',
                actor: 'Example',
                occurredAt: '2026-12-13T12:00:00Z',
                removed: true,
              },
            ],
      },
      error: state.fetchError,
      isLoading: false,
      isFetching: false,
      refetch: state.refetch,
    }),
    useReviewHomeRecapMutation: () => [
      state.review,
      { error: state.reviewError, isLoading: false, originalArgs: { throughId: '12' } },
    ],
  },
}))
beforeEach(() => {
  state.empty = false
  state.fetchError = undefined
  state.reviewError = undefined
  state.refetch.mockReset()
  state.review.mockReset()
})
function mount() {
  render(
    <MemoryRouter>
      <HomeRecap ownerId={1} />
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: /Since your last visit/ }))
}
it('opens the calendar for a removed calendar entry without a date', () => {
  mount()
  expect(screen.getByRole('link', { name: 'Open calendar' }).getAttribute('href')).toBe('/calendar')
})
it('retries reading after a read failure', () => {
  state.fetchError = { status: 0, message: 'Read unavailable' }
  mount()
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(state.refetch).toHaveBeenCalledOnce()
  expect(state.review).not.toHaveBeenCalled()
})
it('offers the failed mark action again without disguising it as a refresh', () => {
  state.reviewError = { status: 0, message: 'Save unavailable' }
  mount()
  expect(screen.getByRole('alert').textContent).toContain('Couldn’t mark these updates reviewed')
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Try marking reviewed again' }))
  expect(state.review).toHaveBeenCalledWith({ throughId: '12' })
  expect(state.refetch).not.toHaveBeenCalled()
})

it('returns keyboard focus when a successful retry removes the only focused action', () => {
  state.empty = true
  state.reviewError = { status: 0, message: 'Save unavailable' }
  const view = render(
    <MemoryRouter>
      <HomeRecap ownerId={1} />
    </MemoryRouter>,
  )
  const trigger = screen.getByRole('button', { name: /Since your last visit/ })
  fireEvent.click(trigger)
  const retry = screen.getByRole('button', { name: 'Try marking reviewed again' })
  retry.focus()
  fireEvent.click(retry)
  state.reviewError = undefined
  view.rerender(
    <MemoryRouter>
      <HomeRecap ownerId={1} />
    </MemoryRouter>,
  )
  expect(document.activeElement).toBe(trigger)
})
