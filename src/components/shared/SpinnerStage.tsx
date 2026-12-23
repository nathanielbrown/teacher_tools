import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CircleDot, List, Play } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useIsMobile, useWheelSpin } from '@hooks';
import { WHEEL_PALETTE } from '@data/palettes';
import { audioEngine } from '@utils';
import { ToolPanel } from './ToolPanel';
import { SpinWheel } from './SpinWheel';

export type SpinnerMode = 'wheel' | 'list';

export interface SpinnerWinnerActionsContext<T extends string | number> {
  winner: T;
  winningIndex: number;
  spinAgain: () => void;
  dismiss: () => void;
}

export interface SpinnerStageProps<T extends string | number = string> {
  items: T[];
  colors?: readonly string[];
  mode: SpinnerMode;
  onModeChange: (mode: SpinnerMode) => void;
  durationSec?: number;
  jitterScale?: number;
  maxLabelChars?: number;
  computeTargetRotation?: (
    currentRotation: number,
    winningIndex: number,
    itemCount: number,
    extraSpins: number,
    jitter: number
  ) => number;
  canSpin?: boolean;
  celebrateWithConfetti?: boolean;
  spinTrigger?: number;
  resetTrigger?: number;
  onSpinningChange?: (isSpinning: boolean) => void;
  onSpinComplete?: (winner: T, winningIndex: number) => void;
  renderWinnerActions?: (ctx: SpinnerWinnerActionsContext<T>) => React.ReactNode;
  emptyMessage?: React.ReactNode;
  winnerLabel?: React.ReactNode;
  spinLabel?: React.ReactNode;
  stageFooter?: React.ReactNode;
  wrapperClassName?: string;
  testIdPrefix?: string;
}

const LIST_SIZE = 9;
const MIDDLE_INDEX = 4;

const buildInitialList = <T extends string | number>(items: T[]): T[] => {
  if (items.length === 0) return [];
  return Array.from(
    { length: LIST_SIZE },
    (_, i) => items[(i - MIDDLE_INDEX + items.length * LIST_SIZE) % items.length]
  );
};

interface SpinnerListViewProps<T extends string | number> {
  items: T[];
  colors: readonly string[];
  spinning: boolean;
  winner: T | null;
  winnerIndex: number;
  onFinish: (winningItem: T, winningIndex: number) => void;
  isMobile: boolean;
}

