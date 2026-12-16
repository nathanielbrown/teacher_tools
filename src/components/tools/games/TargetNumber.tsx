import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  RotateCcw,
  Undo2,
  Eye,
  EyeOff,
  Sparkles,
  Clock,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { useLocalStorage, useIsMobile } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import {
  applyOperation,
  generateTargetPuzzle,
  TargetDifficulty,
  MathOp,
  TargetPuzzle,
} from './TargetNumber/solver';

export const TargetNumber: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [difficulty, setDifficulty] = useLocalStorage<TargetDifficulty>(
    'target_number_difficulty',
    'medium'
  );
  const [timerDuration, setTimerDuration] = useLocalStorage<number>(
    'target_number_timer',
    60
  );

  const [puzzle, setPuzzle] = useState<TargetPuzzle>(() =>
    generateTargetPuzzle(difficulty)
  );
  const [workspaceTiles, setWorkspaceTiles] = useState<WorkspaceTile[]>(() =>
    buildInitialTiles(puzzle.tiles)
  );
  const [steps, setSteps] = useState<UserStep[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [selectedOp, setSelectedOp] = useState<MathOp | null>(null);
  const [isSolved, setIsSolved] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [errorShake, setErrorShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(timerDuration);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const shakeTimeoutRef = useRef<number | null>(null);
  const stepSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (shakeTimeoutRef.current !== null) {
        window.clearTimeout(shakeTimeoutRef.current);
      }
    };
  }, []);

  const triggerShake = useCallback(() => {
    setErrorShake(true);
    if (shakeTimeoutRef.current !== null) {
      window.clearTimeout(shakeTimeoutRef.current);
    }
    shakeTimeoutRef.current = window.setTimeout(() => {
      setErrorShake(false);
      shakeTimeoutRef.current = null;
    }, 350);
  }, []);

  const loadNewPuzzle = useCallback(
    (nextDifficulty: TargetDifficulty, nextTimer: number) => {
      const next = generateTargetPuzzle(nextDifficulty);
      setPuzzle(next);
      setWorkspaceTiles(buildInitialTiles(next.tiles));
      setSteps([]);
      setSelectedLeftId(null);
      setSelectedOp(null);
      setIsSolved(false);
      setShowSolution(false);
      setTimeLeft(nextTimer);
      setIsTimerRunning(false);
    },
    []
  );

  const handleReset = useCallback(() => {
    loadNewPuzzle(difficulty, timerDuration);
    audioEngine.playTick(settings.soundTheme);
  }, [difficulty, timerDuration, loadNewPuzzle, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

  useEffect(() => {
    if (!isTimerRunning || timerDuration <= 0 || isSolved) return;

    const intervalId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          setIsTimerRunning(false);
          audioEngine.playAlarm(settings.soundTheme);
          return 0;
        }
        if (prev <= 6) {
          audioEngine.playTick(settings.soundTheme);
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isTimerRunning, timerDuration, isSolved, settings.soundTheme]);

  const handleDifficultyChange = (nextDiff: TargetDifficulty) => {
    setDifficulty(nextDiff);
    loadNewPuzzle(nextDiff, timerDuration);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleTimerDurationChange = (nextDuration: number) => {
    setTimerDuration(nextDuration);
    setTimeLeft(nextDuration);
    setIsTimerRunning(false);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleTileTap = (tile: WorkspaceTile) => {
    if (tile.isUsed || isSolved) return;

    if (selectedLeftId === null) {
      setSelectedLeftId(tile.id);
      audioEngine.playTick(settings.soundTheme);
      return;
    }

    if (selectedLeftId === tile.id) {
      if (selectedOp === null) {
        setSelectedLeftId(null);
        audioEngine.playTick(settings.soundTheme);
      }
      return;
    }

    if (selectedOp === null) {
      setSelectedLeftId(tile.id);
      audioEngine.playTick(settings.soundTheme);
      return;
    }

    const leftTile = workspaceTiles.find((t) => t.id === selectedLeftId);
    if (!leftTile) return;

    const result = applyOperation(leftTile.value, selectedOp, tile.value);
    if (result === null) {
      audioEngine.playError(settings.soundTheme);
      triggerShake();
      setSelectedOp(null);
      return;
    }

    stepSeqRef.current += 1;
    const createdId = `derived-${stepSeqRef.current}`;
    const nextStep: UserStep = {
      leftTileId: leftTile.id,
      rightTileId: tile.id,
      createdTileId: createdId,
      left: leftTile.value,
      op: selectedOp,
      right: tile.value,
      result,
    };

    setWorkspaceTiles((prev) => [
      ...prev.map((t) =>
        t.id === leftTile.id || t.id === tile.id ? { ...t, isUsed: true } : t
      ),
      { id: createdId, value: result, isUsed: false, isDerived: true },
    ]);
    setSteps((prev) => [...prev, nextStep]);
    setSelectedLeftId(null);
    setSelectedOp(null);

    if (result === puzzle.target) {
      setIsSolved(true);
      setIsTimerRunning(false);
      audioEngine.playSuccess(settings.soundTheme);
      confetti({ particleCount: 70, spread: 75, origin: { y: 0.65 } });
    } else {
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const handleOpTap = (op: MathOp) => {
    if (!selectedLeftId || isSolved) return;
    setSelectedOp((prev) => (prev === op ? null : op));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleUndo = () => {
    if (steps.length === 0) return;
    const last = steps[steps.length - 1];
    setSteps((prev) => prev.slice(0, -1));
    setWorkspaceTiles((prev) =>
      prev
        .filter((t) => t.id !== last.createdTileId)
        .map((t) =>
          t.id === last.leftTileId || t.id === last.rightTileId
            ? { ...t, isUsed: false }
            : t
        )
    );
    setSelectedLeftId(null);
    setSelectedOp(null);
    setIsSolved(false);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleClearSteps = () => {
    setWorkspaceTiles(buildInitialTiles(puzzle.tiles));
    setSteps([]);
    setSelectedLeftId(null);
    setSelectedOp(null);
    setIsSolved(false);
    audioEngine.playTick(settings.soundTheme);
  };

  const selectedLeftTile = workspaceTiles.find((t) => t.id === selectedLeftId);
  const currentDifficultyMeta =
    DIFFICULTY_OPTIONS.find((d) => d.id === difficulty) || DIFFICULTY_OPTIONS[1];

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        {/* Difficulty */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
            <FormattedMessage id="targetnumber.settings.level" defaultMessage="Level" />
          </label>
          <div className="grid grid-cols-1 gap-2">
            {DIFFICULTY_OPTIONS.map((opt) => {
              const isActive = difficulty === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => handleDifficultyChange(opt.id)}
                  className={`p-3.5 rounded-2xl border-2 flex items-center justify-between transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text border-border hover:border-primary/30'
                  }`}
                >
                  <span className="font-black text-sm uppercase tracking-wider">
                    <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
                  </span>
                  <span
                    className={`text-xs font-black tabular-nums ${
                      isActive ? 'text-white/80' : 'text-text/50'
                    }`}
                  >
                    {opt.rangeText}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Timer */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
            <FormattedMessage id="targetnumber.settings.timer" defaultMessage="Timer" />
          </label>
          <div className="grid grid-cols-4 gap-2">
            {TIMER_OPTIONS.map((opt) => {
              const isActive = timerDuration === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => handleTimerDurationChange(opt.value)}
                  className={`py-2.5 px-1 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/30'
                  }`}
                >
                  {opt.value === 0 ? (
                    <FormattedMessage id="targetnumber.timer.off" defaultMessage="Off" />
                  ) : (
                    opt.label
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        baseWidth={isMobile ? 640 : 1200}
        baseHeight={isMobile ? 1000 : 800}
        fluid={true}
      >
        <div className="w-full h-full flex flex-col items-center justify-between p-5 md:p-8 gap-5 overflow-y-auto custom-scrollbar">
          {/* Top Bar: Level Pill, Target Card, Optional Timer */}
          <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-4 shrink-0">
            <div className="px-4 py-2 rounded-2xl bg-surface-muted border-2 border-border text-xs md:text-sm font-black uppercase tracking-wider text-text/70">
              <FormattedMessage
                id={currentDifficultyMeta.labelId}
                defaultMessage={currentDifficultyMeta.defaultLabel}
              />
            </div>

            <div className="flex flex-col items-center">
              <span className="text-[11px] font-black uppercase tracking-[0.25em] text-text/50">
                <FormattedMessage id="targetnumber.label.target" defaultMessage="Target" />
              </span>
              <motion.div
                key={puzzle.target}
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className={`px-8 py-2.5 rounded-[2rem] border-4 text-5xl md:text-7xl font-black tabular-nums leading-none ${
                  isSolved
                    ? 'bg-success-bg border-success-border text-success'
                    : 'bg-primary/10 border-primary/30 text-primary'
                }`}
              >
                {puzzle.target}
              </motion.div>
            </div>

            {timerDuration > 0 ? (
              <button
                onClick={() => {
                  if (timeLeft === 0) {
                    setTimeLeft(timerDuration);
                    setIsTimerRunning(true);
                  } else {
                    setIsTimerRunning((prev) => !prev);
                  }
                  audioEngine.playTick(settings.soundTheme);
                }}
                className={`px-4 py-2.5 rounded-2xl border-2 font-black text-xl tabular-nums flex items-center gap-2 transition-all active:scale-95 ${
                  timeLeft <= 10 && timeLeft > 0
                    ? 'bg-caution-bg text-caution border-caution/40'
                    : timeLeft === 0
                    ? 'bg-caution-bg text-caution border-caution/40'
                    : 'bg-surface-muted text-text border-border'
                }`}
                aria-label={intl.formatMessage({
                  id: isTimerRunning
                    ? 'targetnumber.timer.pause'
                    : 'targetnumber.timer.start',
                  defaultMessage: isTimerRunning ? 'Pause timer' : 'Start timer',
                })}
              >
                <Clock size={20} aria-hidden="true" />
                <span>{timeLeft}s</span>
                {isTimerRunning ? (
                  <Pause size={16} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={16} fill="currentColor" aria-hidden="true" />
                )}
              </button>
            ) : (
              <div className="w-20 hidden sm:block" aria-hidden="true" />
            )}
          </div>

          {/* Solved Celebration Banner */}
          <AnimatePresence>
            {isSolved && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                className="px-6 py-3 rounded-2xl bg-success-bg border-4 border-success-border text-success font-black text-xl md:text-2xl flex items-center gap-3 shrink-0"
              >
                <Trophy size={26} aria-hidden="true" />
                <FormattedMessage id="targetnumber.solved" defaultMessage="Target Hit!" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Number Tiles */}
          <div className="w-full max-w-4xl flex flex-wrap items-center justify-center gap-3 md:gap-4">
            {workspaceTiles.map((tile) => {
              const isSelected = selectedLeftId === tile.id;
              return (
                <motion.button
                  key={tile.id}
                  layout
                  onClick={() => handleTileTap(tile)}
                  disabled={tile.isUsed || isSolved}
                  className={`min-w-[76px] md:min-w-[104px] h-20 md:h-24 px-4 rounded-[1.5rem] border-4 text-3xl md:text-5xl font-black tabular-nums transition-all active:scale-95 ${
                    tile.isUsed
                      ? 'bg-surface-muted border-border text-text/25 line-through opacity-40 cursor-default'
                      : isSelected
                      ? 'bg-primary text-white border-primary scale-105'
                      : tile.isDerived
                      ? 'bg-primary/10 border-primary/40 text-primary hover:border-primary'
                      : 'bg-surface border-border text-text hover:border-primary/40'
                  }`}
                >
                  {tile.value}
                </motion.button>
              );
            })}
          </div>

          {/* Equation Builder & Operators */}
          <motion.div
            animate={errorShake ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-4xl p-4 md:p-5 rounded-[2rem] bg-surface-muted border-2 border-border flex flex-col md:flex-row items-center justify-between gap-4 shrink-0"
          >
            {/* Preview */}
            <div className="flex items-center gap-2.5 text-2xl md:text-3xl font-black tabular-nums">
              <span
                className={`min-w-[60px] px-3 py-1.5 rounded-xl border-2 text-center ${
                  selectedLeftTile
                    ? 'bg-primary/10 border-primary/40 text-primary'
                    : 'bg-surface border-border text-text/30'
                }`}
              >
                {selectedLeftTile ? selectedLeftTile.value : '?'}
              </span>
              <span
                className={`min-w-[44px] px-2 py-1.5 rounded-xl border-2 text-center ${
                  selectedOp
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface border-border text-text/30'
                }`}
              >
                {selectedOp ?? '∘'}
              </span>
              <span className="min-w-[60px] px-3 py-1.5 rounded-xl border-2 bg-surface border-border text-text/30 text-center">
                ?
              </span>
            </div>

            {/* Operator Buttons */}
            <div className="flex items-center gap-2">
              {OPERATORS.map((op) => {
                const isActive = selectedOp === op;
                return (
                  <button
                    key={op}
                    onClick={() => handleOpTap(op)}
                    disabled={!selectedLeftId || isSolved}
                    className={`w-14 h-14 md:w-16 md:h-16 rounded-2xl border-4 text-2xl md:text-3xl font-black transition-all active:scale-95 disabled:opacity-35 ${
                      isActive
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface border-border text-text hover:border-primary/40'
                    }`}
                  >
                    {op}
                  </button>
                );
              })}
            </div>

            {/* Undo & Clear */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleUndo}
                disabled={steps.length === 0}
                className="px-4 py-3.5 rounded-2xl bg-surface border-2 border-border text-text/80 hover:border-primary/40 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-35"
              >
                <Undo2 size={18} aria-hidden="true" />
                <FormattedMessage id="targetnumber.action.undo" defaultMessage="Undo" />
              </button>
              <button
                onClick={handleClearSteps}
                disabled={steps.length === 0}
                className="px-4 py-3.5 rounded-2xl bg-surface border-2 border-border text-text/80 hover:border-primary/40 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-35"
              >
                <RotateCcw size={18} aria-hidden="true" />
                <FormattedMessage id="targetnumber.action.clear" defaultMessage="Clear" />
              </button>
            </div>
          </motion.div>

          {/* Working Steps */}
          {steps.length > 0 && (
            <div className="w-full max-w-4xl flex flex-wrap items-center justify-center gap-2 shrink-0">
              {steps.map((s, idx) => (
                <span
                  key={s.createdTileId}
                  className="px-4 py-2 rounded-xl bg-surface border-2 border-border text-sm md:text-base font-black text-text tabular-nums"
                >
                  {idx + 1}. {s.left} {s.op} {s.right} ={' '}
                  <span className="text-primary">{s.result}</span>
                </span>
              ))}
            </div>
          )}

          {/* Solution Drawer (Optional Reveal) */}
          <AnimatePresence>
            {showSolution && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="w-full max-w-3xl p-4 rounded-2xl bg-primary/5 border-2 border-primary/20 flex flex-wrap items-center justify-center gap-2.5 shrink-0"
              >
                <span className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5 mr-1">
                  <Sparkles size={15} aria-hidden="true" />
                  <FormattedMessage
                    id="targetnumber.solution.label"
                    defaultMessage="One way:"
                  />
                </span>
                {puzzle.solutionSteps.map((s, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-xl bg-surface border border-border text-sm font-black text-text tabular-nums"
                  >
                    {s.left} {s.op} {s.right} = {s.result}
                  </span>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Actions */}
          <div className="flex flex-wrap items-center justify-center gap-4 shrink-0">
            <button
              onClick={() => {
                setShowSolution((prev) => !prev);
                audioEngine.playTick(settings.soundTheme);
              }}
              className="px-6 py-4 rounded-[1.5rem] bg-surface border-4 border-border text-text/80 hover:border-primary/30 font-black text-sm md:text-base uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95"
            >
              {showSolution ? (
                <EyeOff size={20} aria-hidden="true" />
              ) : (
                <Eye size={20} aria-hidden="true" />
              )}
              {showSolution ? (
                <FormattedMessage
                  id="targetnumber.action.hideSolution"
                  defaultMessage="Hide Answer"
                />
              ) : (
                <FormattedMessage
                  id="targetnumber.action.showSolution"
                  defaultMessage="Show Answer"
                />
              )}
            </button>

            <button
              onClick={handleReset}
              className="px-8 py-4 rounded-[1.5rem] bg-primary text-white font-black text-sm md:text-base uppercase tracking-wider flex items-center gap-2.5 hover:bg-primary/90 transition-all active:scale-95"
            >
              <RefreshCw size={20} aria-hidden="true" />
              <FormattedMessage
                id="targetnumber.action.newPuzzle"
                defaultMessage="New Puzzle"
              />
            </button>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

// Helpers
const buildInitialTiles = (values: number[]): WorkspaceTile[] =>
  values.map((value, idx) => ({
    id: `base-${idx}`,
    value,
    isUsed: false,
    isDerived: false,
  }));

// Static content
const OPERATORS: readonly MathOp[] = ['+', '-', '×', '÷'];

const DIFFICULTY_OPTIONS = [
  {
    id: 'easy' as const,
    labelId: 'targetnumber.level.easy',
    defaultLabel: 'Easy',
    rangeText: '12–50',
  },
  {
    id: 'medium' as const,
    labelId: 'targetnumber.level.medium',
    defaultLabel: 'Medium',
    rangeText: '50–250',
  },
  {
    id: 'hard' as const,
    labelId: 'targetnumber.level.hard',
    defaultLabel: 'Hard',
    rangeText: '150–999',
  },
];

const TIMER_OPTIONS = [
  { value: 0, label: 'Off' },
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 90, label: '90s' },
] as const;

const HELP_CONTENT = (
  <HelpSteps
    titleId="targetnumber.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'targetnumber.help.step1',
        defaultMessage: 'Look at the target number at the top.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'targetnumber.help.step2',
        defaultMessage: 'Tap a number, pick +, −, ×, or ÷, then tap a second number.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'targetnumber.help.step3',
        defaultMessage: 'Use each tile once to make the target number.',
        badgeClassName: 'bg-success-bg text-success',
      },
      {
        id: 'targetnumber.help.step4',
        defaultMessage: 'Tap Undo to go back or Show Answer to see one way.',
        badgeClassName: 'bg-caution-bg text-caution',
      },
    ]}
  />
);

// Types
interface WorkspaceTile {
  id: string;
  value: number;
  isUsed: boolean;
  isDerived: boolean;
}

interface UserStep {
  leftTileId: string;
  rightTileId: string;
  createdTileId: string;
  left: number;
  op: MathOp;
  right: number;
  result: number;
}
