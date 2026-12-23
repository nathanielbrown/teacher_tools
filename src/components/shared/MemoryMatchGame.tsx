import React, { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Timer, Trophy, type LucideIcon } from 'lucide-react';
import confetti from 'canvas-confetti';
import { audioEngine } from '@utils';
import { useElementSize, useIsMobile } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { ToolShell } from './ToolShell';

export interface MemoryMatchCardBase {
  id: string | number;
  pairId: string | number;
  kind?: string;
}

export interface MemoryMatchLevelOption<TLevel extends string> {
  key: TLevel;
  label: ReactNode;
  cardsCountLabel: ReactNode;
  color: string;
  icon: LucideIcon;
  gridColsClass?: string;
  getGridCols?: (isMobile: boolean) => number;
  cardTextClass?: string;
}

export interface MemoryMatchLabels {
  moves?: ReactNode;
  found?: ReactNode;
  time?: ReactNode;
  winner?: ReactNode;
  levels?: ReactNode;
  playAgain?: ReactNode;
}

export interface MemoryMatchGameProps<TLevel extends string, TCard extends MemoryMatchCardBase> {
  title: ReactNode;
  help: ReactNode;
  levels: readonly MemoryMatchLevelOption<TLevel>[];
  defaultLevel: TLevel;
  buildDeck: (level: TLevel) => TCard[];
  renderCardFront: (card: TCard, state: { isMatched: boolean }) => ReactNode;
  getCardFrontClassName?: (card: TCard, state: { isMatched: boolean }) => string;
  getHiddenCardLabel: (index: number) => string;
  getRevealedCardLabel: (card: TCard, index: number) => string;
  labels?: MemoryMatchLabels;
  settings?: ReactNode;
  deckVersion?: string | number;
  mobileBaseWidth?: number;
  desktopBaseWidth?: number;
  mobileBaseHeight?: number;
  desktopBaseHeight?: number;
  contentClassName?: string;
}

/**
 * Shared memory card-matching game template powering EmojiMatch and MathMatch.
 */
