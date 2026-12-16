import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Eye,
  EyeOff,
  Sparkles,
  RotateCcw,
  Shuffle,
  Clock,
  HelpCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage } from 'react-intl';
import {
  ToolPanel,
  SettingsPanel,
  HelpSteps,
  RangeSlider,
  SettingsToggle,
} from '@shared';
import { useLocalStorage, useIsMobile } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, shuffle } from '@utils';

export const WhatsMissing: React.FC = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [pack, setPack] = useLocalStorage<EmojiPackId>('whatsmissing_pack', 'mixed');
  const [itemCount, setItemCount] = useLocalStorage<number>('whatsmissing_item_count', 6);
  const [missingCount, setMissingCount] = useLocalStorage<number>(
    'whatsmissing_missing_count',
    1
  );
  const [lookTime, setLookTime] = useLocalStorage<number>('whatsmissing_look_time', 10);
  const [shuffleAfterHide, setShuffleAfterHide] = useLocalStorage<boolean>(
    'whatsmissing_shuffle',
    false
  );

  const [phase, setPhase] = useState<GamePhase>('ready');
  const [trayItems, setTrayItems] = useState<TrayItem[]>([]);
  const [displayItems, setDisplayItems] = useState<TrayItem[]>([]);
  const [timeLeft, setTimeLeft] = useState<number>(lookTime);

  const hideTimeoutRef = useRef<number | null>(null);

  const clearHideTimeout = useCallback(() => {
    if (hideTimeoutRef.current !== null) {
      window.clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearHideTimeout();
  }, [clearHideTimeout]);

  const handleReset = useCallback(() => {
    clearHideTimeout();
    setPhase('ready');
    setTrayItems([]);
    setDisplayItems([]);
    setTimeLeft(lookTime);
    audioEngine.playTick(settings.soundTheme);
  }, [clearHideTimeout, lookTime, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

  const beginHide = useCallback(() => {
    clearHideTimeout();
    setPhase('hiding');
    audioEngine.playTick(settings.soundTheme);

    const nextDisplay = shuffleAfterHide
      ? shuffle(trayItems.filter((item) => !item.isMissing))
      : trayItems;
    setDisplayItems(nextDisplay);

    hideTimeoutRef.current = window.setTimeout(() => {
      hideTimeoutRef.current = null;
      setPhase('guess');
      audioEngine.playReady(settings.soundTheme);
    }, 1100);
  }, [clearHideTimeout, shuffleAfterHide, trayItems, settings.soundTheme]);

  const finishHidingNow = useCallback(() => {
    if (phase !== 'hiding') return;
    clearHideTimeout();
    setPhase('guess');
    audioEngine.playReady(settings.soundTheme);
  }, [phase, clearHideTimeout, settings.soundTheme]);

  useEffect(() => {
    if (phase !== 'memorize' || lookTime <= 0) return;

    const intervalId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          beginHide();
          return 0;
        }
        if (prev <= 4) {
          audioEngine.playTick(settings.soundTheme);
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [phase, lookTime, beginHide, settings.soundTheme]);

  const startRound = useCallback(() => {
    clearHideTimeout();
    const pool = getEmojiPool(pack);
    const clampedItemCount = Math.max(4, Math.min(12, itemCount));
    const clampedMissingCount = Math.max(
      1,
      Math.min(3, Math.min(missingCount, clampedItemCount - 1))
    );

    const picked = shuffle(pool).slice(0, clampedItemCount);
    const missingIndices = new Set(
      shuffle(picked.map((_, i) => i)).slice(0, clampedMissingCount)
    );

    const items: TrayItem[] = picked.map((emoji, index) => ({
      id: `${index}-${emoji}`,
      emoji,
      isMissing: missingIndices.has(index),
    }));

    setTrayItems(items);
    setDisplayItems(items);
    setTimeLeft(lookTime);
    setIsConfigOpen(false);
    setPhase('memorize');
    audioEngine.playReady(settings.soundTheme);
  }, [
    clearHideTimeout,
    pack,
    itemCount,
    missingCount,
    lookTime,
    setIsConfigOpen,
    settings.soundTheme,
  ]);

  const handleReveal = useCallback(() => {
    setPhase('reveal');
    audioEngine.playSuccess(settings.soundTheme);
    confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
  }, [settings.soundTheme]);

  const previewEmojis = getPreviewEmojis(pack);
  const missingItems = trayItems.filter((item) => item.isMissing);
  const effectiveMissingCount = Math.min(missingCount, Math.max(1, itemCount - 1));
  const gridColsClass = getTrayGridClass(itemCount, isMobile);

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        {/* Theme Pack */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
            <FormattedMessage id="whatsmissing.settings.pack" defaultMessage="Theme" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {PACK_OPTIONS.map((opt) => {
              const isActive = pack === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => {
                    setPack(opt.id);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 flex items-center gap-2 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/80 border-border hover:border-primary/30'
                  }`}
                >
                  <span aria-hidden="true">{opt.emoji}</span>
                  <span>
                    <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Item Count */}
        <RangeSlider
          label={<FormattedMessage id="whatsmissing.settings.items" defaultMessage="Items" />}
          value={itemCount}
          min={4}
          max={12}
          step={1}
          displayValue={itemCount}
          onChange={setItemCount}
        />

        {/* Missing Count */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
            <FormattedMessage id="whatsmissing.settings.missing" defaultMessage="Missing Items" />
          </label>
          <div className="grid grid-cols-3 gap-2">
            {MISSING_COUNT_OPTIONS.map((count) => {
              const isActive = missingCount === count;
              return (
                <button
                  key={count}
                  onClick={() => {
                    setMissingCount(count);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`py-2.5 rounded-xl text-sm font-black border-2 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/30'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>
        </div>

        {/* Look Time */}
        <div className="space-y-3">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
            <FormattedMessage id="whatsmissing.settings.lookTime" defaultMessage="Look Time" />
          </label>
          <div className="grid grid-cols-4 gap-2">
            {LOOK_TIME_OPTIONS.map((opt) => {
              const isActive = lookTime === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => {
                    setLookTime(opt.value);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`py-2.5 px-1 rounded-xl text-xs font-black border-2 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/30'
                  }`}
                >
                  {opt.value === 0 ? (
                    <FormattedMessage id="whatsmissing.time.manual" defaultMessage="Manual" />
                  ) : (
                    opt.label
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Shuffle toggle */}
        <SettingsToggle
          label={
            <FormattedMessage id="whatsmissing.settings.shuffle" defaultMessage="Shuffle spots" />
          }
          isOn={shuffleAfterHide}
          onToggle={() => {
            setShuffleAfterHide((prev) => !prev);
            audioEngine.playTick(settings.soundTheme);
          }}
          icon={<Shuffle size={16} className="text-primary" />}
        />
      </SettingsPanel>

      <ToolPanel
        baseWidth={isMobile ? 640 : 1200}
        baseHeight={isMobile ? 960 : 800}
        fluid={true}
      >
        <div className="w-full h-full flex flex-col items-center justify-between p-6 md:p-10 gap-6 overflow-hidden">
          <AnimatePresence mode="wait">
            {phase === 'ready' && (
              <motion.div
                key="ready"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="flex-1 w-full max-w-2xl flex flex-col items-center justify-center text-center gap-7"
              >
                <div className="flex items-center justify-center gap-3 md:gap-4 px-6 py-4 rounded-[2rem] bg-surface-muted border-2 border-border">
                  {previewEmojis.map((emoji, idx) => (
                    <span key={idx} className="text-4xl md:text-5xl select-none" aria-hidden="true">
                      {emoji}
                    </span>
                  ))}
                </div>

                <div className="space-y-2">
                  <h2 className="text-4xl md:text-6xl font-black text-text tracking-tight">
                    <FormattedMessage
                      id="whatsmissing.ready.title"
                      defaultMessage="What's Missing?"
                    />
                  </h2>
                  <p className="text-base md:text-xl font-bold text-text/60">
                    <FormattedMessage
                      id="whatsmissing.ready.subtitle"
                      defaultMessage="Look closely, hide the tray, and spot what vanished!"
                    />
                  </p>
                </div>

                {/* Quick Pickers */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full">
                  <div className="flex items-center gap-2 bg-surface-muted px-4 py-2.5 rounded-2xl border-2 border-border">
                    <span className="text-xs font-black uppercase tracking-wider text-text/60 mr-1">
                      <FormattedMessage id="whatsmissing.settings.items" defaultMessage="Items" />
                    </span>
                    {QUICK_ITEM_COUNTS.map((count) => (
                      <button
                        key={count}
                        onClick={() => {
                          setItemCount(count);
                          audioEngine.playTick(settings.soundTheme);
                        }}
                        className={`w-9 h-9 rounded-xl text-sm font-black transition-all active:scale-95 ${
                          itemCount === count
                            ? 'bg-primary text-white'
                            : 'bg-surface text-text/70 hover:text-primary'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 bg-surface-muted px-4 py-2.5 rounded-2xl border-2 border-border">
                    <span className="text-xs font-black uppercase tracking-wider text-text/60 mr-1">
                      <FormattedMessage
                        id="whatsmissing.settings.missing"
                        defaultMessage="Missing"
                      />
                    </span>
                    {MISSING_COUNT_OPTIONS.map((count) => (
                      <button
                        key={count}
                        onClick={() => {
                          setMissingCount(count);
                          audioEngine.playTick(settings.soundTheme);
                        }}
                        className={`w-9 h-9 rounded-xl text-sm font-black transition-all active:scale-95 ${
                          missingCount === count
                            ? 'bg-primary text-white'
                            : 'bg-surface text-text/70 hover:text-primary'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={startRound}
                  className="w-full max-w-sm py-6 bg-primary text-white rounded-[2rem] text-2xl md:text-3xl font-black uppercase tracking-wider flex items-center justify-center gap-3 hover:bg-primary/90 transition-all active:scale-95"
                >
                  <Play size={30} fill="currentColor" aria-hidden="true" />
                  <FormattedMessage id="whatsmissing.action.start" defaultMessage="Start" />
                </button>
              </motion.div>
            )}

            {phase === 'memorize' && (
              <motion.div
                key="memorize"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex-1 w-full flex flex-col items-center justify-between gap-6 min-h-0"
              >
                <div className="flex flex-wrap items-center justify-between w-full max-w-5xl gap-3 shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="px-5 py-2.5 rounded-2xl bg-primary/10 text-primary font-black text-xl md:text-2xl flex items-center gap-2">
                      <Eye size={24} aria-hidden="true" />
                      <FormattedMessage
                        id="whatsmissing.phase.look"
                        defaultMessage="Look closely!"
                      />
                    </div>
                  </div>

                  {lookTime > 0 && (
                    <div
                      className={`px-5 py-2.5 rounded-2xl border-2 font-black text-2xl tabular-nums flex items-center gap-2 ${
                        timeLeft <= 3
                          ? 'bg-caution-bg text-caution border-caution/40'
                          : 'bg-surface-muted text-text border-border'
                      }`}
                    >
                      <Clock size={22} aria-hidden="true" />
                      <span>{timeLeft}s</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 w-full max-w-5xl flex items-center justify-center min-h-0">
                  <div className={`grid ${gridColsClass} gap-4 md:gap-6 w-full`}>
                    {trayItems.map((item) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="aspect-[4/3] rounded-[2rem] bg-surface border-4 border-border flex items-center justify-center p-4"
                      >
                        <span className="text-5xl md:text-7xl lg:text-8xl select-none leading-none">
                          {item.emoji}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={beginHide}
                  className="px-10 py-5 bg-primary text-white rounded-[2rem] text-xl md:text-2xl font-black uppercase tracking-wider flex items-center gap-3 hover:bg-primary/90 transition-all active:scale-95 shrink-0"
                >
                  <EyeOff size={26} aria-hidden="true" />
                  <FormattedMessage id="whatsmissing.action.hideNow" defaultMessage="Hide Now" />
                </button>
              </motion.div>
            )}

            {phase === 'hiding' && (
              <motion.button
                key="hiding"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                onClick={finishHidingNow}
                className="flex-1 w-full max-w-4xl rounded-[3rem] bg-primary text-white border-4 border-white/30 flex flex-col items-center justify-center gap-6 p-8 text-center"
              >
                <motion.span
                  animate={{ rotate: [-6, 6, -6], scale: [1, 1.08, 1] }}
                  transition={{ repeat: Infinity, duration: 0.7 }}
                  className="text-8xl md:text-9xl select-none"
                  aria-hidden="true"
                >
                  🎩
                </motion.span>
                <h2 className="text-4xl md:text-6xl font-black uppercase tracking-wider">
                  <FormattedMessage id="whatsmissing.phase.hiding" defaultMessage="Hiding..." />
                </h2>
              </motion.button>
            )}

            {phase === 'guess' && (
              <motion.div
                key="guess"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex-1 w-full flex flex-col items-center justify-between gap-6 min-h-0"
              >
                <div className="flex flex-wrap items-center justify-between w-full max-w-5xl gap-3 shrink-0">
                  <div className="px-5 py-2.5 rounded-2xl bg-caution-bg text-caution font-black text-xl md:text-2xl flex items-center gap-2">
                    <HelpCircle size={24} aria-hidden="true" />
                    <FormattedMessage
                      id="whatsmissing.phase.guess"
                      defaultMessage="What's missing?"
                    />
                  </div>
                  <div className="px-5 py-2.5 rounded-2xl bg-surface-muted border-2 border-border text-text font-black text-lg md:text-xl">
                    <FormattedMessage
                      id="whatsmissing.phase.missingCount"
                      defaultMessage="{n} missing"
                      values={{ n: effectiveMissingCount }}
                    />
                  </div>
                </div>

                <div className="flex-1 w-full max-w-5xl flex items-center justify-center min-h-0">
                  <div className={`grid ${gridColsClass} gap-4 md:gap-6 w-full`}>
                    {displayItems.map((item) =>
                      item.isMissing && !shuffleAfterHide ? (
                        <div
                          key={item.id}
                          className="aspect-[4/3] rounded-[2rem] bg-surface-muted border-4 border-dashed border-primary/40 flex items-center justify-center text-4xl md:text-6xl font-black text-primary/50 select-none"
                        >
                          ?
                        </div>
                      ) : (
                        <motion.div
                          key={item.id}
                          layout
                          className="aspect-[4/3] rounded-[2rem] bg-surface border-4 border-border flex items-center justify-center p-4"
                        >
                          <span className="text-5xl md:text-7xl lg:text-8xl select-none leading-none">
                            {item.emoji}
                          </span>
                        </motion.div>
                      )
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 shrink-0">
                  <button
                    onClick={startRound}
                    className="px-7 py-5 bg-surface border-4 border-border text-text/80 hover:border-primary/30 rounded-[2rem] text-lg md:text-xl font-black uppercase tracking-wider flex items-center gap-2.5 transition-all active:scale-95"
                  >
                    <RotateCcw size={22} aria-hidden="true" />
                    <FormattedMessage
                      id="whatsmissing.action.newRound"
                      defaultMessage="New Round"
                    />
                  </button>

                  <button
                    onClick={handleReveal}
                    className="px-10 py-5 bg-primary text-white rounded-[2rem] text-xl md:text-2xl font-black uppercase tracking-wider flex items-center gap-3 hover:bg-primary/90 transition-all active:scale-95"
                  >
                    <Sparkles size={26} aria-hidden="true" />
                    <FormattedMessage id="whatsmissing.action.reveal" defaultMessage="Reveal" />
                  </button>
                </div>
              </motion.div>
            )}

            {phase === 'reveal' && (
              <motion.div
                key="reveal"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="flex-1 w-full flex flex-col items-center justify-between gap-6 min-h-0"
              >
                {/* Highlighted Missing Items Banner */}
                <div className="w-full max-w-4xl px-6 py-4 rounded-[2rem] bg-success-bg border-4 border-success-border flex flex-wrap items-center justify-center gap-4 shrink-0">
                  <span className="text-xl md:text-2xl font-black text-success uppercase tracking-wide">
                    <FormattedMessage id="whatsmissing.phase.found" defaultMessage="Missing:" />
                  </span>
                  <div className="flex items-center gap-3">
                    {missingItems.map((item) => (
                      <motion.div
                        key={`banner-${item.id}`}
                        initial={{ scale: 0.6, rotate: -8 }}
                        animate={{ scale: 1, rotate: 0 }}
                        className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-surface border-4 border-success-border flex items-center justify-center text-4xl md:text-5xl select-none"
                      >
                        {item.emoji}
                      </motion.div>
                    ))}
                  </div>
                </div>

                {/* Full Tray */}
                <div className="flex-1 w-full max-w-5xl flex items-center justify-center min-h-0">
                  <div className={`grid ${gridColsClass} gap-4 md:gap-6 w-full`}>
                    {trayItems.map((item) => (
                      <div
                        key={item.id}
                        className={`aspect-[4/3] rounded-[2rem] border-4 flex items-center justify-center p-4 transition-all ${
                          item.isMissing
                            ? 'bg-success-bg border-success-border scale-[1.03]'
                            : 'bg-surface border-border opacity-70'
                        }`}
                      >
                        <span className="text-5xl md:text-7xl lg:text-8xl select-none leading-none">
                          {item.emoji}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={startRound}
                  className="px-10 py-5 bg-primary text-white rounded-[2rem] text-xl md:text-2xl font-black uppercase tracking-wider flex items-center gap-3 hover:bg-primary/90 transition-all active:scale-95 shrink-0"
                >
                  <RotateCcw size={24} aria-hidden="true" />
                  <FormattedMessage
                    id="whatsmissing.action.nextRound"
                    defaultMessage="Next Round"
                  />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToolPanel>
    </div>
  );
};

// Helpers
const getEmojiPool = (pack: EmojiPackId): string[] => {
  if (pack === 'mixed') {
    return [
      ...EMOJI_PACKS.animals,
      ...EMOJI_PACKS.food,
      ...EMOJI_PACKS.space,
      ...EMOJI_PACKS.school,
    ];
  }
  return [...EMOJI_PACKS[pack]];
};

const getPreviewEmojis = (pack: EmojiPackId): string[] => {
  if (pack === 'mixed') {
    return [
      EMOJI_PACKS.animals[0],
      EMOJI_PACKS.food[2],
      EMOJI_PACKS.space[0],
      EMOJI_PACKS.school[3],
    ];
  }
  return EMOJI_PACKS[pack].slice(0, 4);
};

const getTrayGridClass = (count: number, isMobile: boolean): string => {
  if (count <= 4) return 'grid-cols-2 max-w-2xl mx-auto';
  if (count <= 6) return isMobile ? 'grid-cols-2' : 'grid-cols-3';
  if (count <= 8) return isMobile ? 'grid-cols-2' : 'grid-cols-4';
  return isMobile ? 'grid-cols-3' : 'grid-cols-4';
};

// Static content
const EMOJI_PACKS = {
  animals: ['🐶', '🐱', '🐸', '🦁', '🐼', '🦊', '🐰', '🐙', '🦋', '🐢', '🐧', '🦄', '🐘', '🐝', '🐬', '🦉'],
  food: ['🍎', '🍌', '🍕', '🍩', '🍓', '🍉', '🧁', '🧀', '🥑', '🥕', '🍪', '🍦', '🍇', '🌮', '🥨', '🍒'],
  space: ['🚀', '🪐', '🌙', '⭐', '☀️', '🛸', '☄️', '🌍', '🌈', '⚡', '❄️', '🔥', '🌊', '🌋', '☁️', '🔭'],
  school: ['✏️', '📚', '✂️', '🎨', '🎒', '📏', '🔬', '🏀', '🎸', '🧩', '🕰️', '🔔', '🧸', '🪁', '🎲', '🧭'],
} as const;

const PACK_OPTIONS = [
  { id: 'mixed' as const, emoji: '✨', labelId: 'whatsmissing.pack.mixed', defaultLabel: 'Mixed' },
  { id: 'animals' as const, emoji: '🐶', labelId: 'whatsmissing.pack.animals', defaultLabel: 'Animals' },
  { id: 'food' as const, emoji: '🍎', labelId: 'whatsmissing.pack.food', defaultLabel: 'Food' },
  { id: 'space' as const, emoji: '🚀', labelId: 'whatsmissing.pack.space', defaultLabel: 'Space' },
  { id: 'school' as const, emoji: '✏️', labelId: 'whatsmissing.pack.school', defaultLabel: 'School' },
];

const QUICK_ITEM_COUNTS = [4, 6, 8, 10, 12] as const;
const MISSING_COUNT_OPTIONS = [1, 2, 3] as const;
const LOOK_TIME_OPTIONS = [
  { value: 0, label: 'Manual' },
  { value: 5, label: '5s' },
  { value: 10, label: '10s' },
  { value: 15, label: '15s' },
] as const;

const HELP_CONTENT = (
  <HelpSteps
    titleId="whatsmissing.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'whatsmissing.help.step1',
        defaultMessage: 'Press Start to show the items on the screen.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'whatsmissing.help.step2',
        defaultMessage: 'Look closely before the tray hides.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'whatsmissing.help.step3',
        defaultMessage: 'Ask the class which item vanished!',
        badgeClassName: 'bg-caution-bg text-caution',
      },
      {
        id: 'whatsmissing.help.step4',
        defaultMessage: 'Tap Reveal to check the answer.',
        badgeClassName: 'bg-success-bg text-success',
      },
    ]}
  />
);

// Types
type EmojiPackId = 'mixed' | keyof typeof EMOJI_PACKS;
type GamePhase = 'ready' | 'memorize' | 'hiding' | 'guess' | 'reveal';

interface TrayItem {
  id: string;
  emoji: string;
  isMissing: boolean;
}