const SpinnerListView = <T extends string | number>({
  items,
  colors,
  spinning,
  winner,
  winnerIndex,
  onFinish,
  isMobile,
}: SpinnerListViewProps<T>) => {
  const { settings } = useSettings();
  const [displayItems, setDisplayItems] = useState<T[]>(() => buildInitialList(items));
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speedRef = useRef(50);
  const iterationsRef = useRef(0);
  const maxIterations = 28;

  useEffect(() => {
    if (!spinning) {
      setDisplayItems(buildInitialList(items));
    }
  }, [items, spinning]);

  useEffect(() => {
    if (!spinning || items.length === 0) return undefined;

    iterationsRef.current = 0;
    speedRef.current = 50;

    const tick = () => {
      iterationsRef.current += 1;

      setDisplayItems((prev) => {
        const next = [...prev];
        next.pop();
        const nextItem = items[Math.floor(Math.random() * items.length)];
        next.unshift(nextItem);
        return next;
      });
      audioEngine.playTick(settings.soundTheme);

      if (iterationsRef.current < maxIterations) {
        speedRef.current = 50 + Math.pow(iterationsRef.current / maxIterations, 2) * 480;
        timerRef.current = setTimeout(tick, speedRef.current);
      } else {
        const chosen = winner ?? items[0];
        const chosenIdx = winnerIndex >= 0 ? winnerIndex : items.indexOf(chosen);
        setDisplayItems((prev) => {
          const final = [...prev];
          final[MIDDLE_INDEX] = chosen;
          return final;
        });
        onFinish(chosen, chosenIdx);
      }
    };

    tick();

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [spinning, items, winner, winnerIndex, onFinish, settings.soundTheme]);

  return (
    <div className="relative flex flex-col items-center justify-center gap-2">
      <div
        className={`absolute ${
          isMobile
            ? 'left-[-18px] border-l-[14px] border-t-[9px] border-b-[9px]'
            : 'left-[-34px] border-l-[22px] border-t-[13px] border-b-[13px]'
        } top-1/2 -translate-y-1/2 w-0 h-0 border-t-transparent border-b-transparent border-l-slate-800 z-20`}
      />
      <div
        className={`absolute ${
          isMobile
            ? 'right-[-18px] border-r-[14px] border-t-[9px] border-b-[9px]'
            : 'right-[-34px] border-r-[22px] border-t-[13px] border-b-[13px]'
        } top-1/2 -translate-y-1/2 w-0 h-0 border-t-transparent border-b-transparent border-r-slate-800 z-20`}
      />

      <div
        className={`bg-surface rounded-3xl border-4 sm:border-8 border-white overflow-hidden ${
          isMobile ? 'w-[240px]' : 'w-[340px]'
        }`}
      >
        {displayItems.map((item, i) => {
          const colorIndex = Math.max(0, items.indexOf(item));
          const backgroundColor = colors[colorIndex % colors.length];
          const isMiddle = i === MIDDLE_INDEX;

          return (
            <motion.div
              key={`${String(item)}-${i}`}
              layout
              className={`${
                isMobile ? 'h-9 text-base' : 'h-12 text-xl'
              } flex items-center justify-center font-black tracking-wider tabular-nums text-white transition-all duration-200 px-3 ${
                isMiddle ? 'scale-105 z-10 border-y-4 border-white' : 'opacity-60 scale-95'
              }`}
              style={{ backgroundColor }}
            >
              <span className="truncate max-w-full">{String(item)}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Shared spinner stage (Wheel + List modes, Spin button, and Winner overlay)
 * used by NamePicker, NumberSpinner, and CustomSpinner.
 */
export const SpinnerStage = <T extends string | number = string>({
  items,
  colors = WHEEL_PALETTE,
  mode,
  onModeChange,
  durationSec = 3.8,
  jitterScale = 1,
  maxLabelChars,
  computeTargetRotation,
  canSpin = true,
  celebrateWithConfetti = false,
  spinTrigger = 0,
  resetTrigger = 0,
  onSpinningChange,
  onSpinComplete,
  renderWinnerActions,
  emptyMessage,
  winnerLabel = 'Winner!',
  spinLabel,
  stageFooter,
  wrapperClassName = '',
  testIdPrefix,
}: SpinnerStageProps<T>) => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const {
    controls,
    isSpinning: isWheelSpinning,
    rotation,
    spin: spinWheel,
    resetRotation,
  } = useWheelSpin();

  const [isListSpinning, setIsListSpinning] = useState(false);
  const [winner, setWinner] = useState<T | null>(null);
  const [winningIndex, setWinningIndex] = useState<number>(-1);
  const [showWinner, setShowWinner] = useState(false);

  const isSpinning = isWheelSpinning || isListSpinning;
  const lastSpinTriggerRef = useRef(spinTrigger);
  const lastResetTriggerRef = useRef(resetTrigger);

  useEffect(() => {
    onSpinningChange?.(isSpinning);
  }, [isSpinning, onSpinningChange]);

  const dismissWinner = useCallback(() => {
    setShowWinner(false);
  }, []);

  const resetLocalState = useCallback(() => {
    setIsListSpinning(false);
    setWinner(null);
    setWinningIndex(-1);
    setShowWinner(false);
    resetRotation();
  }, [resetRotation]);

  const finishSpin = useCallback(
    (selectedItem: T, selectedIdx: number, playSuccessAudio: boolean) => {
      setWinner(selectedItem);
      setWinningIndex(selectedIdx);
      setShowWinner(true);

      if (playSuccessAudio) {
        audioEngine.playSuccess(settings.soundTheme);
      }

      if (celebrateWithConfetti) {
        try {
          confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
        } catch {
          // Ignore confetti errors in headless environments
        }
      }

      onSpinComplete?.(selectedItem, selectedIdx);
    },
    [celebrateWithConfetti, onSpinComplete, settings.soundTheme]
  );

  const handleListFinish = useCallback(
    (chosen: T, selectedIdx: number) => {
      setIsListSpinning(false);
      finishSpin(chosen, selectedIdx, true);
    },
    [finishSpin]
  );

  const spin = useCallback(() => {
    if (isSpinning || !canSpin || items.length === 0) return;
    setShowWinner(false);

    if (mode === 'list') {
      const idx = Math.floor(Math.random() * items.length);
      setWinner(items[idx]);
      setWinningIndex(idx);
      setIsListSpinning(true);
      return;
    }

    void spinWheel({
      itemCount: items.length,
      durationSec,
      soundTheme: settings.soundTheme,
      jitterScale,
      computeTargetRotation,
      onComplete: (idx) => {
        finishSpin(items[idx], idx, false);
      },
    });
  }, [
    isSpinning,
    canSpin,
    items,
    mode,
    spinWheel,
    durationSec,
    settings.soundTheme,
    jitterScale,
    computeTargetRotation,
    finishSpin,
  ]);

  useEffect(() => {
    if (resetTrigger !== lastResetTriggerRef.current) {
      lastResetTriggerRef.current = resetTrigger;
      resetLocalState();
    }
  }, [resetTrigger, resetLocalState]);

  useEffect(() => {
    if (spinTrigger !== lastSpinTriggerRef.current) {
      lastSpinTriggerRef.current = spinTrigger;
      spin();
    }
  }, [spinTrigger, spin]);

  const handleModeSwitch = (nextMode: SpinnerMode) => {
    if (nextMode === mode) return;
    onModeChange(nextMode);
    resetLocalState();
    audioEngine.playTick(settings.soundTheme);
  };

  const resolvedSpinLabel = spinLabel ?? (
    <FormattedMessage id="namepicker.spin" defaultMessage="Spin" />
  );

  return (
    <ToolPanel scalable={false} wrapperClassName={wrapperClassName}>
      <div
        data-testid={testIdPrefix ? `${testIdPrefix}-stage` : undefined}
        className="flex-1 flex flex-col h-full w-full min-h-0 relative items-center justify-between p-3 sm:p-4 lg:p-6"
      >
        {/* Mode Selector */}
        <div className="relative z-20 shrink-0">
          <div className="bg-surface/80 backdrop-blur-xl p-1.5 rounded-2xl flex items-center gap-1.5 border-2 border-white">
            <button
              type="button"
              onClick={() => handleModeSwitch('wheel')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all active:scale-95 touch-manipulation ${
                mode === 'wheel' ? 'bg-primary text-white' : 'text-neutral-400 hover:text-primary'
              }`}
            >
              <CircleDot size={18} />
              <span className="text-xs font-black uppercase tracking-widest">Wheel</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('list')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all active:scale-95 touch-manipulation ${
                mode === 'list' ? 'bg-primary text-white' : 'text-neutral-400 hover:text-primary'
              }`}
            >
              <List size={18} />
              <span className="text-xs font-black uppercase tracking-widest">List</span>
            </button>
          </div>
        </div>

        {/* Main Spinner Area */}
        <div className="flex-1 w-full min-h-0 relative flex items-center justify-center py-3 sm:py-4">
          {items.length === 0 ? (
            <div className="flex items-center justify-center h-full text-center px-4 text-slate-400 font-black uppercase tracking-widest">
              {emptyMessage ?? 'Add items to start'}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {mode === 'wheel' ? (
                <motion.div
                  key="wheel"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  className="w-full h-full flex items-center justify-center cursor-pointer"
                  onClick={spin}
                >
                  <SpinWheel
                    items={items}
                    colors={colors}
                    rotation={rotation}
                    animateControls={controls}
                    onClick={spin}
                    maxLabelChars={maxLabelChars}
                    sizeClassName={
                      isMobile
                        ? 'w-[min(280px,78vw)] aspect-square'
                        : 'w-[min(520px,100%)] max-h-full aspect-square'
                    }
                    pointerSize={isMobile ? 'sm' : 'md'}
                    centerHub={
                      <div className="w-10 h-10 sm:w-12 sm:h-12 bg-surface rounded-full border-4 border-border" />
                    }
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="list"
                  data-testid={testIdPrefix ? `${testIdPrefix}-list` : undefined}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  className="w-full h-full flex items-center justify-center cursor-pointer"
                  onClick={spin}
                >
                  <SpinnerListView
                    items={items}
                    colors={colors}
                    spinning={isListSpinning}
                    winner={winner}
                    winnerIndex={winningIndex}
                    onFinish={handleListFinish}
                    isMobile={isMobile}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          )}

          {/* Winner Overlay */}
          <AnimatePresence>
            {showWinner && winner !== null && (
              <motion.div
                data-testid={testIdPrefix ? `${testIdPrefix}-winner` : undefined}
                initial={{ opacity: 0, scale: 0.6, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.6, y: 16 }}
                className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none p-4"
              >
                <div className="bg-surface/95 backdrop-blur-xl px-6 py-6 sm:px-14 sm:py-10 rounded-card border-8 border-primary flex flex-col items-center gap-4 max-w-full">
                  <span className="text-primary font-black uppercase tracking-[0.3em] text-sm sm:text-lg">
                    {winnerLabel}
                  </span>
                  <span className="text-4xl sm:text-7xl font-black text-text tracking-tight text-center break-words max-w-full tabular-nums leading-none">
                    {String(winner)}
                  </span>
                  <div className="flex flex-wrap justify-center gap-3 mt-2 pointer-events-auto">
                    {renderWinnerActions ? (
                      renderWinnerActions({
                        winner,
                        winningIndex,
                        spinAgain: spin,
                        dismiss: dismissWinner,
                      })
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            spin();
                          }}
                          className="min-h-[44px] bg-primary text-white px-6 sm:px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-primary/90 transition-all active:scale-95 flex items-center gap-2 touch-manipulation"
                        >
                          <Play size={14} fill="currentColor" />
                          {resolvedSpinLabel}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dismissWinner();
                          }}
                          className="min-h-[44px] bg-dark-bg text-white px-6 sm:px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-800 transition-all active:scale-95 touch-manipulation"
                        >
                          <FormattedMessage id="namepicker.reset" defaultMessage="Try Again" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Controls */}
        <div className="shrink-0 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={spin}
            disabled={isSpinning || !canSpin || items.length === 0}
            className="min-h-[48px] px-10 py-3 bg-primary text-white rounded-2xl font-black text-sm uppercase tracking-widest flex items-center gap-2 hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-50 touch-manipulation"
          >
            <Play size={18} fill="currentColor" />
            {resolvedSpinLabel}
          </button>
          {stageFooter}
        </div>
      </div>
    </ToolPanel>
  );
};
