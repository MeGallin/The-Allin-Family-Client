import { useManualRefresh } from '../../hooks/useManualRefresh'
import type { WriteFailureHandler } from '../../app/execute-write'
import { useLiveQueryOptions } from '../../hooks/useLiveQueryOptions'
import { useOnline } from '../../hooks/useOnline'
import { useRemovals } from '../removals/useRemovals'
import { useAppDispatch, useAppSelector } from '../../app/store-hooks'
import { notesApi } from '../../services/notes-query'
import { shoppingError } from '../../services/shopping-query'
import { executeNoteWrite } from './notes-actions'
import type { NoteDraft, PersonalNote } from './types'
export function usePersonalNotes() {
  const removal = useRemovals('notes')
  const dispatch = useAppDispatch()
  const ownerId = useAppSelector((state) => state.auth.user?.id)
  const ui = useAppSelector((state) => state.notesUi)
  const online = useOnline()
  const live = useLiveQueryOptions('/notes', ui.busy)
  const endpoint = notesApi.endpoints.getNotes
  endpoint.useQuerySubscription(ownerId ?? 0, {
    ...live,
    skip: !ownerId || live.skip,
  })
  const query = endpoint.useQueryState(ownerId ?? 0, { skip: !ownerId })
  const [, mutation] = notesApi.useChangeNoteMutation({ fixedCacheKey: 'private-note-write' })
  const failure = shoppingError(mutation.error) ?? shoppingError(query.error)
  const data = query.data?.ownerId === ownerId ? query.data : undefined
  const manual = useManualRefresh(async () => {
    if (!ownerId || !online || query.isFetching || ui.busy) return
    mutation.reset()
    await dispatch(
      notesApi.endpoints.getNotes.initiate(ownerId, { subscribe: false, forceRefetch: true }),
    )
  }, query.isFetching)
  return {
    notes: data?.notes ?? [],
    activity: data?.activity ?? [],
    loading: online && !data && (query.isFetching || (!live.skip && query.isUninitialized)),
    fetching: online && query.isFetching,
    offline: !online,
    hasSnapshot: Boolean(data),
    pending: ui.busy,
    feedback: ui.feedback,
    failure,
    error: failure?.message ?? '',
    clearError: mutation.reset,
    manuallyRefreshing: manual.refreshingFrom === 'refresh',
    refresh: () => void manual.refreshFrom('refresh'),
    add: (draft: NoteDraft, requestKey: string, onFailure?: WriteFailureHandler) =>
      dispatch(executeNoteWrite({ action: 'add', body: { ...draft, requestKey } }, onFailure)),
    edit: (note: PersonalNote, draft: NoteDraft) =>
      dispatch(
        executeNoteWrite({
          action: 'edit',
          body: { ...draft, id: note.id, version: note.version },
        }),
      ),
    ...removal,
  }
}
