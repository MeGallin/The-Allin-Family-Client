import { act, fireEvent, render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { createAppStore } from '../../app/store'
import { DraftProtectionProvider } from '../../features/drafts/DraftProtection'
import { MemoriesSync } from '../../features/memories/MemoriesSync'
import type { FamilyMemory } from '../../features/memories/types'
import { deferred, jsonResponse } from '../../test/fixtures'
import MemoriesPage from './MemoriesPage'

const memory: FamilyMemory = {
  id: '999',
  title: 'Synthetic family picnic',
  story: 'A picnic in the park.',
  photoWidth: null,
  photoHeight: null,
  photoKey: null,
  photoAlt: '',
  version: 1,
  createdBy: { id: 1, displayName: 'Test Author' },
  updatedBy: { id: 1, displayName: 'Test Author' },
  createdAt: '2026-12-14T10:00:00Z',
  updatedAt: '2026-12-14T10:00:00Z',
  reactions: 0,
  liked: false,
}

function openMemories(link: string) {
  const router = createMemoryRouter(
    [
      {
        path: '/memories',
        element: (
          <DraftProtectionProvider>
            <MemoriesSync onSessionExpired={vi.fn()} />
            <MemoriesPage />
          </DraftProtectionProvider>
        ),
      },
    ],
    { initialEntries: ['/memories' + link] },
  )
  return {
    router,
    ...render(
      <Provider store={createAppStore()}>
        <RouterProvider router={router} />
      </Provider>,
    ),
  }
}

describe.each([
  ['edit', 'Edit this memory'],
  ['remove', 'Remove this memory?'],
])('%s memory deep links', (action, dialogName) => {
  it.each(['missing', 'available'] as const)(
    'preserves the link through a failed retry and handles a result where the memory is %s',
    async (outcome) => {
      const failedRetry = deferred<Response>()
      const successfulRetry = deferred<Response>()
      const fetchMemories = vi
        .fn(async () => jsonResponse({ error: 'Unexpected memories read' }, 503))
        .mockImplementationOnce(async () => jsonResponse({ error: 'Album unavailable' }, 503))
        .mockImplementationOnce(() => failedRetry.promise)
        .mockImplementationOnce(() => successfulRetry.promise)
      vi.stubGlobal('fetch', fetchMemories)

      const link = '?' + action + '=' + memory.id
      const { router, container } = openMemories(link)
      await screen.findByText('Album unavailable')
      expect(screen.queryByText(/no longer available/)).toBeNull()
      expect(container.querySelector('.spinner')).toBeNull()

      const refresh = screen.getByRole<HTMLButtonElement>('button', { name: 'Refresh memories' })
      const retry = screen.getByRole<HTMLButtonElement>('button', { name: 'Try again' })
      await act(async () => {
        fireEvent.click(retry)
      })
      expect(fetchMemories).toHaveBeenCalledTimes(2)
      expect(router.state.location.search).toBe(link)
      expect(screen.getByRole('button', { name: 'Try again' })).toBe(retry)
      expect(retry.disabled).toBe(true)
      expect(retry.getAttribute('aria-busy')).toBe('true')
      expect(retry.querySelector('.spinner')).toBeTruthy()
      expect(container.querySelectorAll('.spinner')).toHaveLength(1)
      expect(refresh.disabled).toBe(true)
      expect(screen.queryByText('Make room for a memory')).toBeNull()
      expect(screen.queryByText(/no longer available/)).toBeNull()

      await act(async () => {
        failedRetry.resolve(jsonResponse({ error: 'Album still unavailable' }, 503))
      })
      await screen.findByText('Album still unavailable')
      expect(screen.getByRole('button', { name: 'Try again' })).toBe(retry)
      expect(retry.disabled).toBe(false)
      expect(refresh.disabled).toBe(false)
      expect(container.querySelector('.spinner')).toBeNull()
      expect(screen.queryByText(/no longer available/)).toBeNull()
      expect(router.state.location.search).toBe(link)

      fireEvent.click(retry)
      expect(fetchMemories).toHaveBeenCalledTimes(3)
      await act(async () => {
        successfulRetry.resolve(
          jsonResponse({ memories: outcome === 'available' ? [memory] : [], activity: [] }),
        )
      })

      if (outcome === 'available') {
        expect(await screen.findByRole('dialog', { name: dialogName })).toBeTruthy()
        expect(screen.queryByText(/no longer available/)).toBeNull()
      } else {
        expect(await screen.findByText(/no longer available/)).toBeTruthy()
        expect(screen.queryByRole('dialog')).toBeNull()
      }
      expect(router.state.location.search).toBe(link)
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
      expect(container.querySelector('.spinner')).toBeNull()
    },
  )
})
