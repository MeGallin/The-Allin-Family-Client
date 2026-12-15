import { useEffect, useLayoutEffect } from 'react'
import { useAppDispatch, useAppSelector, useAppStore } from '../../app/store-hooks'
import {
  accentStorageKey,
  browserAccentStorageKey,
  browserThemeStorageKey,
  readBrowserAccent,
  readBrowserThemeMode,
  saveBrowserAccent,
  saveBrowserThemeMode,
  readAccentPreference,
  readThemePreference,
  saveAccentPreference,
  saveThemePreference,
  themeStorageKey,
  type ThemeMode,
} from '../../services/appearance-storage'
import { appearanceUpdated } from './appearance-slice'
import { DEFAULT_ACCENT, type AccentPreference } from './accent-options'
import { customAccentTokens } from './custom-accent'
import { readAccentPalette } from './accent-palette'
import { useRuntimeRule } from '../../styles/runtime-styles'

/** Mount once at the app root, including sign-in and password settings. */
export function useAppearanceTheme() {
  const appearanceStyles = useRuntimeRule({ rootAccent: true })
  const store = useAppStore()
  const dispatch = useAppDispatch()
  const ownerId = useAppSelector((state) => state.auth.user?.id ?? null)
  const appearance = useAppSelector((state) => state.appearance)
  const activeOwner = appearance.ownerId === ownerId
  const mode = activeOwner ? appearance.mode : 'dark'
  const accent = activeOwner ? appearance.accent : DEFAULT_ACCENT

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = mode
    const chrome = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (chrome) chrome.content = getComputedStyle(root).getPropertyValue('--color-page').trim()

    if (accent === DEFAULT_ACCENT) root.removeAttribute('data-accent')
    else root.dataset.accent = typeof accent === 'string' ? accent : 'custom'
    const tokens =
      typeof accent === 'object' ? customAccentTokens(accent.hex, readAccentPalette(root)) : {}
    appearanceStyles.update(tokens)
    return () => {
      root.removeAttribute('data-accent')
      appearanceStyles.remove()
    }
  }, [accent, appearanceStyles, mode])

  useEffect(() => {
    if (!ownerId || !activeOwner) return
    saveBrowserAccent(accent)
  }, [accent, activeOwner, ownerId])

  useEffect(() => {
    if (!ownerId || !activeOwner) return
    saveBrowserThemeMode(mode)
  }, [activeOwner, mode, ownerId])

  useEffect(() => {
    function sync(event: StorageEvent) {
      try {
        if (event.storageArea !== localStorage) return
      } catch {
        return
      }
      const { auth, appearance: current } = store.getState()
      const account = auth.user?.id ?? null
      if (current.ownerId !== account) return
      const accentKey = account ? accentStorageKey(account) : browserAccentStorageKey
      const modeKey = account ? themeStorageKey(account) : browserThemeStorageKey
      const clear = event.key === null

      if (event.key === accentKey || (clear && current.persisted))
        dispatch(
          appearanceUpdated({
            ownerId: account,
            ...(account ? readAccentPreference(account) : { accent: readBrowserAccent() }),
          }),
        )

      if (event.key === modeKey || (clear && current.modePersisted))
        dispatch(
          appearanceUpdated({
            ownerId: account,
            ...(account ? readThemePreference(account) : { mode: readBrowserThemeMode() }),
          }),
        )
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [dispatch, store])
}

export function useAccentPreference() {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const { ownerId, accent, persisted } = useAppSelector((state) => state.appearance)
  return {
    ownerId,
    accent,
    persisted,
    choose(value: AccentPreference) {
      if (!ownerId || store.getState().auth.user?.id !== ownerId) return
      dispatch(
        appearanceUpdated({
          ownerId,
          accent: value,
          persisted: saveAccentPreference(ownerId, value),
        }),
      )
    },
  }
}

export function useThemePreference() {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const { ownerId, mode, modePersisted } = useAppSelector((state) => state.appearance)
  return {
    mode,
    modePersisted,
    choose(value: ThemeMode) {
      if (!ownerId || store.getState().auth.user?.id !== ownerId) return
      dispatch(
        appearanceUpdated({
          ownerId,
          mode: value,
          modePersisted: saveThemePreference(ownerId, value),
        }),
      )
    },
  }
}
