import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { FamilyWidget } from '../../features/widgets/types'
import { WidgetLibrary } from './WidgetLibrary'
import { widgetCatalogue } from '../../features/widgets/widget-catalogue'

const installation = (id: string, overrides: Partial<FamilyWidget> = {}): FamilyWidget => ({
  id,
  kind: 'dinner-spinner',
  title: 'Saved wheel ' + id,
  visibility: 'family',
  owner: { id: 1, name: 'Dad' },
  version: 1,
  hidden: false,
  createdAt: '2026-10-24T12:00:00Z',
  updatedAt: '2026-10-24T12:00:00Z',
  meals: [],
  spins: [],
  publications: [],
  ...overrides,
})
function mount(overrides: Partial<Parameters<typeof WidgetLibrary>[0]> = {}) {
  const onAdd = vi.fn()
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <WidgetLibrary
            onAdd={onAdd}
            onAddWhere={vi.fn()}
            onShow={vi.fn()}
            installations={[]}
            loading={false}
            error={false}
            nonograms={{
              installed: false,
              ready: true,
              loading: false,
              removing: false,
              onInstall: vi.fn(),
            }}
            sudoku={{
              installed: false,
              ready: true,
              loading: false,
              removing: false,
              onInstall: vi.fn(),
            }}
            focus={{
              installed: false,
              ready: true,
              loading: false,
              removing: false,
              onInstall: vi.fn(),
            }}
            word={{
              installed: false,
              ready: true,
              loading: false,
              removing: false,
              onInstall: vi.fn(),
            }}
            {...overrides}
          />
        ),
      },
    ],
    { initialEntries: ['/my-space?view=library'] },
  )
  render(<RouterProvider router={router} />)
  return { onAdd, router }
}
function detail(name: string) {
  fireEvent.click(screen.getByRole('button', { name: 'About ' + name }))
  return screen.getByRole('dialog', { name: 'Widget Store' })
}

