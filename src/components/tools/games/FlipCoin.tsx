import React, { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCw, History as HistoryIcon } from 'lucide-react';
import { useIntl, FormattedMessage } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, downloadCSV } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, HistoryPanel, HelpSteps } from '@shared';

export const FlipCoin = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [result, setResult] = useState<CoinSide>('heads');
  const [isFlipping, setIsFlipping] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [history, setHistory] = useLocalStorage<FlipHistoryEntry[]>('flip_coin_history', []);
  const timeoutsRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const reset = useCallback(() => {
    clearTimers();
    setIsFlipping(false);
    setRotation(0);
    setResult('heads');
    setHistory([]);
    audioEngine.playTick(settings.soundTheme);
  }, [clearTimers, settings.soundTheme, setHistory]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: reset,
  });

  const flip = useCallback(() => {
    if (isFlipping) return;
    clearTimers();
    setIsFlipping(true);

    if (settings.soundTheme !== 'none') {
      audioEngine.playTick(settings.soundTheme);
      [180, 360, 560, 780].forEach((delay) => {
        const id = window.setTimeout(() => audioEngine.playTick(settings.soundTheme), delay);
        timeoutsRef.current.push(id);
      });
    }

    const newResult: CoinSide = Math.random() > 0.5 ? 'heads' : 'tails';
    const currentBase = Math.ceil(rotation / 360) * 360;
    const nextRotation = currentBase + 2160 + (newResult === 'tails' ? 180 : 0);

    setRotation(nextRotation);

    const finishId = window.setTimeout(() => {
      setResult(newResult);
      setHistory((prev) => [{ result: newResult, time: new Date().toISOString() }, ...prev]);
      setIsFlipping(false);
      if (settings.soundTheme !== 'none') {
        audioEngine.playSuccess(settings.soundTheme);
      }
    }, 1450);
    timeoutsRef.current.push(finishId);
  }, [clearTimers, isFlipping, rotation, settings.soundTheme, setHistory]);

  const handleDownload = useCallback(() => {
    downloadCSV(history, 'coin_flips.csv');
    audioEngine.playTick(settings.soundTheme);
  }, [history, settings.soundTheme]);

  const headsCount = history.filter((h) => h.result === 'heads').length;
  const tailsCount = history.length - headsCount;
  const headsPct = history.length > 0 ? Math.round((headsCount / history.length) * 100) : 0;
  const tailsPct = history.length > 0 ? 100 - headsPct : 0;

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full italic overflow-y-auto lg:overflow-hidden py-2 lg:py-0 custom-scrollbar">
      <ToolPanel scalable={false} wrapperClassName="min-h-[440px] lg:min-h-0">
        <div
          data-testid="flipcoin-stage"
          className="w-full h-full flex-1 min-h-0 flex flex-col items-center justify-between gap-3 sm:gap-5 p-4 sm:p-6 lg:p-8 relative overflow-hidden cursor-pointer group"
          onClick={flip}
        >
          {/* Ambient color halo shifting between Gold (Heads) and Silver-Indigo (Tails) */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none transition-opacity duration-500"
            style={{
              background:
                result === 'heads'
                  ? 'radial-gradient(circle at 50% 42%, rgba(245, 158, 11, 0.16), transparent 60%)'
                  : 'radial-gradient(circle at 50% 42%, rgba(99, 102, 241, 0.15), transparent 60%)',
            }}
          />

          {/* 3D Perspective Coin Stage */}
          <div
            className="relative flex-1 w-full min-h-[210px] sm:min-h-[260px] flex flex-col items-center justify-center z-10"
            style={{ perspective: '1100px' }}
          >
            {/* Landing ripple ring */}
            {history.length > 0 && !isFlipping && (
              <motion.div
                key={`ripple-${history.length}`}
                initial={{ scale: 0.72, opacity: 0.55 }}
                animate={{ scale: 1.38, opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                aria-hidden="true"
                className={`absolute w-48 h-48 sm:w-60 sm:h-60 lg:w-72 lg:h-72 rounded-full border-4 pointer-events-none ${
                  result === 'heads' ? 'border-amber-400' : 'border-indigo-400'
                }`}
              />
            )}

            <motion.div
              animate={{
                rotateX: rotation,
                y: isFlipping ? [0, -105, 0] : 0,
                scale: isFlipping ? [1, 1.14, 1] : 1,
              }}
              transition={{
                rotateX: { duration: 1.45, ease: [0.22, 1, 0.36, 1] },
                y: { duration: 1.45, ease: 'easeInOut' },
                scale: { duration: 1.45, ease: 'easeInOut' },
              }}
              className="w-48 h-48 sm:w-60 sm:h-60 lg:w-72 lg:h-72 relative"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Metallic Coin Edge Thickness */}
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full ${
                    i % 2 === 0 ? 'bg-amber-700' : 'bg-amber-500'
                  }`}
                  style={{ transform: `translateZ(${-5.25 + i * 1.5}px)` }}
                />
              ))}

              <CoinFace side="heads" />
              <CoinFace side="tails" isBack />
            </motion.div>

            {/* Ground Contact Ellipse (pure opacity + scale, no shadow utility) */}
            <motion.div
              aria-hidden="true"
              animate={{
                scale: isFlipping ? [1, 0.45, 1] : 1,
                opacity: isFlipping ? [0.6, 0.15, 0.6] : 0.6,
              }}
              transition={{ duration: 1.45, ease: 'easeInOut' }}
              className="mt-5 w-36 sm:w-44 lg:w-52 h-3.5 sm:h-4 rounded-full bg-text/15 pointer-events-none"
            />
          </div>

          {/* Result, Flip CTA & Live Stats */}
          <div className="w-full flex flex-col items-center gap-3 sm:gap-4 z-10 shrink-0">
            {/* Fixed-height result slot */}
            <div className="min-h-[54px] sm:min-h-[68px] flex items-center justify-center">
              <AnimatePresence mode="wait">
                {!isFlipping ? (
                  <motion.div
                    key={result}
                    initial={{ opacity: 0, scale: 0.9, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: -8 }}
                    transition={{ duration: 0.22 }}
                    className="flex flex-col items-center"
                  >
                    <span
                      className={`text-4xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight leading-none ${
                        result === 'heads' ? 'text-amber-500' : 'text-indigo-500'
                      }`}
                    >
                      <FormattedMessage
                        id={result === 'heads' ? 'flipcoin.result.heads' : 'flipcoin.result.tails'}
                      />
                    </span>
                  </motion.div>
                ) : (
                  <motion.div
                    key="flipping"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex items-center gap-2.5"
                  >
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 0.5, repeat: Infinity, delay: dot * 0.12 }}
                        className="w-2.5 h-2.5 rounded-full bg-amber-500"
                      />
                    ))}
                    <span className="text-xs sm:text-sm font-black text-text/60 uppercase tracking-[0.25em] ml-1">
                      <FormattedMessage id="flipcoin.status.flipping" />
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Flip Coin CTA */}
            <button
              type="button"
              disabled={isFlipping}
              onClick={(e) => {
                e.stopPropagation();
                flip();
              }}
              className="min-h-[48px] px-8 sm:px-10 py-3 rounded-2xl bg-primary text-white font-black text-sm sm:text-base uppercase tracking-widest flex items-center gap-2.5 active:scale-95 disabled:opacity-50 transition-all touch-manipulation"
            >
              <RotateCw size={18} className={isFlipping ? 'animate-spin' : ''} aria-hidden="true" />
              <span>{isFlipping ? 'Flipping...' : 'Flip Coin'}</span>
            </button>

            {/* Stats Summary Card with Live 50/50 Probability Bar */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-surface/85 backdrop-blur-md px-4 sm:px-6 py-3 sm:py-4 rounded-2xl sm:rounded-3xl border-2 border-border flex flex-col gap-2.5 cursor-default"
            >
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">
                    <FormattedMessage id="flipcoin.stats.total" />
                  </span>
                  <span
                    data-testid="flipcoin-total"
                    className="text-2xl sm:text-3xl font-black text-text tabular-nums leading-tight"
                  >
                    {history.length}
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">
                    <FormattedMessage id="flipcoin.stats.heads" />
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-amber-500 tabular-nums leading-tight">
                    {headsCount}
                    <span className="text-xs sm:text-sm opacity-70 ml-1">{headsPct}%</span>
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest">
                    <FormattedMessage id="flipcoin.stats.tails" defaultMessage="Tails" />
                  </span>
                  <span className="text-2xl sm:text-3xl font-black text-indigo-500 tabular-nums leading-tight">
                    {tailsCount}
                    <span className="text-xs sm:text-sm opacity-70 ml-1">{tailsPct}%</span>
                  </span>
                </div>
              </div>

              {/* 50/50 Probability Balance Bar */}
              <div
                data-testid="flipcoin-balance-bar"
                className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden relative flex"
                aria-label="Heads vs Tails balance"
              >
                <motion.div
                  animate={{ width: `${headsPct}%` }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                  className="h-full bg-amber-400"
                />
                <motion.div
                  animate={{ width: `${tailsPct}%` }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                  className="h-full bg-indigo-500"
                />
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-surface"
                />
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      <div className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4 pb-6 lg:pb-0">
        <HistoryPanel
          title={intl.formatMessage({ id: 'flipcoin.history.title' })}
          className="min-h-[220px] lg:min-h-0"
          items={history}
          onClear={reset}
          onDownload={handleDownload}
          emptyMessage={intl.formatMessage({ id: 'flipcoin.history.empty' })}
          icon={HistoryIcon}
          itemsPerPage={isMobile ? 4 : 12}
          listClassName="grid grid-cols-4 gap-3"
          renderItem={(h, i) => (
            <motion.div
              key={`${history.length - i}-${h.time}`}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`aspect-square max-h-[64px] mx-auto w-full flex items-center justify-center rounded-full border-4 transition-transform hover:scale-105 ${
                h.result === 'heads'
                  ? 'bg-amber-400 border-amber-200 text-amber-950'
                  : 'bg-slate-700 border-slate-400 text-slate-100'
              }`}
            >
              <span className="text-xl font-black leading-none">
                {h.result === 'heads' ? 'H' : 'T'}
              </span>
            </motion.div>
          )}
        />
      </div>
    </div>
  );
};

// Subcomponents
const CoinFace: React.FC<CoinFaceProps> = ({ side, isBack = false }) => {
  const isHeads = side === 'heads';
  const gradId = isHeads ? 'coin-gold-face' : 'coin-silver-face';
  const rimId = isHeads ? 'coin-gold-rim' : 'coin-silver-rim';

  return (
    <div
      data-coin-face={side}
      className="absolute inset-0 rounded-full overflow-hidden"
      style={{
        backfaceVisibility: 'hidden',
        transform: isBack ? 'rotateX(180deg) translateZ(7px)' : 'translateZ(7px)',
      }}
    >
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id={gradId} cx="35%" cy="30%" r="72%">
            {isHeads ? (
              <>
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="48%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="52%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#64748b" />
              </>
            )}
          </radialGradient>
          <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
            {isHeads ? (
              <>
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#92400e" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="50%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#334155" />
              </>
            )}
          </linearGradient>
        </defs>

        {/* Outer metallic rim */}
        <circle cx="100" cy="100" r="98" fill={`url(#${rimId})`} />

        {/* Milled reeded edge ticks */}
        {REED_ANGLES.map((deg) => (
          <line
            key={deg}
            x1="100"
            y1="4"
            x2="100"
            y2="11"
            stroke={isHeads ? '#78350f' : '#1e293b'}
            strokeWidth="2"
            strokeOpacity="0.45"
            transform={`rotate(${deg} 100 100)`}
          />
        ))}

        {/* Inner recessed face */}
        <circle cx="100" cy="100" r="85" fill={`url(#${gradId})`} />
        <circle
          cx="100"
          cy="100"
          r="76"
          fill="none"
          stroke={isHeads ? '#fef3c7' : '#ffffff'}
          strokeWidth="2"
          strokeOpacity="0.55"
          strokeDasharray="4 4"
        />

        {/* Top & bottom embossed labels */}
        <text
          x="100"
          y="44"
          textAnchor="middle"
          fontSize="14"
          fontWeight="900"
          letterSpacing="4"
          fill={isHeads ? '#78350f' : '#334155'}
          fillOpacity="0.82"
        >
          {isHeads ? 'HEADS' : 'TAILS'}
        </text>
        <text
          x="100"
          y="167"
          textAnchor="middle"
          fontSize="11"
          fontWeight="900"
          letterSpacing="3"
          fill={isHeads ? '#78350f' : '#334155'}
          fillOpacity="0.65"
        >
          ★ 50 / 50 ★
        </text>

        {/* Center Emblem */}
        {isHeads ? (
          <g transform="translate(100 94)">
            {/* Crown emblem */}
            <path
              d="M -30 -10 L -22 -30 L -8 -16 L 0 -36 L 8 -16 L 22 -30 L 30 -10 Z"
              fill="#78350f"
              fillOpacity="0.22"
              stroke="#78350f"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <rect
              x="-30"
              y="-6"
              width="60"
              height="9"
              rx="3"
              fill="#78350f"
              fillOpacity="0.3"
            />
            <text
              x="0"
              y="40"
              textAnchor="middle"
              fontSize="44"
              fontWeight="900"
              fill="#78350f"
            >
              H
            </text>
          </g>
        ) : (
          <g transform="translate(100 94)">
            {/* Star crest emblem */}
            <polygon
              points="0,-38 9,-16 32,-16 14,-2 20,20 0,7 -20,20 -14,-2 -32,-16 -9,-16"
              fill="#1e293b"
              fillOpacity="0.16"
              stroke="#334155"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <text
              x="0"
              y="45"
              textAnchor="middle"
              fontSize="44"
              fontWeight="900"
              fill="#1e293b"
            >
              T
            </text>
          </g>
        )}
      </svg>

      {/* Diagonal glossy sheen sweep */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/35 to-white/0 -translate-y-full group-hover:translate-y-full transition-transform duration-1000 pointer-events-none"
      />
    </div>
  );
};

// Static content
const REED_ANGLES = Array.from({ length: 36 }, (_, i) => i * 10);

const HELP_CONTENT = (
  <HelpSteps prefix="flipcoin" stepCount={4} />
);

// Types
type CoinSide = 'heads' | 'tails';

interface FlipHistoryEntry {
  result: CoinSide;
  time: string;
}

interface CoinFaceProps {
  side: CoinSide;
  isBack?: boolean;
}
