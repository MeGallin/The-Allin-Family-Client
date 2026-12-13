import { request } from './api-client'
import { writeRequest } from './write-request'
import { withRequestTimeout } from './request-timeout'
import type { NotesSnapshot, NoteWrite } from '../features/notes/types'
export const getNotes = (signal?: AbortSignal) =>
  withRequestTimeout(
    (bounded) => request<NotesSnapshot>('/notes', undefined, bounded),
    signal,
    15_000,
    'Loading your notes is taking longer than expected. Please refresh to try again.',
  )
export const changeNote = ({ action, body }: NoteWrite, signal?: AbortSignal) =>
  withRequestTimeout(
    (bounded) => writeRequest<NotesSnapshot>('/notes/' + action, body, bounded),
    signal,
  )
