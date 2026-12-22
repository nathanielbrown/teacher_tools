import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Undo2, Lightbulb, Play, Square, Trophy, Plus, RotateCcw, Star } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps, SettingsToggle, RangeSlider } from '@shared';
import { useLocalStorage, useIsMobile } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { WHEEL_PALETTE } from '@data/palettes';
import {
  PegIndex,
  TowersState,
  HanoiMove,
  createInitialTowers,
  getMinMoves,
  moveDisc,
  isTowersSolved,
  getNextOptimalMove,
} from './TowersOfHanoi/logic';

const DISC_COUNT_OPTIONS = [3, 4, 5, 6, 7] as const;
const PEG_LABELS: readonly string[] = ['A', 'B', 'C'];

const HELP_CONTENT = (
  <HelpSteps
    titleId="towersofhanoi.help.title"
    titleDefault="How to Play Towers of Hanoi"
    steps={[
      {
        id: 'towersofhanoi.help.step1',
        defaultMessage: 'Tap a pole to lift its top ring, then tap another pole to place it.',
      },
      {
        id: 'towersofhanoi.help.step2',
        defaultMessage: 'You can only put a smaller ring on top of a bigger ring.',
      },
      {
        id: 'towersofhanoi.help.step3',
        defaultMessage: 'Move all rings to pole C in as few moves as possible!',
      },
    ]}
  />
);

