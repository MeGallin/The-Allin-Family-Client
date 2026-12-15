import { createListenerMiddleware } from '@reduxjs/toolkit'
import type { RootState, AppDispatch } from '../../app/store'
import { userReceived } from '../auth/auth-slice'
import { appearanceLoaded } from './appearance-slice'
import { readAccentPreference, readThemePreference } from '../../services/appearance-storage'

export const appearanceListener = createListenerMiddleware()
const listen = appearanceListener.startListening.withTypes<RootState, AppDispatch>()
listen({
  actionCreator: userReceived,
  effect: (_action, api) => {
    const { auth, appearance } = api.getState()
    const ownerId = auth.user?.id ?? null
    // Profile refreshes preserve a choice that the browser couldn't save.
    if (appearance.ownerId === ownerId) return
    api.dispatch(
      appearanceLoaded({
        ownerId,
        ...(ownerId
          ? { ...readAccentPreference(ownerId), ...readThemePreference(ownerId) }
          : {
              accent: appearance.accent,
              mode: appearance.mode,
              persisted: true,
              modePersisted: true,
            }),
      }),
    )
  },
})