describe('Widget Store catalogue and real action boundaries', () => {
  it('installs Fuel Prices through its personal action and opens its saved installation', () => {
    const onAddFuel = vi.fn()
    mount({ onAddFuel })
    const dialog = within(detail('Fuel Prices'))
    expect(dialog.getByText('Personal only')).not.toBeNull()
    expect(dialog.queryByText('Your available installations')).toBeNull()
    fireEvent.click(dialog.getByRole('button', { name: 'Install Fuel Prices' }))
    expect(onAddFuel).toHaveBeenCalledOnce()
  })
  it('opens an installed Fuel Prices tool in My widgets', () => {
    mount({
      installations: [
        installation('fuel-personal', {
          kind: 'fuel-prices',
          title: 'Fuel Prices',
          visibility: 'private',
        }),
      ],
    })
    expect(screen.getByRole('link', { name: 'Open Fuel Prices' }).getAttribute('href')).toBe(
      '/my-space?view=widgets&widget=fuel-personal',
    )
    expect(screen.queryByRole('button', { name: 'Install Fuel Prices' })).toBeNull()
  })
  it('resolves featured destinations by ID even after catalogue reordering', () => {
    const catalogue = widgetCatalogue as Array<(typeof widgetCatalogue)[number]>
    const original = [...catalogue]
    catalogue.reverse()
    try {
      mount({ installations: [installation('dinner')] })
      fireEvent.click(screen.getByRole('button', { name: /Give dinner/ }))
      let dialog = within(screen.getByRole('dialog'))
      expect(dialog.getByRole('heading', { name: 'Dinner Spinner' })).not.toBeNull()
      expect(
        dialog.getByRole('link', { name: 'Open Dinner Spinner' }).getAttribute('href'),
      ).toContain('widget=dinner')
      fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
      for (const [name, tool] of [
        ['Shopping List', 'shopping'],
        ['Polls', 'polls'],
      ]) {
        fireEvent.click(screen.getByRole('button', { name: 'Explore ' + name }))
        dialog = within(screen.getByRole('dialog'))
        expect(dialog.getByRole('heading', { name })).not.toBeNull()
        expect(dialog.getByRole('link', { name: 'Open ' + name }).getAttribute('href')).toBe(
          '/my-space?view=family&tool=' + tool,
        )
        fireEvent.click(dialog.getByRole('button', { name: 'Close' }))
      }
    } finally {
      catalogue.splice(0, catalogue.length, ...original)
    }
  })
  it('keeps Nonograms personal, calls its installation flow and never offers saved spinner trials', () => {
    const onInstall = vi.fn()
    mount({
      nonograms: { installed: false, ready: true, loading: false, removing: false, onInstall },
    })
    const dialog = within(detail('Nonograms'))
    expect(dialog.getByText('Personal only')).not.toBeNull()
    expect(dialog.queryByText('Your available installations')).toBeNull()
    fireEvent.click(dialog.getByRole('button', { name: 'Install Nonograms' }))
    expect(onInstall).toHaveBeenCalledOnce()
  })
  it('opens installed built-ins at their canonical tools and offers real Dinner installation', () => {
    const { onAdd, router } = mount()
    expect(screen.getByRole('link', { name: 'Open Shopping List' }).getAttribute('href')).toBe(
      '/my-space?view=family&tool=shopping',
    )
    expect(screen.getByRole('link', { name: 'Open Polls' }).getAttribute('href')).toBe(
      '/my-space?view=family&tool=polls',
    )
    expect(screen.getAllByText('Available · Personal or family')).toHaveLength(2)
    expect(
      (screen.getByRole('button', { name: 'Install Sudoku' }) as HTMLButtonElement).disabled,
    ).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Install Dinner Spinner' }))
    expect(onAdd).toHaveBeenCalledOnce()
    expect(router.state.location.search).toBe('?view=library')
    fireEvent.click(screen.getByRole('link', { name: 'Open Polls' }))
    expect(router.state.location.search).toBe('?view=family&tool=polls')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('uses actual personal/family installs and supports opening each or installing another', () => {
    const { onAdd } = mount({
      installations: [installation('personal', { visibility: 'private' }), installation('family')],
    })
    expect(screen.getByText('Installed · 1 personal, 1 family')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Open Dinner Spinner' }).getAttribute('href')).toBe(
      '/my-space?view=widgets&widget=personal',
    )
    const dialog = within(detail('Dinner Spinner'))
    expect(dialog.getByRole('link', { name: 'Saved wheel personal' }).getAttribute('href')).toBe(
      '/my-space?view=widgets&widget=personal',
    )
    expect(dialog.getByRole('link', { name: 'Saved wheel family' }).getAttribute('href')).toBe(
      '/my-space?view=family&widget=family',
    )
    fireEvent.click(dialog.getByRole('button', { name: 'Install another Dinner Spinner' }))
    expect(onAdd).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })
  it.each(['dinner-spinner', 'where-is-it'] as const)(
    'prefers visible %s and restores hidden entries',
    (kind) => {
      const title = kind === 'dinner-spinner' ? 'Dinner Spinner' : 'Where Is It?'
      const hidden = installation('hidden', { kind, hidden: true })
      const onShow = vi.fn()
      mount({ installations: [hidden, installation('visible', { kind })], onShow })
      expect(screen.getByRole('link', { name: 'Open ' + title }).getAttribute('href')).toContain(
        'widget=visible',
      )
      const dialog = within(detail(title))
      expect(dialog.queryByRole('link', { name: hidden.title })).toBeNull()
      fireEvent.click(dialog.getByRole('button', { name: 'Show ' + hidden.title + ' on shelf' }))
      expect(onShow).toHaveBeenCalledWith(hidden)
    },
  )
  it.each(['dinner-spinner', 'where-is-it'] as const)(
    'offers restore for an all-hidden %s shelf',
    (kind) => {
      const title = kind === 'dinner-spinner' ? 'Dinner Spinner' : 'Where Is It?'
      const hidden = installation('hidden', { kind, hidden: true })
      const onShow = vi.fn()
      mount({ installations: [hidden], onShow })
      expect(screen.queryByRole('link', { name: 'Open ' + title })).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Show ' + title + ' on shelf' }))
      expect(onShow).toHaveBeenCalledWith(hidden)
    },
  )
  it.each([
    { loading: true, error: false, row: 'Checking installations…', meta: 'Checking status' },
    {
      loading: false,
      error: true,
      row: 'Installation status unavailable',
      meta: 'Status unavailable',
    },
  ])(
    'distinguishes loading/error availability without enabling Install: $meta',
    ({ loading, error, row, meta }) => {
      const { onAdd } = mount({ loading, error })
      expect(screen.getAllByText(row).length).toBeGreaterThan(0)
      expect(screen.queryByText('Available to make your own')).toBeNull()
      const button = screen.getByRole('button', {
        name: 'Install Dinner Spinner',
      }) as HTMLButtonElement
      expect(button.disabled).toBe(true)
      fireEvent.click(button)
      expect(onAdd).not.toHaveBeenCalled()
      const dialog = within(detail('Dinner Spinner'))
      expect(dialog.getByText(meta)).not.toBeNull()
      expect(
        dialog
          .getAllByRole('button', { name: 'Install Dinner Spinner' })
          .every((button) => (button as HTMLButtonElement).disabled),
      ).toBe(true)
    },
  )
  it('combines category/search filtering and recovers an empty result', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Games' }))
    expect(screen.getByRole('button', { name: 'About Sudoku' })).not.toBeNull()
    expect(screen.queryByRole('button', { name: /Focus Timer/ })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search widgets' }), {
      target: { value: 'Daily' },
    })
    expect(screen.getByRole('button', { name: 'About Daily Word' })).not.toBeNull()
    expect(screen.queryByRole('button', { name: /Sudoku/ })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'not-a-widget' } })
    expect(screen.getByText('No matching widgets')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('link', { name: 'Open Shopping List' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Discover' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
  })
  it.each(['Countdowns'])('keeps %s proposed with no install action', (name) => {
    const { onAdd } = mount()
    fireEvent.click(screen.getByRole('button', { name: new RegExp(name + '.*Proposed') }))
    const dialog = within(screen.getByRole('dialog', { name: 'Widget Store' }))
    expect(
      dialog.getByText(
        'Proposed app — not available to install or use. These covers illustrate an idea.',
      ),
    ).not.toBeNull()
    expect(dialog.queryByRole('button', { name: /Install/ })).toBeNull()
    expect(dialog.queryByRole('link', { name: /Open/ })).toBeNull()
    expect(onAdd).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })
  it('uses the shared dialog close/Escape lifecycle to restore its opener without losing filters', () => {
    mount()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Dinner' } })
    const opener = screen.getByRole('button', { name: 'About Dinner Spinner' })
    opener.focus()
    fireEvent.click(opener)
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('Dinner')
  })
})
