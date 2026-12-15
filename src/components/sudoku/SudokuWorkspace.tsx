import { ActionIndicator } from '../ui/ActionIndicator'
import { useManualRefresh } from '../../hooks/useManualRefresh'
import { useEffect, useState } from 'react'
import { Grid2X2, RefreshCw } from 'lucide-react'
import { useSudoku } from '../../features/sudoku/useSudoku'
import type { SudokuGame } from '../../features/sudoku/types'
import { SudokuBoard } from './SudokuBoard'
import { ContentSurface } from '../ui/ContentSurface'
import { EmptyState } from '../ui/EmptyState'
import { LoadingState } from '../ui/LoadingState'
export default function SudokuWorkspace({
  onInstall,
  onExit,
}: {
  onInstall: () => void
  onExit: () => void
}) {
  const sudoku = useSudoku(),
    [retained, setRetained] = useState<SudokuGame | null>(sudoku.game)
  const manual = useManualRefresh(async () => {
    await sudoku.refresh()
  }, sudoku.pending || sudoku.offline)
  const retrying = manual.refreshingFrom === 'retry'
  useEffect(() => {
    if (sudoku.game) setRetained(sudoku.game)
  }, [sudoku.game])
  const current = sudoku.game ?? retained
  if (current)
    return <SudokuBoard key={current.id} initial={current} sudoku={sudoku} onExit={onExit} />
  if (sudoku.loading && !retrying) return <LoadingState label="Opening your personal Sudoku…" />
  return (
    <ContentSurface>
      <EmptyState icon={Grid2X2} title="Your personal Sudoku">
        <p>One game for your account, saved in My widgets. Your progress stays private to you.</p>
        {sudoku.error && (
          <p role="alert" className="error">
            {sudoku.error}
          </p>
        )}
        <div className="actions">
          <button
            type="button"
            onClick={onInstall}
            disabled={!sudoku.known || sudoku.offline || sudoku.pending}
          >
            Install personal Sudoku
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => void manual.refreshFrom('retry')}
            disabled={sudoku.pending || sudoku.offline}
            aria-disabled={retrying || undefined}
            aria-busy={retrying || undefined}
          >
            <ActionIndicator busy={retrying} icon={RefreshCw} />
            Refresh
          </button>
        </div>
      </EmptyState>
    </ContentSurface>
  )
}