export function MemoryMatchGame<TLevel extends string, TCard extends MemoryMatchCardBase>({
  title,
  help,
  levels,
  defaultLevel,
  buildDeck,
  renderCardFront,
  getCardFrontClassName,
  getHiddenCardLabel,
  getRevealedCardLabel,
  labels,
  settings,
  deckVersion,
  mobileBaseWidth = 440,
  desktopBaseWidth = 1000,
  mobileBaseHeight = 900,
  desktopBaseHeight = 800,
  contentClassName = '',
}: MemoryMatchGameProps<TLevel, TCard>) {
  const { settings: appSettings } = useSettings();
  const isMobile = useIsMobile();

  const [status, setStatus] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [level, setLevel] = useState<TLevel>(defaultLevel);
  const [cards, setCards] = useState<TCard[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const timersRef = useRef<number[]>([]);
  const prevDeckVersionRef = useRef(deckVersion);
  const gridStageRef = useRef<HTMLDivElement>(null);
  const gridStageSize = useElementSize(gridStageRef, { width: 0, height: 0 }, [status, level]);

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearPendingTimers(), [clearPendingTimers]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const resetGame = useCallback(() => {
    clearPendingTimers();
    setStatus('setup');
    setFlipped([]);
    setMatched([]);
    setIsProcessing(false);
  }, [clearPendingTimers]);

  const initGame = useCallback(
    (lvlKey: TLevel) => {
      clearPendingTimers();
      setCards(buildDeck(lvlKey));
      setFlipped([]);
      setMatched([]);
      setMoves(0);
      setElapsed(0);
      setStartTime(Date.now());
      setStatus('playing');
      setIsProcessing(false);
      setLevel(lvlKey);
    },
    [buildDeck, clearPendingTimers]
  );

  useEffect(() => {
    if (prevDeckVersionRef.current !== deckVersion) {
      prevDeckVersionRef.current = deckVersion;
      if (status === 'playing') {
        initGame(level);
      }
    }
  }, [deckVersion, initGame, level, status]);

  useEffect(() => {
    if (status !== 'playing' || !startTime) return;
    const interval = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status, startTime]);

  const handleCardClick = (idx: number) => {
    if (isProcessing || flipped.includes(idx) || matched.includes(idx)) return;

    const newFlipped = [...flipped, idx];
    setFlipped(newFlipped);
    audioEngine.playTick(appSettings.soundTheme);

    if (newFlipped.length === 2) {
      setMoves((m) => m + 1);
      setIsProcessing(true);

      const [firstIdx, secondIdx] = newFlipped;
      const isPair = cards[firstIdx].pairId === cards[secondIdx].pairId;

      if (isPair) {
        scheduleTimeout(() => {
          const newMatched = [...matched, firstIdx, secondIdx];
          setMatched(newMatched);
          setFlipped([]);
          setIsProcessing(false);
          audioEngine.playSuccess(appSettings.soundTheme);

          if (newMatched.length === cards.length) {
            confetti({
              particleCount: 140,
              spread: 95,
              origin: { y: 0.6 },
            });
            scheduleTimeout(() => setStatus('finished'), 900);
          }
        }, 550);
      } else {
        scheduleTimeout(() => {
          setFlipped([]);
          setIsProcessing(false);
        }, 800);
      }
    }
  };

  const activeLevel = levels.find((l) => l.key === level) ?? levels[0];
  const dynamicCols = activeLevel?.getGridCols?.(isMobile);
  const rows = dynamicCols && cards.length > 0 ? Math.ceil(cards.length / dynamicCols) : null;
  const gapPx = isMobile ? 8 : 12;
  const fittedGridWidth =
    dynamicCols && rows && gridStageSize.width > 0 && gridStageSize.height > 0
      ? Math.max(
          120,
          Math.floor(
            Math.min(
              gridStageSize.width,
              ((gridStageSize.height - (rows - 1) * gapPx) / rows) * dynamicCols +
                (dynamicCols - 1) * gapPx
            )
          )
        )
      : null;

  return (
    <ToolShell
      help={help}
      onReset={resetGame}
      settings={settings}
      mobileBaseWidth={mobileBaseWidth}
      desktopBaseWidth={desktopBaseWidth}
      mobileBaseHeight={mobileBaseHeight}
      desktopBaseHeight={desktopBaseHeight}
      scalable={false}
      contentClassName={contentClassName}
    >
      {status === 'setup' ? (
        <div className="w-full h-full flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col items-center justify-center">
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-4xl flex flex-col items-center justify-center gap-8 md:gap-12 p-4 md:p-8 mx-auto my-auto"
          >
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-text tracking-tight uppercase text-center leading-none">
              {title}
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 w-full">
              {levels.map((lvl) => {
                const Icon = lvl.icon;
                return (
                  <button
                    key={lvl.key}
                    type="button"
                    onClick={() => {
                      initGame(lvl.key);
                      audioEngine.playTick(appSettings.soundTheme);
                    }}
                    className="group p-6 md:p-8 bg-surface border-4 border-border rounded-[2rem] hover:border-primary/40 transition-all flex flex-col items-center gap-4 active:scale-95"
                  >
                    <div
                      className="w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-surface-muted flex items-center justify-center group-hover:scale-110 transition-transform"
                      style={{ color: lvl.color }}
                    >
                      <Icon size={isMobile ? 28 : 32} aria-hidden="true" />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-2xl md:text-3xl font-black text-text uppercase tracking-tight">
                        {lvl.label}
                      </span>
                      <span className="text-xs font-black text-text/50 uppercase tracking-widest">
                        {lvl.cardsCountLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>
      ) : status === 'finished' ? (
        <div className="w-full h-full flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col items-center justify-center">
          <motion.div
            key="finished"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl flex flex-col items-center justify-center gap-8 text-center p-6 mx-auto my-auto"
          >
            <div className="w-28 h-28 md:w-36 md:h-36 bg-amber-400 rounded-card flex items-center justify-center text-white relative border-card border-surface rotate-6">
              <Trophy size={isMobile ? 52 : 70} aria-hidden="true" />
            </div>

            <h2 className="text-5xl md:text-6xl font-black text-text uppercase tracking-tight leading-none">
              {labels?.winner ?? 'Winner!'}
            </h2>

            <div className="flex items-center justify-center gap-8 md:gap-12">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                  {labels?.time ?? 'Time'}
                </span>
                <span className="text-4xl font-black text-text tabular-nums">{elapsed}s</span>
              </div>
              <div className="w-px h-10 bg-border" />
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                  {labels?.moves ?? 'Moves'}
                </span>
                <span className="text-4xl font-black text-text tabular-nums">{moves}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
              <button
                type="button"
                onClick={resetGame}
                className="flex-1 py-4 bg-surface-muted border-2 border-border text-text/80 font-black text-base rounded-2xl hover:border-primary/30 transition-all active:scale-95 uppercase tracking-wider"
              >
                {labels?.levels ?? 'Levels'}
              </button>
              <button
                type="button"
                onClick={() => initGame(level)}
                className="flex-1 py-4 bg-primary text-white font-black text-base rounded-2xl hover:opacity-90 transition-all active:scale-95 uppercase tracking-wider"
              >
                {labels?.playAgain ?? 'Play Again'}
              </button>
            </div>
          </motion.div>
        </div>
      ) : (
        <div
          data-testid="memory-match-stage"
          className={`w-full h-full flex-1 min-h-0 flex flex-col items-center justify-between p-2.5 sm:p-5 md:p-6 gap-2 sm:gap-4 md:gap-5 ${
            dynamicCols ? 'overflow-hidden' : 'overflow-y-auto custom-scrollbar'
          }`}
        >
          {/* HUD */}
          <div className="w-full max-w-4xl flex items-center justify-between px-4 py-2 sm:px-6 sm:py-3 md:px-8 md:py-4 bg-surface rounded-2xl md:rounded-[2rem] border-2 md:border-4 border-border shrink-0">
            <div className="flex items-center gap-6 md:gap-10">
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                  {labels?.moves ?? 'Moves'}
                </span>
                <span className="text-xl md:text-3xl font-black text-text tabular-nums leading-none mt-1">
                  {moves}
                </span>
              </div>
              <div className="w-px h-8 bg-border" />
              <div className="flex flex-col">
                <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                  {labels?.found ?? 'Found'}
                </span>
                <span className="text-xl md:text-3xl font-black text-primary tabular-nums leading-none mt-1">
                  {matched.length / 2} / {cards.length / 2}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-surface-muted border-2 border-border px-4 md:px-6 py-2 rounded-2xl">
              <Timer size={18} className="text-primary" aria-hidden="true" />
              <span className="text-lg md:text-2xl tabular-nums font-black text-text">
                {elapsed}s
              </span>
            </div>
          </div>

          {/* Card Grid */}
          <div
            ref={gridStageRef}
            data-testid="memory-match-grid-stage"
            className="flex-1 w-full max-w-4xl flex items-center justify-center min-h-0"
          >
            <div
              data-testid="memory-match-grid"
              className={`grid ${activeLevel?.gridColsClass ?? ''} ${
                dynamicCols && rows ? '' : 'w-full gap-2 sm:gap-3'
              }`}
              style={
                dynamicCols && rows
                  ? {
                      gap: `${gapPx}px`,
                      gridTemplateColumns: `repeat(${dynamicCols}, minmax(0, 1fr))`,
                      width: fittedGridWidth ? `${fittedGridWidth}px` : '100%',
                    }
                  : undefined
              }
            >
              {cards.map((card, idx) => {
                const isMatched = matched.includes(idx);
                const isFlipped = flipped.includes(idx) || isMatched;
                const frontClass =
                  getCardFrontClassName?.(card, { isMatched }) ??
                  (isMatched
                    ? 'bg-success-bg border-success-border text-success'
                    : 'bg-surface border-border text-text');

                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleCardClick(idx)}
                    disabled={isFlipped || isProcessing}
                    aria-label={
                      isFlipped ? getRevealedCardLabel(card, idx) : getHiddenCardLabel(idx)
                    }
                    data-pair-id={card.pairId}
                    data-card-kind={card.kind}
                    className="aspect-square w-full cursor-pointer disabled:cursor-default focus:outline-none touch-manipulation"
                    style={{ perspective: '1000px' }}
                  >
                    <motion.div
                      animate={{
                        rotateY: isFlipped ? 180 : 0,
                        scale: isMatched ? [1, 1.06, 1] : 1,
                      }}
                      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                      className="relative w-full h-full"
                      style={{ transformStyle: 'preserve-3d' }}
                    >
                      {/* Back */}
                      <div
                        className="absolute inset-0 rounded-2xl md:rounded-3xl border-4 border-border bg-surface hover:border-primary/40 flex items-center justify-center transition-colors"
                        style={{ backfaceVisibility: 'hidden' }}
                      >
                        <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-surface-muted border-2 border-border" />
                      </div>

                      {/* Front */}
                      <div
                        className={`absolute inset-0 rounded-2xl md:rounded-3xl border-4 flex items-center justify-center px-1 text-center font-black tabular-nums select-none ${activeLevel?.cardTextClass ?? ''} ${frontClass}`}
                        style={{
                          backfaceVisibility: 'hidden',
                          transform: 'rotateY(180deg)',
                        }}
                      >
                        {renderCardFront(card, { isMatched })}
                      </div>
                    </motion.div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
