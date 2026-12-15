import { useManualRefresh } from '../../hooks/useManualRefresh'
import type { WriteFailureHandler } from '../../app/execute-write'
import { useRemovals } from '../removals/useRemovals'
import { useAppDispatch, useAppSelector } from '../../app/store-hooks'
import { memoriesApi } from '../../services/memories-query'
import { shoppingError } from '../../services/shopping-query'
import { executeMemoryWrite } from './memories-actions'
import { memoryErrorCleared } from './memories-ui-slice'
import type { FamilyMemory, MemoryDraft } from './types'
export function useMemories() {
  const removal = useRemovals('memories')
  const dispatch = useAppDispatch()
  const query = memoriesApi.endpoints.getMemories.useQueryState(undefined)
  const ui = useAppSelector((state) => state.memoriesUi)
  const failure = ui.error ?? shoppingError(query.error)
  const manual = useManualRefresh(async () => {
    dispatch(memoryErrorCleared())
    await dispatch(
      memoriesApi.endpoints.getMemories.initiate(undefined, {
        subscribe: false,
        forceRefetch: true,
      }),
    )
  }, false)
  return {
    memories: query.data?.memories ?? [],
    activity: query.data?.activity ?? [],
    loading: !query.data && (query.isFetching || query.isUninitialized),
    refreshing: query.isFetching,
    hasSnapshot: !!query.data,
    readError: shoppingError(query.error)?.message ?? '',
    pending: ui.busy,
    feedback: ui.feedback,
    failure,
    error: failure?.message ?? '',
    clearError: () => dispatch(memoryErrorCleared()),
    manuallyRefreshing: manual.refreshingFrom === 'refresh',
    refresh: () => void manual.refreshFrom('refresh'),
    add: (draft: MemoryDraft, requestKey: string, photo?: File, onFailure?: WriteFailureHandler) =>
      dispatch(executeMemoryWrite('add', { ...draft, requestKey }, photo, onFailure)),
    edit: (memory: FamilyMemory, draft: MemoryDraft, photo?: File) =>
      dispatch(
        executeMemoryWrite('edit', { ...draft, id: memory.id, version: memory.version }, photo),
      ),
    ...removal,
    react: (memory: FamilyMemory) =>
      dispatch(executeMemoryWrite('react', { id: memory.id, liked: !memory.liked })),
  }
}