export const TowersOfHanoi: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [discCount, setDiscCount] = useLocalStorage<number>('hanoi_disc_count', 4);
  const [showNumbers, setShowNumbers] = useLocalStorage<boolean>('hanoi_show_numbers', true);
  const [solveSpeed, setSolveSpeed] = useLocalStorage<number>('hanoi_solve_speed', 450);

  const [towers, setTowers] = useState<TowersState>(() => createInitialTowers(discCount));
  const [selectedPeg, setSelectedPeg] = useState<PegIndex | null>(null);
  const [moves, setMoves] = useState<number>(0);
  const [history, setHistory] = useState<TowersState[]>([]);
  const [isAutoSolving, setIsAutoSolving] = useState<boolean>(false);
  const [hintMove, setHintMove] = useState<HanoiMove | null>(null);
  const [hasError, setHasError] = useState<boolean>(false);
  const [shakePeg, setShakePeg] = useState<PegIndex | null>(null);

  const hintTimeoutRef = useRef<number | null>(null);
  const errorTimeoutRef = useRef<number | null>(null);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const clearTimers = useCallback(() => {
    if (hintTimeoutRef.current !== null) {
      window.clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    if (errorTimeoutRef.current !== null) {
      window.clearTimeout(errorTimeoutRef.current);
      errorTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const isSolved = isTowersSolved(towers, discCount);
  const minMoves = getMinMoves(discCount);

  const startNewGame = useCallback(
    (nextCount: number) => {
      clearTimers();
      setIsAutoSolving(false);
      setTowers(createInitialTowers(nextCount));
      setSelectedPeg(null);
      setMoves(0);
      setHistory([]);
      setHintMove(null);
      setHasError(false);
      setShakePeg(null);
    },
    [clearTimers]
  );

  const handleReset = useCallback(() => {
    startNewGame(discCount);
    audioEngine.playTick(soundThemeRef.current);
  }, [discCount, startNewGame]);

  const handleDiscCountChange = useCallback(
    (nextCount: number) => {
      setDiscCount(nextCount);
      startNewGame(nextCount);
      audioEngine.playTick(soundThemeRef.current);
    },
    [setDiscCount, startNewGame]
  );

  const applyMove = useCallback(
    (from: PegIndex, to: PegIndex) => {
      const nextTowers = moveDisc(towers, from, to);
      if (!nextTowers) {
        audioEngine.playError(soundThemeRef.current);
        setHasError(true);
        setShakePeg(to);
        setSelectedPeg(null);
        if (errorTimeoutRef.current !== null) {
          window.clearTimeout(errorTimeoutRef.current);
        }
        errorTimeoutRef.current = window.setTimeout(() => {
          setHasError(false);
          setShakePeg(null);
          errorTimeoutRef.current = null;
        }, 1200);
        return false;
      }

      setHistory((prev) => [...prev, towers]);
      setTowers(nextTowers);
      setMoves((prev) => prev + 1);
      setSelectedPeg(null);
      setHintMove(null);
      setHasError(false);

      if (isTowersSolved(nextTowers, discCount)) {
        audioEngine.playSuccess(soundThemeRef.current);
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
        setIsAutoSolving(false);
      } else {
        audioEngine.playTick(soundThemeRef.current);
      }
      return true;
    },
    [towers, discCount]
  );

  const handlePegTap = useCallback(
    (peg: PegIndex) => {
      if (isAutoSolving || isSolved) return;

      if (selectedPeg === null) {
        if (towers[peg].length > 0) {
          setSelectedPeg(peg);
          setHasError(false);
          audioEngine.playTick(soundThemeRef.current);
        }
        return;
      }

      if (selectedPeg === peg) {
        setSelectedPeg(null);
        return;
      }

      applyMove(selectedPeg, peg);
    },
    [isAutoSolving, isSolved, selectedPeg, towers, applyMove]
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0 || isAutoSolving) return;
    const prevTowers = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setTowers(prevTowers);
    setMoves((prev) => Math.max(0, prev - 1));
    setSelectedPeg(null);
    setHintMove(null);
    setHasError(false);
    audioEngine.playTick(soundThemeRef.current);
  }, [history, isAutoSolving]);

  const handleHint = useCallback(() => {
    if (isSolved || isAutoSolving) return;
    const nextMove = getNextOptimalMove(towers, discCount, 2);
    if (!nextMove) return;
    setHintMove(nextMove);
    setSelectedPeg(nextMove.from);
    audioEngine.playReady(soundThemeRef.current);
    if (hintTimeoutRef.current !== null) {
      window.clearTimeout(hintTimeoutRef.current);
    }
    hintTimeoutRef.current = window.setTimeout(() => {
      setHintMove(null);
      hintTimeoutRef.current = null;
    }, 1800);
  }, [isSolved, isAutoSolving, towers, discCount]);

  const toggleAutoSolve = useCallback(() => {
    if (isSolved) return;
    setSelectedPeg(null);
    setHintMove(null);
    setHasError(false);
    setIsAutoSolving((prev) => !prev);
  }, [isSolved]);

  useEffect(() => {
    if (!isAutoSolving) return;
    const intervalId = window.setInterval(() => {
      setTowers((current) => {
        if (isTowersSolved(current, discCount)) {
          setIsAutoSolving(false);
          return current;
        }
        const nextMove = getNextOptimalMove(current, discCount, 2);
        if (!nextMove) {
          setIsAutoSolving(false);
          return current;
        }
        const updated = moveDisc(current, nextMove.from, nextMove.to);
        if (!updated) {
          setIsAutoSolving(false);
          return current;
        }
        setHistory((prev) => [...prev, current]);
        setMoves((prev) => prev + 1);
        if (isTowersSolved(updated, discCount)) {
          audioEngine.playSuccess(soundThemeRef.current);
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
          setIsAutoSolving(false);
        } else {
          audioEngine.playTick(soundThemeRef.current);
        }
        return updated;
      });
    }, solveSpeed);

    return () => window.clearInterval(intervalId);
  }, [isAutoSolving, discCount, solveSpeed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === '1') handlePegTap(0);
      else if (e.key === '2') handlePegTap(1);
      else if (e.key === '3') handlePegTap(2);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePegTap]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <button
          onClick={handleUndo}
          disabled={history.length === 0 || isAutoSolving}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border-2 border-border text-text font-black text-xs uppercase tracking-wider disabled:opacity-40 hover:border-primary/40 transition-all active:scale-95"
        >
          <Undo2 size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="towersofhanoi.action.undo" defaultMessage="Undo" />
          </span>
        </button>

        <button
          onClick={handleHint}
          disabled={isSolved || isAutoSolving}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-info-bg border-2 border-info-border text-info font-black text-xs uppercase tracking-wider disabled:opacity-40 transition-all active:scale-95"
        >
          <Lightbulb size={14} aria-hidden="true" />
          <span className="hidden sm:inline">
            <FormattedMessage id="towersofhanoi.action.hint" defaultMessage="Hint" />
          </span>
        </button>

        <button
          onClick={toggleAutoSolve}
          disabled={isSolved}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 font-black text-xs uppercase tracking-wider disabled:opacity-40 transition-all active:scale-95 ${
            isAutoSolving
              ? 'bg-warning-bg border-warning-border text-warning'
              : 'bg-success-bg border-success-border text-success'
          }`}
        >
          {isAutoSolving ? (
            <Square size={14} fill="currentColor" aria-hidden="true" />
          ) : (
            <Play size={14} fill="currentColor" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isAutoSolving ? (
              <FormattedMessage id="towersofhanoi.action.stop" defaultMessage="Stop" />
            ) : (
              <FormattedMessage id="towersofhanoi.action.solve" defaultMessage="Auto Solve" />
            )}
          </span>
        </button>
      </div>
    ),
    [handleUndo, handleHint, toggleAutoSolve, history.length, isAutoSolving, isSolved]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'towersofhanoi.config.title',
          defaultMessage: 'Game Settings',
        })}
        compact
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage id="towersofhanoi.config.rings" defaultMessage="Rings" />
            </span>
            <div className="grid grid-cols-5 gap-2">
              {DISC_COUNT_OPTIONS.map((count) => {
                const active = discCount === count;
                return (
                  <button
                    key={count}
                    onClick={() => handleDiscCountChange(count)}
                    className={`py-2.5 rounded-xl text-sm font-black border-2 transition-all active:scale-95 ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text border-border hover:border-primary/40'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>

          <SettingsToggle
            label={
              <FormattedMessage
                id="towersofhanoi.config.show_numbers"
                defaultMessage="Show Numbers"
              />
            }
            isOn={showNumbers}
            onToggle={() => setShowNumbers((prev) => !prev)}
          />

          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={
                <FormattedMessage id="towersofhanoi.config.speed" defaultMessage="Solve Speed" />
              }
              value={1100 - solveSpeed}
              min={200}
              max={900}
              step={50}
              displayValue={`${(solveSpeed / 1000).toFixed(2)}s`}
              onChange={(val) => setSolveSpeed(1100 - val)}
            />
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel className="p-4 lg:p-6 bg-surface text-text border-border" alignTop>
        <div className="flex flex-col w-full h-full justify-between gap-4">
          {/* HUD & Rule Feedback */}
          <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <div className="px-4 py-2 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-slate-400">
                  <FormattedMessage id="towersofhanoi.hud.moves" defaultMessage="Moves" />
                </span>
                <span className="text-xl font-black text-text tabular-nums">{moves}</span>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-info-bg border-2 border-info-border flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-info">
                  <FormattedMessage id="towersofhanoi.hud.best" defaultMessage="Best" />
                </span>
                <span className="text-xl font-black text-info tabular-nums">{minMoves}</span>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {hasError ? (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="px-4 py-2 rounded-2xl bg-caution-bg border-2 border-caution-border text-caution text-sm font-black"
                >
                  <FormattedMessage
                    id="towersofhanoi.error.smaller_only"
                    defaultMessage="Smaller rings only!"
                  />
                </motion.div>
              ) : hintMove ? (
                <motion.div
                  key="hint"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="px-4 py-2 rounded-2xl bg-info-bg border-2 border-info-border text-info text-sm font-black"
                >
                  <FormattedMessage
                    id="towersofhanoi.hint.move"
                    defaultMessage="Move {from} to {to}"
                    values={{
                      from: PEG_LABELS[hintMove.from],
                      to: PEG_LABELS[hintMove.to],
                    }}
                  />
                </motion.div>
              ) : (
                <div className="px-4 py-2 rounded-2xl bg-surface-muted border-2 border-border text-sm font-bold text-slate-500">
                  {selectedPeg !== null ? (
                    <FormattedMessage
                      id="towersofhanoi.status.place"
                      defaultMessage="Tap a pole to place the ring"
                    />
                  ) : (
                    <FormattedMessage
                      id="towersofhanoi.status.pick"
                      defaultMessage="Tap a pole to lift a ring"
                    />
                  )}
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Towers Stage */}
          <div className="relative flex-1 min-h-0 flex flex-col justify-end">
            <div className="grid grid-cols-3 gap-4 lg:gap-8 h-full max-h-[460px] items-end pb-2">
              {([0, 1, 2] as PegIndex[]).map((pegIdx) => {
                const stack = towers[pegIdx];
                const isSelected = selectedPeg === pegIdx;
                const isHintFrom = hintMove?.from === pegIdx;
                const isHintTo = hintMove?.to === pegIdx;
                const isShaking = shakePeg === pegIdx;

                return (
                  <motion.button
                    key={pegIdx}
                    type="button"
                    onClick={() => handlePegTap(pegIdx)}
                    animate={isShaking ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
                    transition={{ duration: 0.3 }}
                    aria-label={`Pole ${PEG_LABELS[pegIdx]}`}
                    className={`relative h-full min-h-[240px] flex flex-col items-center justify-end pt-8 pb-3 px-2 rounded-3xl border-2 transition-colors focus:outline-none ${
                      isSelected
                        ? 'bg-primary/5 border-primary'
                        : isHintFrom || isHintTo
                          ? 'bg-info-bg/60 border-info-border'
                          : 'bg-surface-muted/40 border-border hover:border-primary/40'
                    }`}
                  >
                    {/* Goal Marker on Pole C */}
                    {pegIdx === 2 && (
                      <div className="absolute top-3 right-3 flex items-center gap-1 px-2 py-1 rounded-full bg-warning-bg border border-warning-border text-warning text-[10px] font-black uppercase tracking-wider">
                        <Star size={12} fill="currentColor" aria-hidden="true" />
                        <span>
                          <FormattedMessage id="towersofhanoi.goal" defaultMessage="Goal" />
                        </span>
                      </div>
                    )}

                    {/* Vertical Rod */}
                    <div
                      className="absolute bottom-6 w-3 rounded-t-full bg-slate-300"
                      style={{ height: '72%' }}
                      aria-hidden="true"
                    />

                    {/* Rings Stack */}
                    <div className="relative z-10 w-full flex flex-col-reverse items-center gap-1.5 pb-1">
                      {stack.map((disc, stackPos) => {
                        const isTop = stackPos === stack.length - 1;
                        const lifted = isSelected && isTop;
                        const widthPercent = 28 + (disc / discCount) * 64;
                        const color = WHEEL_PALETTE[(disc - 1) % WHEEL_PALETTE.length];

                        return (
                          <motion.div
                            key={disc}
                            layout
                            animate={{ y: lifted ? -18 : 0 }}
                            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                            style={{
                              width: `${widthPercent}%`,
                              backgroundColor: color,
                            }}
                            className={`h-8 sm:h-10 rounded-2xl flex items-center justify-center border-2 ${
                              lifted ? 'border-text' : 'border-white/60'
                            }`}
                          >
                            {showNumbers && (
                              <span className="text-white font-black text-sm sm:text-base leading-none select-none">
                                {disc}
                              </span>
                            )}
                          </motion.div>
                        );
                      })}
                    </div>

                    {/* Base Platform */}
                    <div className="relative z-10 w-full h-4 rounded-xl bg-slate-300" />
                  </motion.button>
                );
              })}
            </div>

            {/* Pole Labels */}
            <div className="grid grid-cols-3 gap-4 lg:gap-8 shrink-0 pt-2">
              {PEG_LABELS.map((label, idx) => (
                <div
                  key={label}
                  className="text-center text-sm font-black uppercase tracking-widest text-slate-500"
                >
                  {label}
                  {idx === 2 ? ' ★' : ''}
                </div>
              ))}
            </div>

            {/* Victory Overlay Card */}
            <AnimatePresence>
              {isSolved && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 backdrop-blur-sm rounded-3xl p-4"
                >
                  <div className="bg-surface border-4 border-success-border rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-5">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-success-bg text-success flex items-center justify-center">
                      <Trophy size={30} aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-2xl font-black text-text">
                        <FormattedMessage
                          id="towersofhanoi.win.title"
                          defaultMessage="Awesome Job!"
                        />
                      </h3>
                      <p className="text-sm font-bold text-slate-500">
                        <FormattedMessage
                          id="towersofhanoi.win.summary"
                          defaultMessage="Solved in {moves} moves (Best: {best})"
                          values={{ moves, best: minMoves }}
                        />
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        onClick={handleReset}
                        className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-white font-black text-sm uppercase tracking-wider active:scale-95 transition-transform"
                      >
                        <RotateCcw size={16} aria-hidden="true" />
                        <FormattedMessage
                          id="towersofhanoi.win.again"
                          defaultMessage="Play Again"
                        />
                      </button>
                      {discCount < 7 && (
                        <button
                          onClick={() => handleDiscCountChange(discCount + 1)}
                          className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-success-bg border-2 border-success-border text-success font-black text-sm uppercase tracking-wider active:scale-95 transition-transform"
                        >
                          <Plus size={16} aria-hidden="true" />
                          <FormattedMessage
                            id="towersofhanoi.win.next_ring"
                            defaultMessage="Add 1 Ring"
                          />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};
