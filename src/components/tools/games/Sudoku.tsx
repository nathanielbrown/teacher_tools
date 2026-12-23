import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lightbulb, Plus, Trophy, Grid3X3 } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { audioEngine } from '@utils';
import { HelpSteps, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import {
  SudokuMode,
  getSudokuConfig,
  createEmptyGrid,
  hasConflict,
  generatePuzzle,
  isGridValid,
  isPuzzleSolved,
  findHintCell,
} from './Sudoku/engine';

export const Sudoku: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [mode, setMode] = useLocalStorage<SudokuMode>('sudoku_mode', 'easy9');
  const [grid, setGrid] = useLocalStorage<number[][]>('sudoku_grid', createEmptyGrid(9));
  const [initialGrid, setInitialGrid] = useLocalStorage<number[][]>(
    'sudoku_initial_grid',
    createEmptyGrid(9)
  );
  const [solution, setSolution] = useLocalStorage<number[][] | null>('sudoku_solution', null);
  const [status, setStatus] = useLocalStorage<'playing' | 'solved'>('sudoku_status', 'playing');
  const [showMistakes, setShowMistakes] = useLocalStorage<boolean>('sudoku_show_mistakes', true);
  const [stats, setStats] = useLocalStorage<Record<string, number>>('sudoku_stats', {
    kid4: 0,
    junior6: 0,
    easy9: 0,
    medium9: 0,
    hard9: 0,
  });

  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);
  const [hintCell, setHintCell] = useState<{ row: number; col: number } | null>(null);

  const soundThemeRef = useRef(settings.soundTheme);
  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const config = getSudokuConfig(mode);
  const { size, boxRows, boxCols } = config;

  const startNewPuzzle = useCallback(
    (targetMode: SudokuMode = mode) => {
      const generated = generatePuzzle(targetMode);
      setGrid(generated.puzzle.map((row) => [...row]));
      setInitialGrid(generated.puzzle.map((row) => [...row]));
      setSolution(generated.solution);
      setStatus('playing');
      setSelected(null);
      setHintCell(null);
    },
    [mode, setGrid, setInitialGrid, setSolution, setStatus]
  );

  // Guard against empty or mismatched grids from previous versions / mode switches
  useEffect(() => {
    const hasValidDimensions =
      isGridValid(grid, size) &&
      isGridValid(initialGrid, size) &&
      isGridValid(solution, size);
    const hasAnyClues =
      hasValidDimensions && initialGrid.some((row) => row.some((cell) => cell !== 0));

    if (!hasValidDimensions || !hasAnyClues) {
      startNewPuzzle(mode);
    }
  }, [grid, initialGrid, solution, size, mode, startNewPuzzle]);

  const activeGrid = isGridValid(grid, size) ? grid : createEmptyGrid(size);
  const activeInitial = isGridValid(initialGrid, size) ? initialGrid : createEmptyGrid(size);
  const activeSolution = isGridValid(solution, size) ? solution : null;

  const applyWinCheck = useCallback(
    (nextGrid: number[][]) => {
      if (isPuzzleSolved(nextGrid, activeSolution, boxRows, boxCols)) {
        setStatus('solved');
        setStats((prev) => ({ ...prev, [mode]: (prev[mode] || 0) + 1 }));
        setSelected(null);
        audioEngine.playSuccess(soundThemeRef.current);
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
      }
    },
    [activeSolution, boxRows, boxCols, mode, setStats, setStatus]
  );

  const handleNumberInput = useCallback(
    (num: number) => {
      if (!selected || status !== 'playing') return;
      if (num < 0 || num > size) return;
      if (activeInitial[selected.row]?.[selected.col] !== 0) return;

      const nextGrid = activeGrid.map((row, rIdx) =>
        rIdx === selected.row
          ? row.map((val, cIdx) => (cIdx === selected.col ? num : val))
          : [...row]
      );
      setGrid(nextGrid);
      setHintCell(null);
      audioEngine.playTick(soundThemeRef.current);
      applyWinCheck(nextGrid);
    },
    [selected, status, size, activeInitial, activeGrid, setGrid, applyWinCheck]
  );

  const handleCellClick = useCallback(
    (r: number, c: number) => {
      if (status !== 'playing') return;
      setSelected({ row: r, col: c });
      if (activeInitial[r]?.[c] !== 0) return;

      const nextVal = ((activeGrid[r]?.[c] ?? 0) + 1) % (size + 1);
      const nextGrid = activeGrid.map((row, rIdx) =>
        rIdx === r ? row.map((val, cIdx) => (cIdx === c ? nextVal : val)) : [...row]
      );
      setGrid(nextGrid);
      setHintCell(null);
      audioEngine.playTick(soundThemeRef.current);
      applyWinCheck(nextGrid);
    },
    [status, activeInitial, activeGrid, size, setGrid, applyWinCheck]
  );

  const handleCellContextMenu = useCallback(
    (e: React.MouseEvent, r: number, c: number) => {
      e.preventDefault();
      if (status !== 'playing') return;
      setSelected({ row: r, col: c });
      if (activeInitial[r]?.[c] !== 0) return;

      const nextVal = ((activeGrid[r]?.[c] ?? 0) + size) % (size + 1);
      const nextGrid = activeGrid.map((row, rIdx) =>
        rIdx === r ? row.map((val, cIdx) => (cIdx === c ? nextVal : val)) : [...row]
      );
      setGrid(nextGrid);
      setHintCell(null);
      audioEngine.playTick(soundThemeRef.current);
      applyWinCheck(nextGrid);
    },
    [status, activeInitial, activeGrid, size, setGrid, applyWinCheck]
  );

  const handleHint = useCallback(() => {
    if (status !== 'playing' || !activeSolution) return;
    const hint = findHintCell(activeGrid, activeInitial, activeSolution, selected);
    if (!hint) return;

    const nextGrid = activeGrid.map((row, rIdx) =>
      rIdx === hint.row
        ? row.map((val, cIdx) => (cIdx === hint.col ? hint.value : val))
        : [...row]
    );
    setGrid(nextGrid);
    setSelected({ row: hint.row, col: hint.col });
    setHintCell({ row: hint.row, col: hint.col });
    audioEngine.playReady(soundThemeRef.current);
    applyWinCheck(nextGrid);
  }, [status, activeSolution, activeGrid, activeInitial, selected, setGrid, applyWinCheck]);

  const handleReset = useCallback(() => {
    setGrid(activeInitial.map((row) => [...row]));
    setStatus('playing');
    setSelected(null);
    setHintCell(null);
    audioEngine.playTick(soundThemeRef.current);
  }, [activeInitial, setGrid, setStatus]);

  const handleModeChange = useCallback(
    (nextMode: SudokuMode) => {
      setMode(nextMode);
      startNewPuzzle(nextMode);
      audioEngine.playTick(soundThemeRef.current);
    },
    [setMode, startNewPuzzle]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (status !== 'playing') return;

      if (e.key >= '1' && e.key <= String(size)) {
        handleNumberInput(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        handleNumberInput(0);
      } else if (selected) {
        if (e.key === 'ArrowUp' && selected.row > 0) {
          e.preventDefault();
          setSelected({ row: selected.row - 1, col: selected.col });
        } else if (e.key === 'ArrowDown' && selected.row < size - 1) {
          e.preventDefault();
          setSelected({ row: selected.row + 1, col: selected.col });
        } else if (e.key === 'ArrowLeft' && selected.col > 0) {
          e.preventDefault();
          setSelected({ row: selected.row, col: selected.col - 1 });
        } else if (e.key === 'ArrowRight' && selected.col < size - 1) {
          e.preventDefault();
          setSelected({ row: selected.row, col: selected.col + 1 });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, size, selected, handleNumberInput]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleHint}
          disabled={status !== 'playing' || !activeSolution}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-info-bg border-2 border-info-border text-info font-black text-xs uppercase tracking-wider disabled:opacity-40 transition-all active:scale-95"
        >
          <Lightbulb size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="sudoku.action.hint" defaultMessage="Hint" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            startNewPuzzle(mode);
            audioEngine.playTick(soundThemeRef.current);
          }}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-wider transition-all active:scale-95"
        >
          <Plus size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="sudoku.action.new_game" defaultMessage="New Puzzle" />
          </span>
        </button>
      </div>
    ),
    [handleHint, status, activeSolution, startNewPuzzle, mode]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    onReset: handleReset,
    help: HELP_CONTENT,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const totalSolved = Object.values(stats).reduce((sum, val) => sum + Number(val || 0), 0);
  const selectedVal = selected ? activeGrid[selected.row]?.[selected.col] || 0 : 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'sudoku.config.title',
          defaultMessage: 'Puzzle Settings',
        })}
        compact
      >
        <div className="space-y-5">
          <div className="space-y-2.5">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage id="sudoku.config.level" defaultMessage="Grid & Level" />
            </span>
            <div className="grid grid-cols-1 gap-2">
              {MODE_OPTIONS.map((option) => {
                const isActive = mode === option.mode;
                return (
                  <button
                    key={option.mode}
                    type="button"
                    onClick={() => handleModeChange(option.mode)}
                    className={`flex items-center justify-between px-4 py-3 rounded-2xl border-2 font-black text-xs uppercase tracking-wider transition-all active:scale-[0.99] ${
                      isActive
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text border-border hover:border-primary/40'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Grid3X3 size={14} aria-hidden="true" />
                      <FormattedMessage id={option.labelId} defaultMessage={option.defaultLabel} />
                    </span>
                    <span className={`text-[11px] tabular-nums ${isActive ? 'text-white/80' : 'text-slate-400'}`}>
                      {stats[option.mode] || 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <SettingsToggle
            label={
              <FormattedMessage id="sudoku.config.show_mistakes" defaultMessage="Show Mistakes" />
            }
            isOn={showMistakes}
            onToggle={() => setShowMistakes((prev) => !prev)}
          />

          <div className="p-4 rounded-2xl bg-surface-muted border-2 border-border flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-slate-500">
              <FormattedMessage id="sudoku.stats.solved" defaultMessage="Solved" />
            </span>
            <span className="text-2xl font-black text-primary tabular-nums">{totalSolved}</span>
          </div>
        </div>
      </SettingsPanel>

      {/* Main Board Stage */}
      <ToolPanel scalable={false} contentClassName="p-3 sm:p-5 lg:p-6 items-center justify-between gap-3 overflow-y-auto">
        <div className="flex items-center justify-between w-full max-w-lg shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-info-bg border border-info-border text-info text-xs font-black uppercase tracking-wider">
            <FormattedMessage
              id={MODE_OPTIONS.find((m) => m.mode === mode)?.labelId ?? 'sudoku.mode.easy9'}
              defaultMessage={MODE_OPTIONS.find((m) => m.mode === mode)?.defaultLabel ?? '9×9 Easy'}
            />
          </div>
          <p className="text-xs font-bold text-slate-400 text-right">
            <FormattedMessage
              id="sudoku.status.tap_hint"
              defaultMessage="Tap a box to change its number"
            />
          </p>
        </div>

        {/* Square Sudoku Grid */}
        <div className="relative w-full max-w-[min(520px,64vh)] aspect-square shrink-0 my-auto">
          <div
            className="grid w-full h-full rounded-2xl border-4 border-text bg-surface overflow-hidden"
            style={{
              gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
            }}
          >
            {activeGrid.map((row, r) =>
              row.map((cell, c) => {
                const isSelected = selected?.row === r && selected?.col === c;
                const isInitial = activeInitial[r][c] !== 0;
                const isHinted = hintCell?.row === r && hintCell?.col === c;
                const sameGroup =
                  selected &&
                  (selected.row === r ||
                    selected.col === c ||
                    (Math.floor(selected.row / boxRows) === Math.floor(r / boxRows) &&
                      Math.floor(selected.col / boxCols) === Math.floor(c / boxCols)));
                const sameNumber = selectedVal !== 0 && cell === selectedVal;

                const hasBoxConflict =
                  showMistakes &&
                  cell !== 0 &&
                  hasConflict(activeGrid, r, c, cell, boxRows, boxCols, true);
                const matchesWrongSolution =
                  showMistakes &&
                  cell !== 0 &&
                  !isInitial &&
                  activeSolution !== null &&
                  activeSolution[r]?.[c] !== cell;
                const isWrong = hasBoxConflict || matchesWrongSolution;

                const rightBorder =
                  c === size - 1
                    ? ''
                    : (c + 1) % boxCols === 0
                    ? 'border-r-2 border-r-text'
                    : 'border-r border-r-border';
                const bottomBorder =
                  r === size - 1
                    ? ''
                    : (r + 1) % boxRows === 0
                    ? 'border-b-2 border-b-text'
                    : 'border-b border-b-border';

                let cellStyle = isInitial
                  ? 'bg-surface-muted text-text font-black'
                  : 'bg-surface text-primary font-extrabold';
                if (sameGroup && !isSelected) {
                  cellStyle = isInitial
                    ? 'bg-primary/10 text-text font-black'
                    : 'bg-primary/5 text-primary font-extrabold';
                }
                if (sameNumber && !isSelected) {
                  cellStyle = 'bg-primary/20 text-primary font-black';
                }
                if (isHinted && !isSelected) {
                  cellStyle = 'bg-success-bg text-success font-black';
                }
                if (isWrong && !isSelected) {
                  cellStyle = 'bg-caution-bg text-caution font-black';
                }
                if (isSelected) {
                  cellStyle = isWrong
                    ? 'bg-caution text-white font-black'
                    : 'bg-primary text-white font-black';
                }

                const fontSizeClass =
                  size === 4
                    ? 'text-2xl sm:text-3xl'
                    : size === 6
                    ? 'text-xl sm:text-2xl'
                    : 'text-lg sm:text-2xl';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    aria-label={`Row ${r + 1} Column ${c + 1}${cell ? ` value ${cell}` : ' empty'}`}
                    onClick={() => handleCellClick(r, c)}
                    onContextMenu={(e) => handleCellContextMenu(e, r, c)}
                    className={`flex items-center justify-center tabular-nums transition-colors select-none touch-manipulation ${fontSizeClass} ${rightBorder} ${bottomBorder} ${cellStyle}`}
                  >
                    {cell !== 0 ? cell : ''}
                  </button>
                );
              })
            )}
          </div>

          <AnimatePresence>
            {status === 'solved' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-surface/95 backdrop-blur-md rounded-2xl border-4 border-success-border flex flex-col items-center justify-center p-6 text-center z-20 gap-4"
              >
                <div className="w-20 h-20 rounded-3xl bg-amber-400 text-white flex items-center justify-center">
                  <Trophy size={44} strokeWidth={2.5} aria-hidden="true" />
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-text uppercase tracking-tight">
                  <FormattedMessage id="sudoku.status.winner" defaultMessage="You Solved It!" />
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    startNewPuzzle(mode);
                    audioEngine.playTick(soundThemeRef.current);
                  }}
                  className="px-8 py-3.5 rounded-2xl bg-primary text-white font-black text-sm uppercase tracking-wider active:scale-95 transition-transform"
                >
                  <FormattedMessage id="sudoku.status.next_puzzle" defaultMessage="Next Puzzle" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* On-Screen Number Pad (touch-friendly direct entry) */}
        {status === 'playing' && (
          <div className="w-full max-w-lg shrink-0 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {Array.from({ length: size }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                disabled={!selected || activeInitial[selected.row]?.[selected.col] !== 0}
                onClick={() => handleNumberInput(num)}
                aria-label={`Set ${num}`}
                className="min-w-[44px] min-h-[44px] flex-1 max-w-[56px] rounded-xl border-2 border-border bg-surface-muted text-text font-black text-lg tabular-nums hover:border-primary hover:text-primary active:scale-95 disabled:opacity-40 transition-all touch-manipulation"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={!selected || activeInitial[selected.row]?.[selected.col] !== 0}
              onClick={() => handleNumberInput(0)}
              aria-label={intl.formatMessage({ id: 'shared.action.clear', defaultMessage: 'Clear' })}
              className="min-w-[56px] min-h-[44px] px-3 rounded-xl border-2 border-border bg-surface-muted text-text/75 font-black text-xs uppercase tracking-wider hover:border-caution hover:text-caution active:scale-95 disabled:opacity-40 transition-all touch-manipulation"
            >
              <FormattedMessage id="shared.action.clear" defaultMessage="Clear" />
            </button>
          </div>
        )}
      </ToolPanel>
    </div>
  );
};

interface ModeOption {
  mode: SudokuMode;
  labelId: string;
  defaultLabel: string;
}

const MODE_OPTIONS: readonly ModeOption[] = [
  { mode: 'kid4', labelId: 'sudoku.mode.kid4', defaultLabel: '4×4 Kid' },
  { mode: 'junior6', labelId: 'sudoku.mode.junior6', defaultLabel: '6×6 Junior' },
  { mode: 'easy9', labelId: 'sudoku.mode.easy9', defaultLabel: '9×9 Easy' },
  { mode: 'medium9', labelId: 'sudoku.mode.medium9', defaultLabel: '9×9 Medium' },
  { mode: 'hard9', labelId: 'sudoku.mode.hard9', defaultLabel: '9×9 Hard' },
];

const HELP_CONTENT = (
  <HelpSteps prefix="sudoku" stepCount={4} />
);
