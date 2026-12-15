import { Spinner } from '../../components/ui/Spinner'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, Grid2X2, Library, Plus, Users } from 'lucide-react'
import { useFocusTimer } from '../../features/focus-timer/useFocusTimer'
import { useDailyWord } from '../../features/daily-word/useDailyWord'
import { useNonograms } from '../../features/nonograms/useNonograms'
import { nonogramDirty } from '../../features/nonograms/nonograms-ui-slice'
import { useSudoku } from '../../features/sudoku/useSudoku'
import { useWidgets } from '../../features/widgets/useWidgets'
import { useEditingRecord } from '../../hooks/useEditingRecord'
import { useManualRefresh } from '../../hooks/useManualRefresh'
import type { FamilyWidget } from '../../features/widgets/types'
import { PageHeader } from '../../components/ui/PageHeader'
import { Tabs } from '../../components/ui/Tabs'
import { Icon } from '../../components/ui/Icon'
import { ContentSurface } from '../../components/ui/ContentSurface'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingState } from '../../components/ui/LoadingState'
import { RefreshButton } from '../../components/ui/RefreshButton'
import { CollectionToolbar } from '../../components/ui/CollectionToolbar'
import { RemovalConfirmation } from '../../components/removals/RemovalConfirmation'
import { WidgetLibrary } from '../../components/widgets/WidgetLibrary'
import { WidgetAppIcon } from '../../components/widgets/WidgetStoreArt'
import { WidgetShelf } from '../../components/widgets/WidgetShelf'
import { activeBuiltinWidget } from '../../features/widgets/builtin-widgets'
import './MySpacePage.css'
const FocusTimerWorkspace = lazy(() => import('../../components/focus-timer/FocusTimerWorkspace'))
const FocusTimerInstall = lazy(() => import('../../components/focus-timer/FocusTimerInstall'))
const DailyWordWorkspace = lazy(() => import('../../components/daily-word/DailyWordWorkspace'))
const DailyWordInstall = lazy(() => import('../../components/daily-word/DailyWordInstall'))
const DailyWordResults = lazy(() => import('../../components/daily-word/DailyWordResults'))
const NonogramWorkspace = lazy(() => import('../../components/nonograms/NonogramWorkspace'))
const NonogramInstall = lazy(() => import('../../components/nonograms/NonogramInstall'))
const SudokuWorkspace = lazy(() => import('../../components/sudoku/SudokuWorkspace'))
const SudokuInstall = lazy(() =>
  import('../../components/sudoku/SudokuInstall').then((module) => ({
    default: module.SudokuInstall,
  })),
)
const WhereInstallationForm = lazy(
  () => import('../../components/where-is-it/WhereInstallationForm'),
)
const WidgetComposer = lazy(() => import('../../components/widgets/WidgetComposer'))
const FuelPricesInstall = lazy(() => import('../../components/fuel-prices/FuelPricesInstall'))
const tabs = [
  { id: 'library', label: 'Widget Library', icon: Library },
  { id: 'widgets', label: 'My widgets', icon: Grid2X2 },
  { id: 'family', label: 'Family widgets', icon: Users },
]
export default function MySpacePage({ onSessionExpired }: { onSessionExpired: () => void }) {
  const {
    widgets,
    ownerId,
    loading,
    pending,
    feedback,
    error,
    failure,
    clearError,
    refresh,
    remove,
    hide,
    mealRemoval,
    removals,
  } = useWidgets()
  const sudoku = useSudoku()
  const nonograms = useNonograms()
  const personalNonogram = nonograms.ui.draft?.base ?? nonograms.game
  const word = useDailyWord()
  const focus = useFocusTimer()
  const [installWhere, setInstallWhere] = useState(false)
  const [installFuel, setInstallFuel] = useState(false)
  const [installFocus, setInstallFocus] = useState(false)
  const [installWord, setInstallWord] = useState(false)
  const [installNonograms, setInstallNonograms] = useState(false)
  const [installSudoku, setInstallSudoku] = useState(false)
  const [search, setSearch] = useSearchParams()
  const view = ['widgets', 'family'].includes(search.get('view') ?? '')
    ? search.get('view')!
    : 'library'
  const { refreshingFrom, refreshFrom } = useManualRefresh<'store' | 'collection'>(
    async () => {
      if (view !== 'library') {
        await refresh()
        return
      }
      await Promise.allSettled([
        refresh(),
        nonograms.refresh(),
        sudoku.refresh(),
        word.refresh(),
        focus.refresh(),
      ])
    },
    pending || loading || (view === 'library' && sudoku.pending),
  )
  const nonogramsSelected = view === 'widgets' && search.get('tool') === 'nonograms'
  const sudokuSelected = view === 'widgets' && search.get('tool') === 'sudoku'
  const focusSelected = view === 'widgets' && search.get('tool') === 'focus'
  const wordSelected = view === 'widgets' && search.get('tool') === 'word'
  const personalTitle = nonogramsSelected
    ? 'Nonograms'
    : focusSelected
      ? 'Focus Timer'
      : wordSelected
        ? 'Daily Word'
        : sudokuSelected
          ? 'Sudoku'
          : null
  const wordResultsSelected = view === 'family' && search.get('tool') === 'word-results'
  const builtin = activeBuiltinWidget(search)
  const builtinRequested =
    view === 'family' && !wordResultsSelected && (search.has('tool') || !!builtin)
  const inView = widgets.filter((widget) =>
    view === 'family' ? widget.visibility === 'family' : widget.owner.id === ownerId,
  )
  const visibleSetups = inView.filter((widget) => !widget.hidden)
  const openedSetup =
    !personalTitle && !wordResultsSelected && !builtinRequested && !builtin && view !== 'library'
      ? search.get('widget')
        ? visibleSetups.find((widget) => widget.id === search.get('widget'))
        : visibleSetups[0]
      : undefined
  const openedTitle =
    personalTitle ??
    (wordResultsSelected
      ? 'Daily Word results'
      : (builtin?.title ??
        (openedSetup
          ? openedSetup.kind === 'fuel-prices'
            ? 'Fuel Prices'
            : openedSetup.kind === 'where-is-it'
              ? 'Where Is It?'
              : 'Dinner Spinner'
          : null)))
  useEffect(() => {
    if (
      nonograms.failure?.status === 401 ||
      nonograms.failure?.code === 'password_change_required' ||
      failure?.status === 401 ||
      failure?.code === 'password_change_required' ||
      sudoku.failure?.status === 401 ||
      sudoku.failure?.code === 'password_change_required' ||
      word.failure?.status === 401 ||
      word.failure?.code === 'password_change_required' ||
      focus.failure?.status === 401 ||
      focus.failure?.code === 'password_change_required'
    )
      onSessionExpired()
  }, [
    nonograms.failure?.status,
    nonograms.failure?.code,
    failure?.status,
    failure?.code,
    focus.failure?.status,
    focus.failure?.code,
    word.failure?.status,
    word.failure?.code,
    sudoku.failure?.status,
    sudoku.failure?.code,
    onSessionExpired,
  ])
  const editing = useEditingRecord(
    widgets.filter(
      (widget) =>
        !builtinRequested &&
        !nonogramsSelected &&
        !sudokuSelected &&
        !focusSelected &&
        !wordSelected &&
        !wordResultsSelected &&
        widget.owner.id === ownerId,
    ),
    builtinRequested ||
      nonogramsSelected ||
      sudokuSelected ||
      focusSelected ||
      wordSelected ||
      wordResultsSelected
      ? null
      : search.get('edit'),
  )
  const removing = widgets.find(
    (widget) =>
      !builtinRequested &&
      !nonogramsSelected &&
      !sudokuSelected &&
      !focusSelected &&
      !wordSelected &&
      !wordResultsSelected &&
      widget.id === search.get('remove') &&
      widget.owner.id === ownerId,
  )
  const mealParent = widgets.find(
    (widget) =>
      !builtinRequested &&
      !nonogramsSelected &&
      !sudokuSelected &&
      !focusSelected &&
      !wordSelected &&
      !wordResultsSelected &&
      widget.owner.id === ownerId &&
      widget.meals.some((meal) => meal.id === search.get('removeMeal')),
  )
  const meal = mealParent?.meals.find((item) => item.id === search.get('removeMeal'))
  function change(values: Record<string, string>) {
    clearError()
    nonograms.clearError()
    sudoku.clearError()
    word.clearError()
    focus.clearError()
    setSearch((current) => {
      const next = new URLSearchParams(current)
      for (const key of ['compose', 'edit', 'remove', 'removeMeal']) next.delete(key)
      if (values.tool || values.widget || values.view || values.compose === 'spinner') {
        for (const key of ['q', 'sort', 'show']) next.delete(key)
      }
      if (values.widget || values.view || values.compose === 'spinner') next.delete('tool')
      if (
        values.tool ||
        values.compose === 'spinner' ||
        (values.view && values.view !== current.get('view'))
      )
        next.delete('widget')
      if (values.tool || values.widget || values.view || values.compose === 'spinner')
        for (const key of ['meal', 'mealDate', 'mealType', 'fuel']) next.delete(key)
      for (const [key, value] of Object.entries(values)) next.set(key, value)
      return next
    })
  }
  const edit = (widget: FamilyWidget) => change({ edit: widget.id })
  const missing =
    !loading &&
    !error &&
    !builtinRequested &&
    !nonogramsSelected &&
    !sudokuSelected &&
    !focusSelected &&
    !wordSelected &&
    !wordResultsSelected &&
    ((search.has('edit') && !editing) ||
      (search.has('remove') && !removing) ||
      (search.has('removeMeal') && !meal))
  return (
    <div
      className={
        'page-stack page-enter widget-workspaces' +
        (view === 'library' ? ' widget-store-page' : '') +
        (openedTitle ? ' opened-widget-tool' : '')
      }
    >
      <PageHeader
        title={
          openedTitle ??
          (view === 'family'
            ? 'Family widgets'
            : view === 'widgets'
              ? 'My widgets'
              : 'Widget Store')
        }
        description={
          personalTitle
            ? 'Personal'
            : wordResultsSelected
              ? 'Shared by your family'
              : openedSetup
                ? openedSetup.kind === 'fuel-prices'
                  ? 'Personal · Searches aren’t saved.'
                  : `${openedSetup.title} · ${openedSetup.visibility === 'private' ? 'Personal' : 'Family'}`
                : builtin
                  ? 'Shared family tool'
                  : view === 'family'
                    ? 'Open a tool or a collection shared with your family.'
                    : view === 'widgets'
                      ? 'Open your saved tools and games.'
                      : 'Little apps for everyday family life.'
        }
        action={
          openedTitle ? (
            <Link className="opened-widget-tool__store" to="/my-space?view=library">
              <Icon icon={ArrowLeft} />
              Widget Store
            </Link>
          ) : view === 'library' ? (
            <RefreshButton
              label="Refresh your widgets"
              disabled={pending || sudoku.pending || loading || refreshingFrom === 'collection'}
              busy={refreshingFrom === 'store'}
              onClick={() => void refreshFrom('store')}
            />
          ) : (
            <button type="button" onClick={() => change({ view: 'library' })}>
              <Icon icon={Plus} />
              Browse the store
            </button>
          )
        }
      />
      <Tabs
        items={tabs}
        value={view}
        onChange={(value) => change({ view: value })}
        label="Widget sections"
      >
        {!openedTitle && view !== 'library' && (
          <CollectionToolbar
            label="Refresh your widgets"
            busy={pending || loading || refreshingFrom === 'store'}
            refreshing={refreshingFrom === 'collection'}
            feedback={feedback}
            onRefresh={() => void refreshFrom('collection')}
          >
            <p className="note">
              {view === 'family'
                ? 'Your shared family tools, plus setups shared by their owners.'
                : 'Your saved setups. Choose which ones to keep personal or share with family.'}
            </p>
          </CollectionToolbar>
        )}
        {[
          { name: 'Nonograms', active: nonogramsSelected, request: nonograms },
          { name: 'Sudoku', active: sudokuSelected, request: sudoku },
          { name: 'Daily Word', active: wordSelected || wordResultsSelected, request: word },
          { name: 'Focus Timer', active: focusSelected, request: focus },
        ].map(
          ({ name, active, request }) =>
            !openedTitle &&
            !active &&
            request.loading && (
              <p key={name} className="note" role="status">
                <span className="loading-indicator-delay">
                  <Spinner /> Checking {name} installation…
                </span>
              </p>
            ),
        )}
        {view === 'library' && feedback && (
          <p className="note" role="status">
            {feedback}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {view === 'library' ? (
          <WidgetLibrary
            fuelRemoving={widgets.some(
              (widget) => widget.kind === 'fuel-prices' && !!removals[widget.id],
            )}
            onAddFuel={() => {
              clearError()
              setInstallFuel(true)
            }}
            onAdd={() => change({ compose: 'spinner' })}
            onAddWhere={() => {
              clearError()
              setInstallWhere(true)
            }}
            onShow={(widget) => hide(widget, false)}
            pending={pending}
            installations={widgets.filter((widget) => !removals[widget.id])}
            loading={loading}
            error={!!error}
            focus={{
              installed: focus.installed && !focus.removals['focus-timer'],
              ready: focus.known && !focus.error,
              loading: focus.loading,
              removing: !!focus.removals['focus-timer'],
              onInstall: () => setInstallFocus(true),
            }}
            word={{
              installed: word.installed && !word.removals['daily-word'],
              ready: word.known && !word.error,
              loading: word.loading,
              removing: !!word.removals['daily-word'],
              onInstall: () => setInstallWord(true),
            }}
            nonograms={{
              installed: !!personalNonogram && !nonograms.removals.nonograms,
              ready: nonograms.known && !nonograms.error,
              loading: nonograms.loading,
              removing: !!nonograms.removals.nonograms,
              onInstall: () => setInstallNonograms(true),
            }}
            sudoku={{
              installed: !!sudoku.game && !sudoku.removals[sudoku.game.id],
              ready: sudoku.known && !sudoku.error,
              loading: sudoku.loading,
              removing: !!(sudoku.game && sudoku.removals[sudoku.game.id]),
              onInstall: () => setInstallSudoku(true),
            }}
          />
        ) : builtinRequested && !builtin ? (
          <ContentSurface>
            <h2>This family tool isn’t available</h2>
            <button type="button" onClick={() => change({ view: 'family' })}>
              Open Family widgets
            </button>
          </ContentSurface>
        ) : loading && !builtin ? (
          <LoadingState label="Opening your widgets…" />
        ) : (
          <>
            {view !== 'family' &&
              !nonogramsSelected &&
              !sudokuSelected &&
              !focusSelected &&
              !wordSelected &&
              !wordResultsSelected &&
              !nonograms.loading &&
              !sudoku.loading &&
              !word.loading &&
              !focus.loading &&
              !personalNonogram &&
              !sudoku.game &&
              !word.installed &&
              !focus.installed &&
              !error &&
              !inView.some((widget) => !widget.hidden) && (
                <ContentSurface>
                  <EmptyState icon={Grid2X2} title="No widgets installed yet">
                    <p>
                      Browse the Widget Library and add Dinner Spinner to create your own meal
                      choices.
                    </p>
                    <button type="button" onClick={() => change({ view: 'library' })}>
                      Explore the library
                    </button>
                  </EmptyState>
                </ContentSurface>
              )}
            <WidgetShelf
              compactShelf={!!openedTitle}
              extraShelfItem={
                (view === 'family' ||
                  focus.installed ||
                  word.installed ||
                  personalNonogram ||
                  sudoku.game) && (
                  <>
                    {view === 'family' && (
                      <button
                        type="button"
                        className="secondary"
                        aria-pressed={wordResultsSelected}
                        onClick={() => change({ view: 'family', tool: 'word-results' })}
                      >
                        <WidgetAppIcon id="word" compact />
                        <span>
                          <strong>Daily Word results</strong>
                          <small>Finished · Shared by choice</small>
                        </span>
                      </button>
                    )}
                    {view === 'widgets' && focus.installed && (
                      <button
                        type="button"
                        className="secondary"
                        aria-pressed={focusSelected}
                        disabled={!!focus.removals['focus-timer']}
                        onClick={() => change({ view: 'widgets', tool: 'focus' })}
                      >
                        <WidgetAppIcon id="focus" compact />
                        <span>
                          <strong>Focus Timer</strong>
                          <small>Installed · Personal</small>
                        </span>
                      </button>
                    )}
                    {view === 'widgets' && word.installed && (
                      <button
                        type="button"
                        className="secondary"
                        aria-pressed={wordSelected}
                        disabled={!!word.removals['daily-word']}
                        onClick={() => change({ view: 'widgets', tool: 'word' })}
                      >
                        <WidgetAppIcon id="word" compact />
                        <span>
                          <strong>Daily Word</strong>
                          <small>Installed · Personal</small>
                        </span>
                      </button>
                    )}
                    {view === 'widgets' && personalNonogram && (
                      <button
                        type="button"
                        className="secondary"
                        aria-pressed={nonogramsSelected}
                        disabled={!!nonograms.removals.nonograms}
                        onClick={() => change({ view: 'widgets', tool: 'nonograms' })}
                      >
                        <WidgetAppIcon id="nonograms" compact />
                        <span>
                          <strong>Nonograms</strong>
                          <small>
                            Continue · {personalNonogram.size}×{personalNonogram.size} ·{' '}
                            {nonogramDirty(nonograms.ui.draft) ? 'Unsaved marks' : 'Saved'}
                          </small>
                        </span>
                      </button>
                    )}
                    {view === 'widgets' && sudoku.game ? (
                      <button
                        type="button"
                        className="secondary"
                        aria-pressed={sudokuSelected}
                        onClick={() => change({ view: 'widgets', tool: 'sudoku' })}
                        disabled={!!sudoku.removals[sudoku.game.id]}
                      >
                        <WidgetAppIcon id="sudoku" compact />
                        <span>
                          <strong>Sudoku</strong>
                          <small>Installed · Personal</small>
                        </span>
                      </button>
                    ) : undefined}
                  </>
                )
              }
              alternateContent={
                nonogramsSelected ? (
                  <Suspense fallback={<LoadingState label="Opening Nonograms…" />}>
                    <NonogramWorkspace
                      key={nonograms.ownerId ?? 'signed-out'}
                      onInstall={() => setInstallNonograms(true)}
                    />
                  </Suspense>
                ) : focusSelected ? (
                  <Suspense fallback={<LoadingState label="Opening Focus Timer…" />}>
                    <FocusTimerWorkspace
                      key={focus.ownerId ?? 'signed-out'}
                      onInstall={() => setInstallFocus(true)}
                    />
                  </Suspense>
                ) : wordSelected ? (
                  <Suspense fallback={<LoadingState label="Opening Daily Word…" />}>
                    <DailyWordWorkspace
                      key={word.ownerId ?? 'signed-out'}
                      onInstall={() => setInstallWord(true)}
                    />
                  </Suspense>
                ) : wordResultsSelected ? (
                  <Suspense fallback={<LoadingState label="Opening Daily Word results…" />}>
                    <DailyWordResults key={word.ownerId ?? 'signed-out'} />
                  </Suspense>
                ) : sudokuSelected ? (
                  <Suspense fallback={<LoadingState label="Opening Sudoku…" />}>
                    <SudokuWorkspace
                      key={sudoku.ownerId ?? 'signed-out'}
                      onInstall={() => setInstallSudoku(true)}
                      onExit={() => change({ view: 'widgets' })}
                    />
                  </Suspense>
                ) : undefined
              }
              scope={view === 'family' ? 'family' : 'mine'}
              selectedId={search.get('widget') ?? ''}
              selectedTool={search.get('tool')}
              initialFuel={search.get('fuel') === 'B7_STANDARD' ? 'B7_STANDARD' : 'E10'}
              onSelect={(id) => change({ widget: id })}
              onEdit={edit}
              onRemove={(widget) => change({ remove: widget.id })}
              builtin={builtin}
              onBuiltinSelect={(id) => change({ view: 'family', tool: id })}
            />
          </>
        )}
      </Tabs>
      {(installWhere || editing?.kind === 'where-is-it') && (
        <Suspense fallback={<LoadingState label="Opening collection settings…" />}>
          <WhereInstallationForm
            key={editing?.id ?? 'new-where'}
            widget={editing?.kind === 'where-is-it' ? editing : undefined}
            onClose={() => {
              setInstallWhere(false)
              change({})
            }}
            onSaved={() => {
              setInstallWhere(false)
              change({ view: 'library' })
            }}
          />
        </Suspense>
      )}
      {installFocus && (
        <Suspense fallback={<LoadingState label="Opening Focus Timer installation…" />}>
          <FocusTimerInstall
            key={focus.ownerId ?? 'signed-out'}
            onClose={() => setInstallFocus(false)}
            onInstalled={() => {
              setInstallFocus(false)
              change({ view: 'widgets', tool: 'focus' })
            }}
          />
        </Suspense>
      )}
      {installFuel && (
        <Suspense fallback={<LoadingState label="Opening Fuel Prices installation…" />}>
          <FuelPricesInstall
            key={ownerId ?? 'signed-out'}
            onClose={() => setInstallFuel(false)}
            onInstalled={(id) => {
              setInstallFuel(false)
              change({ view: 'widgets', widget: id })
            }}
          />
        </Suspense>
      )}
      {installWord && (
        <Suspense fallback={<LoadingState label="Opening Daily Word installation…" />}>
          <DailyWordInstall
            key={word.ownerId ?? 'signed-out'}
            onClose={() => setInstallWord(false)}
            onInstalled={() => {
              setInstallWord(false)
              change({ view: 'widgets', tool: 'word' })
            }}
          />
        </Suspense>
      )}
      {installNonograms && (
        <Suspense fallback={<LoadingState label="Opening Nonograms installation…" />}>
          <NonogramInstall
            key={nonograms.ownerId ?? 'signed-out'}
            onClose={() => setInstallNonograms(false)}
            onInstalled={() => {
              setInstallNonograms(false)
              change({ view: 'widgets', tool: 'nonograms' })
            }}
          />
        </Suspense>
      )}
      {installSudoku && (
        <Suspense fallback={<LoadingState label="Opening Sudoku installation…" />}>
          <SudokuInstall
            key={sudoku.ownerId ?? 'signed-out'}
            onClose={() => setInstallSudoku(false)}
            onInstalled={() => {
              setInstallSudoku(false)
              change({ view: 'widgets', tool: 'sudoku' })
            }}
          />
        </Suspense>
      )}
      {missing && (
        <p role="status">
          This widget or meal is no longer available.{' '}
          <button type="button" className="secondary" onClick={() => change({})}>
            Back to Widgets
          </button>
        </p>
      )}
      {!builtinRequested &&
        !nonogramsSelected &&
        !sudokuSelected &&
        !focusSelected &&
        !wordSelected &&
        !wordResultsSelected &&
        (search.get('compose') === 'spinner' || editing?.kind === 'dinner-spinner') && (
          <Suspense fallback={<LoadingState label="Opening widget settings…" />}>
            <WidgetComposer
              key={editing?.id ?? 'new'}
              widget={editing}
              onClose={() => change({})}
              onSaved={() => change({ view: 'widgets' })}
              onRemoveMeal={(meal) => change({ removeMeal: meal.id })}
            />
          </Suspense>
        )}
      {removing && (
        <RemovalConfirmation
          item={removing}
          noun="widget"
          history={
            removing.kind === 'fuel-prices'
              ? 'This removes your personal Fuel Prices tool. Searches aren’t saved.'
              : removing.kind === 'where-is-it'
                ? removing.visibility === 'family'
                  ? 'This removes the collection from Family widgets for everyone. Saved items and photos remain in database history.'
                  : 'Saved items and photos remain in database history.'
                : removing.visibility === 'family'
                  ? 'This removes the installation from Family widgets for everyone. Saved trials, suggestions and replies remain in database history.'
                  : 'Its saved trials remain in database history.'
          }
          busy={pending}
          error={error}
          schedule={remove}
          onClose={() => change({})}
        />
      )}
      {meal && mealParent && (
        <RemovalConfirmation
          item={{ ...meal, version: mealParent.version }}
          noun="meal"
          history="Previous picks keep their original meal names."
          busy={pending}
          error={error}
          schedule={mealRemoval.remove}
          onClose={() => change({})}
        />
      )}
    </div>
  )
}
