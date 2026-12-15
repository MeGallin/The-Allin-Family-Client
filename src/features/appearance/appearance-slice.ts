import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { type AccentPreference } from './accent-options'
import {
  readBrowserAccent,
  readBrowserThemeMode,
  type ThemeMode,
} from '../../services/appearance-storage'

type Appearance = {
  ownerId: number | null
  accent: AccentPreference
  persisted: boolean
  mode: ThemeMode
  modePersisted: boolean
}

const initialState = (): Appearance => ({
  ownerId: null,
  accent: readBrowserAccent(),
  persisted: true,
  mode: readBrowserThemeMode(),
  modePersisted: true,
})

const slice = createSlice({
  name: 'appearance',
  initialState,
  reducers: {
    appearanceLoaded: (_state, { payload }: PayloadAction<Appearance>) => payload,
    appearanceUpdated(
      state,
      {
        payload: { ownerId, ...preferences },
      }: PayloadAction<{ ownerId: number | null } & Partial<Omit<Appearance, 'ownerId'>>>,
    ) {
      if (state.ownerId === ownerId) Object.assign(state, preferences)
    },
  },
})

export const { appearanceLoaded, appearanceUpdated } = slice.actions
export default slice.reducer
