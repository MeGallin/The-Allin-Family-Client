import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { deferred, jsonResponse } from '../../../test/fixtures'
import { AdvertMetadataExport } from './AdvertMetadataExport'

it('keeps export progress local, retries after failure and releases the downloaded JSON URL', async () => {
  const failed = deferred<Response>()
  const succeeded = deferred<Response>()
  const fetchExport = vi
    .fn()
    .mockReturnValueOnce(failed.promise)
    .mockReturnValueOnce(succeeded.promise)
  vi.stubGlobal('fetch', fetchExport)
  const objectUrl = 'blob:synthetic-advertising-settings'
  const createObjectURL = vi.fn((_blob: Blob) => objectUrl)
  const revokeObjectURL = vi.fn()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = createObjectURL
      static revokeObjectURL = revokeObjectURL
    },
  )
  const clicked = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked(this.download, this.href, this.isConnected)
  })
  render(<AdvertMetadataExport />)

  const button = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Export configuration metadata',
  })
  fireEvent.click(button)
  expect(button.getAttribute('aria-busy')).toBe('true')
  expect(button.querySelector('.spinner--xs')).toBeTruthy()
  expect(button.disabled).toBe(true)
  fireEvent.click(button)
  expect(fetchExport).toHaveBeenCalledTimes(1)
  expect(fetchExport).toHaveBeenLastCalledWith(
    '/api/admin/advertising/export',
    expect.objectContaining({
      credentials: 'same-origin',
      cache: 'no-store',
      method: 'GET',
      headers: { Accept: 'application/json' },
    }),
  )

  await act(async () => failed.resolve(jsonResponse({ error: 'Export unavailable' }, 503)))
  expect(screen.getByRole('alert').textContent).toBe('Export unavailable')
  expect(button.disabled).toBe(false)
  expect(button.querySelector('.spinner')).toBeNull()
  expect(clicked).not.toHaveBeenCalled()

  fireEvent.click(button)
  expect(screen.queryByRole('alert')).toBeNull()
  const payload = { schema: 1 }
  await act(async () =>
    succeeded.resolve(
      jsonResponse(payload, 200, {
        'Content-Type': 'application/json; charset=utf-8',
      }),
    ),
  )
  await waitFor(() =>
    expect(clicked).toHaveBeenCalledWith('advertising-settings.json', objectUrl, true),
  )
  const [saved] = createObjectURL.mock.calls[0]
  expect(saved.type).toMatch(/^application\/json/)
  expect(await saved.text()).toBe(JSON.stringify(payload))
  expect(document.querySelector('a[download]')).toBeNull()
  expect(button.disabled).toBe(false)
  await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith(objectUrl), {
    timeout: 2500,
  })
})

it('cancels a pending export when leaving the panel', async () => {
  const response = deferred<Response>()
  const fetchExport = vi.fn((_url: string, _options: RequestInit) => response.promise)
  vi.stubGlobal('fetch', fetchExport)
  const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
  const view = render(<AdvertMetadataExport />)
  fireEvent.click(screen.getByRole('button', { name: 'Export configuration metadata' }))
  const [, options] = fetchExport.mock.calls[0]
  view.unmount()
  expect(options.signal?.aborted).toBe(true)
  await act(async () => response.resolve(jsonResponse({ schema: 1 })))
  expect(clicked).not.toHaveBeenCalled()
})
