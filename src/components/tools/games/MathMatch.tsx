import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, Check, Star, Timer, Trophy, Zap } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, MissingOperationType } from '@utils';
import {
  buildMathMatchDeck,
  MathMatchCard,
  MathMatchLevel,
  sanitizeMathMatchOperations,
} from './MathMatch/deck';

export const MathMatch: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [enabledOperations, setEnabledOperations] = useLocalStorage<MissingOperationType[]>(
    'mathmatch_operations',
    ['addition', 'subtraction']
  );

  const safeOperations = useMemo(
    () => sanitizeMathMatchOperations(enabledOperations),
    [enabledOperations]
  );

  const [status, setStatus] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [level, setLevel] = useState<MathMatchLevel>('easy');
  const [cards, setCards] = useState<MathMatchCard[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const timersRef = useRef<number[]>([]);

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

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

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetGame,
    hasConfig: true,
    actions: null,
  });

  const initGame = useCallback(
    (lvlKey: MathMatchLevel, opsOverride?: readonly MissingOperationType[]) => {
      clearPendingTimers();
      const deck = buildMathMatchDeck(lvlKey, opsOverride ?? safeOperations);
      setCards(deck);
      setFlipped([]);
      setMatched([]);
      setMoves(0);
      setElapsed(0);
      setStartTime(Date.now());
      setStatus('playing');
      setIsProcessing(false);
      setLevel(lvlKey);
    },
    [clearPendingTimers, safeOperations]
  );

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
    audioEngine.playTick(settings.soundTheme);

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
          audioEngine.playSuccess(settings.soundTheme);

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

  const handleToggleOperation = (op: MissingOperationType) => {
    const isEnabled = safeOperations.includes(op);
    if (isEnabled && safeOperations.length <= 1) return;

    const nextOps = isEnabled
      ? safeOperations.filter((item) => item !== op)
      : [...safeOperations, op];

    setEnabledOperations(nextOps);
    audioEngine.playTick(settings.soundTheme);

    if (status === 'playing') {
      initGame(level, nextOps);
    }
  };

  const gridColsClass =
    level === 'easy'
      ? 'grid-cols-2 sm:grid-cols-4'
      : level === 'medium'
      ? 'grid-cols-4'
      : 'grid-cols-6';

  const cardTextClass =
    level === 'hard'
      ? 'text-sm sm:text-base md:text-xl'
      : level === 'medium'
      ? 'text-lg sm:text-xl md:text-2xl'
      : 'text-xl sm:text-2xl md:text-3xl';

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-3">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage
              id="mathmatch.settings.operations"
              defaultMessage="Question Types"
            />
          </label>
          <div className="grid grid-cols-1 gap-2">
            {OPERATION_OPTIONS.map((opt) => {
              const isActive = safeOperations.includes(opt.id);
              const isLastActive = isActive && safeOperations.length <= 1;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleToggleOperation(opt.id)}
                  aria-pressed={isActive}
                  disabled={isLastActive}
                  className={`p-3 rounded-2xl border-2 flex items-center justify-between transition-all active:scale-95 disabled:cursor-not-allowed ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text border-border hover:border-primary/30'
                  }`}
                >
                  <span className="flex items-center gap-3 font-black text-xs uppercase tracking-wider">
                    <span
                      className={`w-7 h-7 rounded-xl flex items-center justify-center text-base font-black ${
                        isActive ? 'bg-white/20 text-white' : 'bg-surface-muted text-primary'
                      }`}
                    >
                      {opt.symbol}
                    </span>
                    <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
                  </span>
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                      isActive ? 'bg-white/20 text-white' : 'bg-surface-muted text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    <Check size={14} strokeWidth={3} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        baseWidth={isMobile ? 640 : 1000}
        baseHeight={isMobile ? 1000 : 800}
        fluid={true}
      >
        {status === 'setup' ? (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-4xl flex flex-col items-center justify-center gap-8 md:gap-12 p-4 md:p-8"
          >
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-text tracking-tight uppercase text-center leading-none">
              <FormattedMessage id="mathmatch.title" defaultMessage="Math Match" />
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 w-full">
              {LEVEL_OPTIONS.map((lvl) => {
                const Icon = lvl.icon;
                return (
                  <button
                    key={lvl.key}
                    type="button"
                    onClick={() => {
                      initGame(lvl.key);
                      audioEngine.playTick(settings.soundTheme);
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
                        <FormattedMessage id={lvl.labelId} defaultMessage={lvl.defaultLabel} />
                      </span>
                      <span className="text-xs font-black text-text/50 uppercase tracking-widest">
                        <FormattedMessage
                          id="mathmatch.cards_count"
                          defaultMessage="{count} Cards"
                          values={{ count: lvl.cardsCount }}
                        />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : status === 'finished' ? (
          <motion.div
            key="finished"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl flex flex-col items-center justify-center gap-8 text-center p-6"
          >
            <div className="w-28 h-28 md:w-36 md:h-36 bg-amber-400 rounded-[2.5rem] flex items-center justify-center text-white relative border-4 border-surface rotate-6">
              <Trophy size={isMobile ? 52 : 70} aria-hidden="true" />
            </div>

            <h2 className="text-5xl md:text-6xl font-black text-text uppercase tracking-tight leading-none">
              <FormattedMessage id="mathmatch.winner" defaultMessage="Winner!" />
            </h2>

            <div className="flex items-center justify-center gap-8 md:gap-12">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                  <FormattedMessage id="mathmatch.time" defaultMessage="Time" />
                </span>
                <span className="text-4xl font-black text-text tabular-nums">{elapsed}s</span>
              </div>
              <div className="w-px h-10 bg-border" />
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                  <FormattedMessage id="mathmatch.moves" defaultMessage="Moves" />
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
                <FormattedMessage id="mathmatch.levels" defaultMessage="Levels" />
              </button>
              <button
                type="button"
                onClick={() => initGame(level)}
                className="flex-1 py-4 bg-primary text-white font-black text-base rounded-2xl hover:opacity-90 transition-all active:scale-95 uppercase tracking-wider"
              >
                <FormattedMessage id="mathmatch.play_again" defaultMessage="Play Again" />
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-between p-3 sm:p-5 md:p-6 gap-3 md:gap-5 overflow-y-auto custom-scrollbar">
            {/* HUD */}
            <div className="w-full max-w-4xl flex items-center justify-between px-5 md:px-8 py-3 md:py-4 bg-surface rounded-[2rem] border-4 border-border shrink-0">
              <div className="flex items-center gap-6 md:gap-10">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                    <FormattedMessage id="mathmatch.moves" defaultMessage="Moves" />
                  </span>
                  <span className="text-xl md:text-3xl font-black text-text tabular-nums leading-none mt-1">
                    {moves}
                  </span>
                </div>
                <div className="w-px h-8 bg-border" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                    <FormattedMessage id="mathmatch.found" defaultMessage="Found" />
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
            <div className="flex-1 w-full max-w-4xl flex items-center justify-center min-h-0">
              <div className={`w-full grid ${gridColsClass} gap-2 sm:gap-3`}>
                {cards.map((card, idx) => {
                  const isMatched = matched.includes(idx);
                  const isFlipped = flipped.includes(idx) || isMatched;
                  const cardLabel = isFlipped
                    ? card.text
                    : intl.formatMessage(
                        { id: 'mathmatch.card_hidden', defaultMessage: 'Card {number}' },
                        { number: idx + 1 }
                      );

                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleCardClick(idx)}
                      disabled={isFlipped || isProcessing}
                      aria-label={cardLabel}
                      data-pair-id={card.pairId}
                      data-card-kind={card.kind}
                      className="aspect-square w-full cursor-pointer disabled:cursor-default focus:outline-none"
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
                          className={`absolute inset-0 rounded-2xl md:rounded-3xl border-4 flex items-center justify-center px-1 text-center font-black tabular-nums select-none ${cardTextClass} ${
                            isMatched
                              ? 'bg-success-bg border-success-border text-success'
                              : card.kind === 'answer'
                              ? 'bg-primary/10 border-primary text-primary'
                              : 'bg-surface border-border text-text'
                          }`}
                          style={{
                            backfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                          }}
                        >
                          {card.text}
                        </div>
                      </motion.div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </ToolPanel>
    </div>
  );
};

// Static content
const LEVEL_OPTIONS: ReadonlyArray<{
  key: MathMatchLevel;
  labelId: string;
  defaultLabel: string;
  cardsCount: number;
  color: string;
  icon: typeof Star;
}> = [
  {
    key: 'easy',
    labelId: 'mathmatch.level.easy',
    defaultLabel: 'Easy',
    cardsCount: 8,
    color: '#10b981',
    icon: Star,
  },
  {
    key: 'medium',
    labelId: 'mathmatch.level.medium',
    defaultLabel: 'Medium',
    cardsCount: 16,
    color: '#6366f1',
    icon: Zap,
  },
  {
    key: 'hard',
    labelId: 'mathmatch.level.hard',
    defaultLabel: 'Hard',
    cardsCount: 36,
    color: '#f43f5e',
    icon: Brain,
  },
];

const OPERATION_OPTIONS: ReadonlyArray<{
  id: MissingOperationType;
  symbol: string;
  labelId: string;
  defaultLabel: string;
}> = [
  {
    id: 'addition',
    symbol: '+',
    labelId: 'mathtugofwar.op.addition',
    defaultLabel: 'Addition',
  },
  {
    id: 'subtraction',
    symbol: '-',
    labelId: 'mathtugofwar.op.subtraction',
    defaultLabel: 'Subtraction',
  },
  {
    id: 'multiplication',
    symbol: '×',
    labelId: 'mathtugofwar.op.multiplication',
    defaultLabel: 'Multiplication',
  },
  {
    id: 'division',
    symbol: '÷',
    labelId: 'mathtugofwar.op.division',
    defaultLabel: 'Division',
  },
];

const HELP_CONTENT = (
  <HelpSteps
    titleId="mathmatch.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'mathmatch.help.step1',
        defaultMessage: 'Pick a <b>Level</b> (Easy, Medium, or Hard) to start.',
      },
      {
        id: 'mathmatch.help.step2',
        defaultMessage: 'Flip two cards to match a <b>sum</b> with its <b>answer</b>.',
      },
      {
        id: 'mathmatch.help.step3',
        defaultMessage: 'Matching pairs stay face up. Non-matching cards flip back.',
      },
      {
        id: 'mathmatch.help.step4',
        defaultMessage: 'Open <b>Settings</b> to choose which math types appear.',
      },
    ]}
  />
);
