import { afterEach, beforeEach, expect, it } from 'vitest'
import { readAccentPalette } from './accent-palette'

const root = document.documentElement
const paletteRoles = {
  '--color-surface': '#123456',
  '--color-surface-raised': 'rgb(20, 40, 60)',
  '--color-page': '#234567',
  '--color-surface-muted': 'rgb(12 34 56)',
  '--color-home-diary': '#456',
  '--color-surface-dark': 'rgb(100% 0% 40% / 100%)',
  '--color-action-ink': 'rgba(4 25 37 / 1)',
}

beforeEach(() => {
  for (const [role, value] of Object.entries(paletteRoles)) root.style.setProperty(role, value)
})

afterEach(() => root.removeAttribute('style'))

it('samples changed CSS palette roles and ignores generated action text overrides', () => {
  root.style.setProperty('--color-text-on-action', '#FF0000')
  expect(readAccentPalette()).toEqual({
    surface: '#123456',
    raised: '#14283C',
    extraSurfaces: ['#234567', '#0C2238', '#445566', '#FF0066'],
    actionInk: '#041925',
  })
  root.style.setProperty('--color-home-diary', '#abc')
  expect(readAccentPalette().extraSurfaces).toEqual(['#234567', '#0C2238', '#AABBCC', '#FF0066'])
})

it.each(Object.keys(paletteRoles))(
  'rejects missing or translucent %s when all other roles are available',
  (role) => {
    root.style.removeProperty(role)
    expect(() => readAccentPalette()).toThrow(/requires opaque HEX or RGB/)
    root.style.setProperty(role, 'rgba(20, 40, 60, 0.5)')
    expect(() => readAccentPalette()).toThrow(/requires opaque HEX or RGB/)
  },
)
