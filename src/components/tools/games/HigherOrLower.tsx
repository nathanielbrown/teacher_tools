import React, { useState, useCallback } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Check,
  RotateCcw,
  Trophy,
  Send,
  Target,
  Hash,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import { useIntl, FormattedMessage } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine } from '@utils';
import { useIsMobile } from '@hooks';
import { TOOL_PALETTE } from '@data/palettes';
import { ToolPanel, HistoryPanel, HelpSteps } from '@shared';

export const HigherOrLower = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [difficulty, setDifficulty] = useState(100);
  const [target, setTarget] = useState<number | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [log, setLog] = useState<GuessEntry[]>([]);
  const [status, setStatus] = useState<'setup' | 'playing' | 'won'>('setup');

  const startGame = useCallback((max: number) => {
    setDifficulty(max);
    setTarget(Math.floor(Math.random() * max) + 1);
    setLog([]);
    setStatus('playing');
    setGuessInput('');
  }, []);

  const resetGame = useCallback(() => {
    setStatus('setup');
    setTarget(null);
    setLog([]);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetGame,
  });

  const handleGuess = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const guess = parseInt(guessInput, 10);
    if (isNaN(guess)) return;

    let result: GuessResult = 'Lower';
    if (guess === target) {
      result = 'Correct';
      setStatus('won');
      audioEngine.playAlarm(settings.soundTheme);

      const end = Date.now() + 3000;
      const colors = [...TOOL_PALETTE];

      const frame = () => {
        confetti({
          particleCount: 15,
          angle: 60,
          spread: 55,
          origin: { x: 0 },
          colors,
        });
        confetti({
          particleCount: 15,
          angle: 120,
          spread: 55,
          origin: { x: 1 },
          colors,
        });

        if (Date.now() < end) {
          requestAnimationFrame(frame);
        }
      };
      frame();
    } else if (guess < (target || 0)) {
      result = 'Higher';
      audioEngine.playTick(settings.soundTheme);
    } else {
      result = 'Lower';
      audioEngine.playTick(settings.soundTheme);
    }

    setLog((prev) => [{ guess, result }, ...prev]);
    setGuessInput('');
  };

  return (
    <div className="flex flex-col lg:flex-row gap-3 lg:gap-6 h-full w-full italic overflow-y-auto lg:overflow-hidden py-1 lg:py-0 custom-scrollbar">
      <ToolPanel scalable={false} wrapperClassName="min-h-[320px] lg:min-h-0">
        <div
          data-testid="higherorlower-stage"
          className="w-full h-full flex-1 min-h-0 flex flex-col items-center justify-center relative overflow-hidden p-4 sm:p-6 lg:p-8"
        >
          {status !== 'setup' && (
            <div className="absolute top-3 left-4 sm:top-5 sm:left-6 lg:top-8 lg:left-10 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em] sm:tracking-[0.35em]">
                <FormattedMessage
                  id="higherorlower.status.playing"
                  values={{ max: difficulty }}
                  defaultMessage={`1 to ${difficulty}`}
                />
              </span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {status === 'setup' ? (
              <motion.div
                key="setup"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-md space-y-4 sm:space-y-6 lg:space-y-8 relative z-10"
              >
                <div className="text-center space-y-2 sm:space-y-3">
                  <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-text uppercase tracking-tighter italic">
                    <FormattedMessage id="higherorlower.title" />
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-neutral-400 uppercase tracking-widest">
                    <FormattedMessage id="higherorlower.settings.range" />
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:gap-4">
                  {DIFFICULTY_RANGES.map((max) => (
                    <button
                      key={max}
                      type="button"
                      onClick={() => startGame(max)}
                      className="p-4 sm:p-6 lg:p-8 bg-surface border-2 sm:border-4 border-border rounded-2xl lg:rounded-card flex items-center justify-between group hover:border-indigo-400 transition-all hover:scale-[1.02] active:scale-[0.98] touch-manipulation"
                    >
                      <span className="text-2xl sm:text-3xl lg:text-4xl font-black text-text uppercase italic">
                        <FormattedMessage id={`higherorlower.settings.range.${max}`} />
                      </span>
                      <div
                        className="w-11 h-11 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-2xl bg-background flex items-center justify-center text-slate-300 group-hover:bg-primary/5 group-hover:text-primary transition-colors"
                        aria-hidden="true"
                      >
                        <Target size={isMobile ? 22 : 30} />
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            ) : status === 'playing' ? (
              <motion.div
                key="playing"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-md space-y-3 sm:space-y-5 lg:space-y-7 relative z-10 pt-4 sm:pt-0"
              >
                <div className="text-center space-y-2 sm:space-y-3">
                  <div
                    data-testid="higherorlower-hint-slot"
                    className="min-h-[48px] sm:min-h-[64px] lg:min-h-[84px] flex items-center justify-center w-full"
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {log.length > 0 && (
                      <motion.div
                        key={`${log[0].guess}-${log.length}`}
                        data-testid="higherorlower-hint"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`px-4 py-2 sm:px-6 sm:py-3 lg:px-8 lg:py-4 rounded-2xl sm:rounded-full text-lg sm:text-2xl lg:text-4xl font-black uppercase tracking-wide sm:tracking-wider flex items-center justify-center gap-2 sm:gap-3 max-w-full ${
                          log[0].result === 'Higher' ? 'bg-primary/10 text-primary' : 'bg-caution-bg text-caution'
                        }`}
                      >
                        {log[0].result === 'Higher' ? (
                          <ArrowUp size={isMobile ? 20 : 32} className="shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowDown size={isMobile ? 20 : 32} className="shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">
                          <FormattedMessage
                            id={log[0].result === 'Higher' ? 'higherorlower.hint.higher' : 'higherorlower.hint.lower'}
                            defaultMessage={
                              log[0].result === 'Higher' ? `Higher than ${log[0].guess}` : `Lower than ${log[0].guess}`
                            }
                            values={{ n: log[0].guess }}
                          />
                        </span>
                      </motion.div>
                    )}
                  </div>
                  <h2 id="guess-input-label" className="text-2xl sm:text-4xl lg:text-6xl font-black text-text uppercase tracking-tighter italic">
                    <FormattedMessage id="higherorlower.guess.label" />
                  </h2>
                </div>

                <form onSubmit={handleGuess} className="space-y-3 sm:space-y-5 lg:space-y-6">
                  <div className="relative">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max={difficulty}
                      value={guessInput}
                      onChange={(e) => setGuessInput(e.target.value)}
                      className="w-full bg-background border-2 sm:border-4 border-border rounded-2xl lg:rounded-card p-3 sm:p-5 lg:p-7 text-center text-3xl sm:text-5xl lg:text-7xl font-black text-text focus:outline-none focus:border-indigo-500 focus:bg-surface transition-all placeholder:text-slate-200 tabular-nums"
                      placeholder="?"
                      autoFocus={!isMobile}
                      aria-labelledby="guess-input-label"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!guessInput}
                    className="w-full min-h-[48px] py-3.5 sm:py-5 lg:py-6 bg-primary text-white rounded-2xl lg:rounded-card text-lg sm:text-2xl lg:text-3xl font-black hover:bg-primary/90 disabled:opacity-30 transition-all active:scale-95 flex items-center justify-center gap-2.5 sm:gap-4 uppercase tracking-widest italic touch-manipulation"
                  >
                    <Send size={isMobile ? 20 : 28} aria-hidden="true" />
                    <FormattedMessage id="higherorlower.guess.button" />
                  </button>
                </form>
              </motion.div>
            ) : (
              <motion.div
                key="won"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center gap-4 sm:gap-6 lg:gap-8 text-center relative z-10"
                role="alert"
                aria-live="assertive"
              >
                <div
                  className="w-16 h-16 sm:w-24 sm:h-24 lg:w-28 lg:h-28 bg-yellow-400 text-white rounded-2xl lg:rounded-card flex items-center justify-center rotate-3 animate-bounce"
                  aria-hidden="true"
                >
                  <Trophy size={isMobile ? 32 : 52} />
                </div>
                <div className="space-y-2 sm:space-y-3">
                  <h3 className="text-3xl sm:text-5xl lg:text-6xl font-black text-text uppercase tracking-tighter italic leading-none">
                    <FormattedMessage id="higherorlower.win.title" />
                  </h3>
                  <p className="text-lg sm:text-2xl lg:text-3xl text-slate-500 font-medium">
                    <FormattedMessage id="higherorlower.win.desc" values={{ n: target }} />
                  </p>
                </div>

                <div className="bg-primary/5 px-5 py-2.5 sm:px-8 sm:py-4 rounded-2xl sm:rounded-3xl border-2 sm:border-4 border-white">
                  <p className="text-primary font-black uppercase tracking-widest text-sm sm:text-base lg:text-lg">
                    <FormattedMessage id="higherorlower.win.stats" values={{ n: log.length }} />
                  </p>
                </div>

                <button
                  type="button"
                  onClick={resetGame}
                  className="min-h-[44px] flex items-center gap-3 px-6 py-3 sm:px-8 sm:py-4 bg-surface border-2 sm:border-4 border-border text-neutral-400 rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:border-primary/30 hover:text-primary transition-all active:scale-95 touch-manipulation"
                >
                  <RotateCcw size={18} strokeWidth={3} aria-hidden="true" />
                  <FormattedMessage id="emotion.reset" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToolPanel>

      <div className="w-full lg:w-[320px] shrink-0 flex flex-col gap-4 pb-4 lg:pb-0">
        <HistoryPanel
          title={intl.formatMessage({ id: 'higherorlower.history.title' })}
          items={log}
          onClear={() => setLog([])}
          emptyMessage={intl.formatMessage({ id: 'higherorlower.history.empty' })}
          icon={Hash}
          itemsPerPage={isMobile ? 3 : 8}
          reservePaginationSpace={true}
          listClassName={isMobile ? 'grid grid-cols-3 gap-2' : 'space-y-2'}
          renderItem={(entry, idx) => (
            <motion.div
              key={`${entry.guess}-${idx}`}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`rounded-xl lg:rounded-2xl flex items-center justify-between border-2 lg:border-4 transition-all ${
                isMobile ? 'flex-col p-2 gap-1 h-14 justify-center' : 'p-4'
              } ${
                entry.result === 'Correct'
                  ? 'bg-success-bg border-success-border text-emerald-700'
                  : 'bg-surface border-white'
              }`}
            >
              <span className={`${isMobile ? 'text-lg' : 'text-3xl'} font-black text-text tabular-nums leading-none`}>
                {entry.guess}
              </span>
              <div className="flex items-center">
                {entry.result === 'Higher' && (
                  <div className="flex items-center gap-1 text-primary font-black text-[10px] uppercase tracking-widest">
                    <ArrowUp size={isMobile ? 14 : 16} aria-hidden="true" />
                    <span className={isMobile ? 'sr-only' : ''}>
                      <FormattedMessage id="higherorlower.result.higher" />
                    </span>
                  </div>
                )}
                {entry.result === 'Lower' && (
                  <div className="flex items-center gap-1 text-caution font-black text-[10px] uppercase tracking-widest">
                    <ArrowDown size={isMobile ? 14 : 16} aria-hidden="true" />
                    <span className={isMobile ? 'sr-only' : ''}>
                      <FormattedMessage id="higherorlower.result.lower" />
                    </span>
                  </div>
                )}
                {entry.result === 'Correct' && (
                  <div className="flex items-center gap-1 text-success font-black text-[10px] uppercase tracking-widest">
                    <Check size={isMobile ? 14 : 16} aria-hidden="true" />
                    <span className={isMobile ? 'sr-only' : ''}>
                      <FormattedMessage id="higherorlower.result.correct" />
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        />
      </div>
    </div>
  );
};

// Static content
const DIFFICULTY_RANGES = [10, 100, 1000] as const;

const HELP_CONTENT = (
  <HelpSteps prefix="higherorlower" stepCount={4} />
);

// Types
type GuessResult = 'Higher' | 'Lower' | 'Correct';

interface GuessEntry {
  guess: number;
  result: GuessResult;
}
