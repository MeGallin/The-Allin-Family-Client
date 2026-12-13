import { request } from './api-client'
import { writeRequest } from './write-request'
import { withRequestTimeout } from './request-timeout'
import type { PollSnapshot, PollWrite } from '../features/polls/types'
export const getPolls = (signal?: AbortSignal) =>
  withRequestTimeout(
    (bounded) => request<PollSnapshot>('/polls', undefined, bounded),
    signal,
    15_000,
    'Loading the polls is taking longer than expected. Please refresh to try again.',
  )
export const changePoll = ({ action, body }: PollWrite, signal?: AbortSignal) =>
  withRequestTimeout(
    (bounded) => writeRequest<PollSnapshot>('/polls/' + action, body, bounded),
    signal,
  )
