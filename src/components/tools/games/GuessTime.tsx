import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Hand, Play, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { useAnimationFrame, useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { GuessEntryList } from './guessShared/GuessEntryList';
import {
  formatGuessValue,
  generateRandomDuration,
  GuessEntry,
  GuessSortMode,
  GuessTimeMax,
} from './guessShared/guessUtils';

export const GuessTime: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [maxSeconds, setMaxSeconds] = useLocalStorage<GuessTimeMax>(
    'guesstime_max_seconds',
    10
  );

  const [phase, setPhase] = useState<GuessTimePhase>('ready');
  const [targetSeconds, setTargetSeconds] = useState<number>(5);
  const [guesses, setGuesses] = useState<GuessEntry[]>([]);
  const [sortMode, setSortMode] = useState<GuessSortMode>('order');
  const [initialBg, setInitialBg] = useState<string>(() =>
    buildGradient(210, 70, 52, 265, 72, 48, 135)
  );

  const stopTimerRef = useRef<number | null>(null);
  const nextOrderRef = useRef(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const walkRef = useRef<ColorWalkState>(createColorWalk(settings.theme === 'dark'));

  const clearStopTimer = useCallback(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearStopTimer();
    };
  }, [clearStopTimer]);

  const stepColorWalk = useCallback(
    (deltaMs: number) => {
      const walk = walkRef.current;
      const clampedDelta = Math.max(0, Math.min(deltaMs, 100));
      walk.elapsedMs += clampedDelta;

      if (walk.elapsedMs >= walk.durationMs) {
        walk.elapsedMs = 0;
        walk.durationMs = randomBetween(900, 2600);
        walk.from = walk.current;
        walk.to = pickNextColorStop(walk.current, settings.theme === 'dark');
      }

      const t = Math.min(1, walk.elapsedMs / walk.durationMs);
      const eased = easeInOutQuad(t);

      const h1 = lerpHue(walk.from.h1, walk.to.h1, eased);
      const s1 = lerp(walk.from.s1, walk.to.s1, eased);
      const l1 = lerp(walk.from.l1, walk.to.l1, eased);
      const h2 = lerpHue(walk.from.h2, walk.to.h2, eased);
      const s2 = lerp(walk.from.s2, walk.to.s2, eased);
      const l2 = lerp(walk.from.l2, walk.to.l2, eased);
      const angle = lerp(walk.from.angle, walk.to.angle, eased);

      walk.current = { h1, s1, l1, h2, s2, l2, angle };

      if (stageRef.current) {
        stageRef.current.style.background = buildGradient(h1, s1, l1, h2, s2, l2, angle);
      }
    },
    [settings.theme]
  );

  useAnimationFrame(stepColorWalk, phase === 'running');

  const handleReset = useCallback(() => {
    clearStopTimer();
    setPhase('ready');
    setGuesses([]);
    nextOrderRef.current = 1;
    audioEngine.playTick(settings.soundTheme);
  }, [clearStopTimer, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

  const handleStart = () => {
    clearStopTimer();
    const nextDuration = generateRandomDuration(maxSeconds);
    const freshWalk = createColorWalk(settings.theme === 'dark');
    walkRef.current = freshWalk;
    setInitialBg(
      buildGradient(
        freshWalk.current.h1,
        freshWalk.current.s1,
        freshWalk.current.l1,
        freshWalk.current.h2,
        freshWalk.current.s2,
        freshWalk.current.l2,
        freshWalk.current.angle
      )
    );

    setTargetSeconds(nextDuration);
    setGuesses([]);
    nextOrderRef.current = 1;
    setPhase('running');
    audioEngine.playReady(settings.soundTheme);

    stopTimerRef.current = window.setTimeout(() => {
      stopTimerRef.current = null;
      setPhase('guessing');
      audioEngine.playAlarm(settings.soundTheme);
    }, Math.round(nextDuration * 1000));
  };

  const handleAddGuess = (value: number) => {
    const order = nextOrderRef.current;
    nextOrderRef.current += 1;
    setGuesses((prev) => [
      ...prev,
      { id: `guess-${order}-${Date.now()}`, order, value },
    ]);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRemoveGuess = (id: string) => {
    setGuesses((prev) => prev.filter((g) => g.id !== id));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleShowAnswer = () => {
    setPhase('revealed');
    audioEngine.playSuccess(settings.soundTheme);
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });
  };

  const handleMaxSecondsChange = (nextMax: GuessTimeMax) => {
    clearStopTimer();
    setMaxSeconds(nextMax);
    setPhase('ready');
    setGuesses([]);
    nextOrderRef.current = 1;
    audioEngine.playTick(settings.soundTheme);
  };

  const activeRangeMeta =
    RANGE_OPTIONS.find((opt) => opt.value === maxSeconds) ?? RANGE_OPTIONS[0];

  const inputPlaceholder = intl.formatMessage(
    {
      id: 'guesstime.input_placeholder',
      defaultMessage: 'Seconds (1.0 – {max})',
    },
    { max: maxSeconds }
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-3">
          <label className="text-[10px] font-black text-text/50 uppercase tracking-widest block">
            <FormattedMessage id="guesstime.settings.max_time" defaultMessage="Max Time" />
          </label>
          <div className="grid grid-cols-1 gap-2">
            {RANGE_OPTIONS.map((opt) => {
              const isActive = maxSeconds === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleMaxSecondsChange(opt.value)}
                  aria-pressed={isActive}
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
                    1s – {opt.value}s
                  </span>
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
        {phase === 'ready' ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 md:p-12 gap-8 text-center">
            <div className="px-5 py-2 rounded-full bg-surface-muted border-2 border-border text-xs md:text-sm font-black uppercase tracking-widest text-text/70">
              <FormattedMessage
                id={activeRangeMeta.labelId}
                defaultMessage={activeRangeMeta.defaultLabel}
              />
            </div>

            <div className="w-24 h-24 md:w-32 md:h-32 rounded-[2rem] bg-primary/10 border-4 border-primary/25 text-primary flex items-center justify-center">
              <Clock size={isMobile ? 48 : 64} strokeWidth={2.5} aria-hidden="true" />
            </div>

            <p className="text-xl md:text-3xl font-black text-text max-w-xl">
              <FormattedMessage
                id="guesstime.status.ready"
                defaultMessage="Count the seconds in your head until it says STOP!"
              />
            </p>

            <button
              type="button"
              onClick={handleStart}
              className="px-10 py-5 rounded-[2rem] bg-primary text-white font-black text-xl md:text-2xl uppercase tracking-wider flex items-center gap-3 hover:opacity-90 transition-opacity active:scale-95"
            >
              <Play size={26} fill="currentColor" aria-hidden="true" />
              <FormattedMessage id="guesstime.action.start" defaultMessage="Start" />
            </button>
          </div>
        ) : phase === 'running' ? (
          <div
            ref={stageRef}
            data-testid="guesstime-color-stage"
            style={{ background: initialBg }}
            className="w-full h-full flex flex-col items-center justify-center p-6 md:p-12 text-center select-none"
          >
            <motion.div
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="px-10 py-6 rounded-[2.5rem] bg-black/25 backdrop-blur-sm border-4 border-white/40 text-white"
            >
              <p className="text-4xl md:text-7xl font-black uppercase tracking-tight">
                <FormattedMessage id="guesstime.status.running" defaultMessage="Count..." />
              </p>
            </motion.div>
          </div>
        ) : (
          <div className="w-full h-full flex flex-col p-4 sm:p-5 md:p-6 gap-3 md:gap-4 overflow-hidden">
            {/* Stop / Answer Banner */}
            {phase === 'guessing' ? (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-full px-6 py-3 md:py-4 rounded-[2rem] bg-caution-bg border-4 border-caution text-caution flex items-center justify-center gap-3 shrink-0"
              >
                <Hand size={30} strokeWidth={2.5} aria-hidden="true" />
                <span className="text-3xl md:text-5xl font-black uppercase tracking-wider">
                  <FormattedMessage id="guesstime.status.stop" defaultMessage="Stop!" />
                </span>
              </motion.div>
            ) : (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-full px-6 py-3 md:py-4 rounded-[2rem] bg-success-bg border-4 border-success text-success flex flex-wrap items-center justify-center gap-3 shrink-0"
              >
                <Trophy size={26} aria-hidden="true" />
                <span className="text-sm md:text-lg font-black uppercase tracking-wider">
                  <FormattedMessage id="guesstime.answer_label" defaultMessage="Actual Time:" />
                </span>
                <span
                  data-testid="guesstime-actual-answer"
                  className="text-3xl md:text-5xl font-black tabular-nums"
                >
                  {formatGuessValue(targetSeconds, 's', 1)}
                </span>
              </motion.div>
            )}

            {/* Guesses Panel */}
            <div className="w-full flex-1 min-h-0 flex flex-col">
              <GuessEntryList
                guesses={guesses}
                sortMode={sortMode}
                onSortModeChange={setSortMode}
                valueSortLabelId="guessgame.sort.time"
                valueSortDefault="Time Order"
                unit="s"
                decimals={1}
                minValue={0.1}
                maxValue={maxSeconds}
                step={0.1}
                placeholder={inputPlaceholder}
                isRevealed={phase === 'revealed'}
                targetValue={targetSeconds}
                onAddGuess={handleAddGuess}
                onRemoveGuess={handleRemoveGuess}
                onShowAnswer={handleShowAnswer}
                onNewRound={handleStart}
                newRoundLabelId="guesstime.action.play_again"
                newRoundDefault="Play Again"
              />
            </div>
          </div>
        )}
      </ToolPanel>
    </div>
  );
};

// Helpers
const randomBetween = (min: number, max: number): number =>
  min + Math.random() * (max - min);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const lerpHue = (h1: number, h2: number, t: number): number => {
  const diff = ((h2 - h1 + 540) % 360) - 180;
  return (h1 + diff * t + 360) % 360;
};

const easeInOutQuad = (t: number): number =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

const pickNextColorStop = (prev: ColorStop, isDark: boolean): ColorStop => {
  const dir1 = Math.random() < 0.5 ? 1 : -1;
  const dir2 = Math.random() < 0.5 ? 1 : -1;
  const h1 = (prev.h1 + dir1 * randomBetween(50, 145) + 360) % 360;
  const h2 = (prev.h2 + dir2 * randomBetween(45, 130) + 360) % 360;
  const minL = isDark ? 26 : 46;
  const maxL = isDark ? 38 : 60;
  return {
    h1,
    s1: randomBetween(62, 84),
    l1: randomBetween(minL, maxL),
    h2,
    s2: randomBetween(60, 82),
    l2: randomBetween(minL, maxL),
    angle: (prev.angle + randomBetween(20, 95)) % 360,
  };
};

const createColorWalk = (isDark: boolean): ColorWalkState => {
  const h1 = randomBetween(0, 360);
  const h2 = (h1 + randomBetween(45, 130)) % 360;
  const baseL = isDark ? 32 : 52;
  const start: ColorStop = {
    h1,
    s1: 72,
    l1: baseL,
    h2,
    s2: 74,
    l2: baseL - 4,
    angle: randomBetween(90, 180),
  };
  return {
    from: start,
    current: { ...start },
    to: pickNextColorStop(start, isDark),
    elapsedMs: 0,
    durationMs: randomBetween(950, 2400),
  };
};

const buildGradient = (
  h1: number,
  s1: number,
  l1: number,
  h2: number,
  s2: number,
  l2: number,
  angle: number
): string =>
  `linear-gradient(${angle.toFixed(1)}deg, hsl(${h1.toFixed(1)}, ${s1.toFixed(1)}%, ${l1.toFixed(1)}%), hsl(${h2.toFixed(1)}, ${s2.toFixed(1)}%, ${l2.toFixed(1)}%))`;

// Static content
const RANGE_OPTIONS: ReadonlyArray<{
  value: GuessTimeMax;
  labelId: string;
  defaultLabel: string;
}> = [
  { value: 10, labelId: 'guesstime.range.10', defaultLabel: 'Less than 10s' },
  { value: 30, labelId: 'guesstime.range.30', defaultLabel: 'Less than 30s' },
  { value: 60, labelId: 'guesstime.range.60', defaultLabel: 'Less than 60s' },
];

const HELP_CONTENT = (
  <HelpSteps
    titleId="guesstime.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'guesstime.help.step1',
        defaultMessage: 'Open <b>Settings</b> to pick a max time (10s, 30s, or 60s).',
      },
      {
        id: 'guesstime.help.step2',
        defaultMessage: 'Click <b>Start</b> and count quietly until it says <b>Stop!</b>',
      },
      {
        id: 'guesstime.help.step3',
        defaultMessage: 'Type one or more guesses and add them to the list.',
      },
      {
        id: 'guesstime.help.step4',
        defaultMessage: 'Click <b>Show Answer</b> to highlight the closest guess!',
      },
    ]}
  />
);

// Types
type GuessTimePhase = 'ready' | 'running' | 'guessing' | 'revealed';

interface ColorStop {
  h1: number;
  s1: number;
  l1: number;
  h2: number;
  s2: number;
  l2: number;
  angle: number;
}

interface ColorWalkState {
  from: ColorStop;
  current: ColorStop;
  to: ColorStop;
  elapsedMs: number;
  durationMs: number;
}
