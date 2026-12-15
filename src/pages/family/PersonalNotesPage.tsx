import { ContentSurface } from '../../components/ui/ContentSurface'
import { useCollectionFilters } from '../../hooks/useCollectionFilters'
import { useCollectionWindow } from '../../hooks/useCollectionWindow'
import { CollectionMore } from '../../components/ui/CollectionMore'
import { useEditingRecord } from '../../hooks/useEditingRecord'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, ChevronRight, LockKeyhole, NotebookPen, Plus } from 'lucide-react'
import { useAppSelector } from '../../app/store-hooks'
import { usePersonalNotes } from '../../features/notes/usePersonalNotes'
import { noteSorts, notesView, noteSort } from '../../features/notes/notes-view'
import { PageHeader } from '../../components/ui/PageHeader'
import { CollectionToolbar } from '../../components/ui/CollectionToolbar'
import { Icon } from '../../components/ui/Icon'
import { LoadingState } from '../../components/ui/LoadingState'
import { EmptyState } from '../../components/ui/EmptyState'
import { ViewControls } from '../../components/ui/ViewControls'
import { NoteCard } from '../../components/notes/NoteCard'
import { NoteHistory } from '../../components/notes/NoteHistory'
import { noteAppearance } from '../../components/notes/note-appearance'
import './PersonalNotesPage.css'
const NoteComposer = lazy(() => import('../../components/notes/NoteComposer'))
const NoteRemoval = lazy(() => import('../../components/notes/NoteRemoval'))
export default function PersonalNotesPage({ onSessionExpired }: { onSessionExpired: () => void }) {
  const {
    notes,
    activity,
    loading,
    fetching,
    manuallyRefreshing,
    offline,
    hasSnapshot,
    pending,
    feedback,
    error,
    failure,
    refresh,
    clearError,
  } = usePersonalNotes()
  const user = useAppSelector((state) => state.auth.user)
  const [search, setSearch] = useSearchParams()
  // Search text stays in memory rather than exposing private text in URLs/history.
  const { query, sort, setQuery, setSort, reset } = useCollectionFilters({
    sort: noteSort,
    storage: 'memory',
  })
  useEffect(() => {
    if (failure?.status === 401 || failure?.code === 'password_change_required') onSessionExpired()
  }, [failure?.status, failure?.code, onSessionExpired])
  const visible = notesView(notes, query, sort)
  const collection = useCollectionWindow(visible, {
    viewKey: query + ':' + sort,
    targetId: search.get('edit') ?? search.get('remove'),
  })
  const [selectedId, setSelectedId] = useState<string>()
  const selectedButton = useRef<HTMLButtonElement>(null)
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const editing = useEditingRecord(notes, search.get('edit'))
  const removing = notes.find((note) => note.id === search.get('remove'))
  const missing =
    !offline &&
    !loading &&
    !error &&
    (search.has('edit') || search.has('remove')) &&
    !editing &&
    !removing
  const selected = collection.items.find((note) => note.id === selectedId) ?? collection.items[0]

  function openNote(id: string) {
    setSelectedId(id)
    if (window.matchMedia('(width < 48rem)').matches) {
      requestAnimationFrame(() => detailHeading.current?.focus())
    }
  }

  function close() {
    setSearch(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('compose')
        next.delete('edit')
        next.delete('remove')
        return next
      },
      { replace: true },
    )
    clearError()
  }
  return (
    <div className="page-stack page-enter personal-notes-page">
      <PageHeader
        title={(user?.familyName ?? 'Your') + (user ? '’s Personal Notes' : ' Personal Notes')}
        description="Your thoughts, plans and things to remember, saved just for you."
        action={
          <Link className="button-link" to="?compose=note" onClick={clearError}>
            <Icon icon={Plus} />
            New note
          </Link>
        }
      />
      <div className="personal-notes-page__layout">
        <ContentSurface className="personal-notes-page__master">
          <h2 className="personal-notes-page__section-title">Only you</h2>
          {notes.length > 0 && (
            <ViewControls
              label="Your note filters and sorting"
              queryLabel="Search your notes"
              placeholder="Title or something you wrote"
              hint="Search titles, headers, bodies and footers."
              query={query}
              sort={sort}
              options={noteSorts}
              onQuery={setQuery}
              onSort={setSort}
              onReset={reset}
              active={!!query || sort !== 'updated'}
              count={visible.length}
              total={notes.length}
              noun="note"
            />
          )}
          <CollectionToolbar
            label="Refresh notes"
            busy={offline || pending || fetching}
            refreshing={manuallyRefreshing && !loading}
            feedback={feedback}
            onRefresh={refresh}
          >
            <p className="personal-notes-page__privacy">
              <Icon icon={LockKeyhole} />
              <span>Only you can view, edit or delete your notes.</span>
            </p>
          </CollectionToolbar>
          {offline && (
            <p className="note" role="status">
              {hasSnapshot
                ? 'You’re offline. Showing notes already loaded on this device.'
                : 'You’re offline. Reconnect to load your notes.'}
            </p>
          )}
          {error && !loading && !offline && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {loading ? (
            <LoadingState label="Opening your private notebook…" />
          ) : notes.length === 0 ? (
            !error &&
            (!offline || hasSnapshot) && (
              <EmptyState icon={NotebookPen} title="A little space for yourself">
                <p>
                  Create your first note with a title, date, header, body and footer. Headers and
                  footers are optional.
                </p>
              </EmptyState>
            )
          ) : visible.length === 0 ? (
            <EmptyState icon={NotebookPen} title="No matching notes">
              <p>Try another search or reset your view.</p>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  reset()
                  document.getElementById('family-content')?.focus()
                }}
              >
                Reset view
              </button>
            </EmptyState>
          ) : (
            <>
              <ul className="personal-notes-page__list" aria-label="Your notes">
                {collection.items.map((note) => (
                  <li key={note.id}>
                    <button
                      type="button"
                      className="personal-notes-page__row"
                      data-paper={noteAppearance(note.id).paper}
                      aria-current={selected?.id === note.id ? 'true' : undefined}
                      aria-controls="personal-note-detail"
                      ref={selected?.id === note.id ? selectedButton : null}
                      onClick={() => openNote(note.id)}
                    >
                      <span className="personal-notes-page__paper-dot" aria-hidden="true" />
                      <span>{note.title}</span>
                      <Icon icon={ChevronRight} />
                    </button>
                  </li>
                ))}
              </ul>
              <CollectionMore {...collection} label="notes" />
            </>
          )}
        </ContentSurface>
        {selected && (
          <ContentSurface id="personal-note-detail" className="personal-notes-page__detail">
            <button
              type="button"
              className="secondary personal-notes-page__back"
              onClick={() => selectedButton.current?.focus()}
            >
              <Icon icon={ArrowLeft} />
              Back to note list
            </button>
            <NoteCard
              key={selected.id}
              note={selected}
              headingRef={detailHeading}
              onAction={clearError}
            />
          </ContentSurface>
        )}
        {(!offline || hasSnapshot) && (
          <aside className="personal-notes-page__history" aria-label="Your private note history">
            <ContentSurface>
              <NoteHistory activity={activity} />
            </ContentSurface>
          </aside>
        )}
      </div>
      {missing && (
        <div role="status">
          <p>This note is not available in your notebook.</p>
          <button type="button" className="secondary" onClick={close}>
            Back to notes
          </button>
        </div>
      )}
      {(search.get('compose') === 'note' || editing) && (
        <Suspense fallback={<LoadingState label="Opening your note…" />}>
          <NoteComposer key={editing?.id ?? 'new'} note={editing} onClose={close} />
        </Suspense>
      )}
      {removing && (
        <Suspense fallback={<LoadingState label="Opening note options…" />}>
          <NoteRemoval key={removing.id} note={removing} onClose={close} />
        </Suspense>
      )}
    </div>
  )
}
