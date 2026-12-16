import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Check,
  SkipForward,
  Square,
  Eye,
  EyeOff,
  BookOpen,
  Trophy,
  Flame,
  Clock,
  RotateCcw,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  ToolPanel,
  SettingsPanel,
  WordPanel,
  HelpSteps,
  SettingsToggle,
} from '@shared';
import { useLocalStorage, useIsMobile, useWordLists } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, shuffle } from '@utils';

export const HotSeat: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const {
    lists,
    selectedListId,
    setSelectedListId,
    currentList,
    words,
    handleWordsChange,
    handleManageLists,
  } = useWordLists({
    selectedListStorageKey: 'hot_seat_selected_list_id',
  });

  const [duration, setDuration] = useLocalStorage<number>('hot_seat_duration', 60);
  const [hideBetweenWords, setHideBetweenWords] = useLocalStorage<boolean>(
    'hot_seat_hide_between',
    false
  );

  const [phase, setPhase] = useState<GamePhase>('ready');
  const [isWordPanelOpen, setIsWordPanelOpen] = useState(false);
  const [queue, setQueue] = useState<string[]>([]);
  const [currentWord, setCurrentWord] = useState('');
  const [timeLeft, setTimeLeft] = useState(duration);
  const [isPaused, setIsPaused] = useState(false);
  const [isWordHidden, setIsWordHidden] = useState(false);
  const [guessedWords, setGuessedWords] = useState<string[]>([]);
  const [skippedWords, setSkippedWords] = useState<string[]>([]);

  const guessedCountRef = useRef(0);

  useEffect(() => {
    guessedCountRef.current = guessedWords.length;
  }, [guessedWords.length]);

  useEffect(() => {
    if (phase === 'ready') {
      setTimeLeft(duration);
    }
  }, [duration, phase]);

  useEffect(() => {
    if (phase !== 'playing' || duration <= 0 || isPaused) return;

    const timerId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          setPhase('summary');
          audioEngine.playAlarm(settings.soundTheme);
          if (guessedCountRef.current > 0) {
            confetti({ particleCount: 60, spread: 70, origin: { y: 0.65 } });
          }
          return 0;
        }
        if (prev <= 6) {
          audioEngine.playTick(settings.soundTheme);
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [phase, duration, isPaused, settings.soundTheme]);

  const handleReset = useCallback(() => {
    setPhase('ready');
    setGuessedWords([]);
    setSkippedWords([]);
    setIsPaused(false);
    setIsWordHidden(false);
    setTimeLeft(duration);
    audioEngine.playTick(settings.soundTheme);
  }, [duration, settings.soundTheme]);

  const toggleWordPanel = useCallback(() => {
    setIsWordPanelOpen((prev) => !prev);
  }, []);

  const headerActions = useMemo(
    () => (
      <button
        onClick={toggleWordPanel}
        className={`p-2.5 rounded-[1rem] transition-all duration-200 ${
          isWordPanelOpen
            ? 'bg-primary text-white'
            : 'text-primary bg-primary/5 hover:bg-primary/10'
        }`}
        title={intl.formatMessage({
          id: 'hotseat.action.words',
          defaultMessage: 'Word Lists',
        })}
        aria-label={intl.formatMessage({
          id: 'hotseat.action.words',
          defaultMessage: 'Word Lists',
        })}
      >
        <BookOpen size={20} strokeWidth={2.5} aria-hidden="true" />
      </button>
    ),
    [isWordPanelOpen, toggleWordPanel, intl]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const handleToggleWordPanelFromHeader = () => {
    if (!isWordPanelOpen && isConfigOpen) {
      setIsConfigOpen(false);
    }
    setIsWordPanelOpen((prev) => !prev);
  };

  useEffect(() => {
    if (isConfigOpen && isWordPanelOpen) {
      setIsWordPanelOpen(false);
    }
  }, [isConfigOpen, isWordPanelOpen]);

  const startRound = useCallback(() => {
    if (words.length === 0) {
      setIsWordPanelOpen(true);
      return;
    }
    const shuffled = shuffle(words);
    setCurrentWord(shuffled[0]);
    setQueue(shuffled.slice(1));
    setGuessedWords([]);
    setSkippedWords([]);
    setTimeLeft(duration);
    setIsPaused(false);
    setIsWordHidden(hideBetweenWords);
    setIsWordPanelOpen(false);
    setIsConfigOpen(false);
    setPhase('playing');
    audioEngine.playReady(settings.soundTheme);
  }, [words, duration, hideBetweenWords, setIsConfigOpen, settings.soundTheme]);

  const advanceWord = useCallback(() => {
    if (words.length === 0) return;

    if (queue.length > 0) {
      setCurrentWord(queue[0]);
      setQueue((prev) => prev.slice(1));
    } else {
      let reshuffled = shuffle(words);
      if (words.length > 1 && reshuffled[0] === currentWord) {
        reshuffled = [...reshuffled.slice(1), reshuffled[0]];
      }
      setCurrentWord(reshuffled[0]);
      setQueue(reshuffled.slice(1));
    }
    setIsWordHidden(hideBetweenWords);
  }, [queue, words, currentWord, hideBetweenWords]);

  const handleGotIt = useCallback(() => {
    if (!currentWord) return;
    setGuessedWords((prev) => [...prev, currentWord]);
    audioEngine.playSuccess(settings.soundTheme);
    confetti({ particleCount: 25, spread: 50, origin: { y: 0.7 } });
    advanceWord();
  }, [currentWord, settings.soundTheme, advanceWord]);

  const handleSkip = useCallback(() => {
    if (!currentWord) return;
    setSkippedWords((prev) => [...prev, currentWord]);
    audioEngine.playTick(settings.soundTheme);
    advanceWord();
  }, [currentWord, settings.soundTheme, advanceWord]);

  const handleEndRound = useCallback(() => {
    setPhase('summary');
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const wordTextSizeClass =
    currentWord.length > 14
      ? 'text-4xl md:text-6xl'
      : currentWord.length > 9
      ? 'text-5xl md:text-7xl'
      : 'text-6xl md:text-8xl';

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel isOpen={isConfigOpen} onClose={() => setIsConfigOpen(false)}>
        <div className="space-y-3">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
            <FormattedMessage id="hotseat.settings.duration" defaultMessage="Round Time" />
          </label>
          <div className="grid grid-cols-3 gap-2">
            {DURATION_OPTIONS.map((opt) => {
              const isActive = duration === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => {
                    setDuration(opt.value);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`py-2.5 px-2 rounded-xl text-xs font-black uppercase tracking-wider border-2 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/30 hover:text-primary'
                  }`}
                >
                  {opt.value === 0 ? (
                    <FormattedMessage id="hotseat.duration.off" defaultMessage="Off" />
                  ) : (
                    opt.label
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <SettingsToggle
          label={
            <FormattedMessage
              id="hotseat.settings.hideBetween"
              defaultMessage="Hide between words"
            />
          }
          isOn={hideBetweenWords}
          onToggle={() => {
            setHideBetweenWords((prev) => !prev);
            audioEngine.playTick(settings.soundTheme);
          }}
          icon={<EyeOff size={16} className="text-primary" />}
        />
      </SettingsPanel>

      <WordPanel
        isOpen={isWordPanelOpen}
        onClose={() => setIsWordPanelOpen(false)}
        selectedListId={selectedListId}
        onListChange={setSelectedListId}
        lists={lists}
        onWordsChange={handleWordsChange}
        onManageLists={handleManageLists}
        manageListsLabel={
          <FormattedMessage id="wordpanel.link.addRemove" defaultMessage="Add/Remove Lists" />
        }
        className="h-full min-h-0"
      />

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
                className="flex-1 w-full max-w-2xl flex flex-col items-center justify-center text-center gap-8"
              >
                <div className="w-24 h-24 rounded-[2rem] bg-primary/10 text-primary flex items-center justify-center">
                  <Flame size={48} strokeWidth={2.5} aria-hidden="true" />
                </div>

                <div className="space-y-3">
                  <h2 className="text-4xl md:text-6xl font-black text-text tracking-tight">
                    <FormattedMessage id="hotseat.ready.title" defaultMessage="Hot Seat" />
                  </h2>
                  <p className="text-base md:text-xl font-bold text-text/60">
                    <FormattedMessage
                      id="hotseat.ready.subtitle"
                      defaultMessage="One student faces away. The class gives clues!"
                    />
                  </p>
                </div>

                <button
                  onClick={handleToggleWordPanelFromHeader}
                  className="px-6 py-4 bg-surface-muted border-2 border-border hover:border-primary/40 rounded-2xl flex items-center gap-3 transition-all active:scale-95"
                >
                  <BookOpen size={20} className="text-primary" aria-hidden="true" />
                  <span className="font-black text-sm md:text-base text-text">
                    {currentList?.name || ''}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-black tabular-nums">
                    <FormattedMessage
                      id="hotseat.ready.wordCount"
                      defaultMessage="{n} words"
                      values={{ n: words.length }}
                    />
                  </span>
                </button>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {QUICK_DURATIONS.map((opt) => {
                    const isActive = duration === opt.value;
                    return (
                      <button
                        key={opt.value}
                        onClick={() => {
                          setDuration(opt.value);
                          audioEngine.playTick(settings.soundTheme);
                        }}
                        className={`px-4 py-2.5 rounded-xl text-sm font-black border-2 transition-all active:scale-95 ${
                          isActive
                            ? 'bg-primary text-white border-primary'
                            : 'bg-surface text-text/70 border-border hover:border-primary/30'
                        }`}
                      >
                        {opt.value === 0 ? (
                          <FormattedMessage id="hotseat.duration.off" defaultMessage="Off" />
                        ) : (
                          opt.label
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={startRound}
                  className="w-full max-w-sm py-6 bg-primary text-white rounded-[2rem] text-2xl md:text-3xl font-black uppercase tracking-wider flex items-center justify-center gap-3 hover:bg-primary/90 transition-all active:scale-95"
                >
                  <Play size={30} fill="currentColor" aria-hidden="true" />
                  {words.length === 0 ? (
                    <FormattedMessage id="hotseat.ready.addWords" defaultMessage="Add Words" />
                  ) : (
                    <FormattedMessage id="hotseat.action.start" defaultMessage="Start" />
                  )}
                </button>
              </motion.div>
            )}

            {phase === 'playing' && (
              <motion.div
                key="playing"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="flex-1 w-full flex flex-col justify-between gap-6 min-h-0"
              >
                {/* Top Status Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-3">
                    {duration > 0 && (
                      <button
                        onClick={() => {
                          setIsPaused((prev) => !prev);
                          audioEngine.playTick(settings.soundTheme);
                        }}
                        className={`px-5 py-3 rounded-2xl border-2 flex items-center gap-2.5 font-black text-2xl tabular-nums transition-all active:scale-95 ${
                          timeLeft <= 10
                            ? 'bg-caution-bg text-caution border-caution/40'
                            : 'bg-surface-muted text-text border-border'
                        }`}
                        aria-label={intl.formatMessage({
                          id: isPaused ? 'hotseat.action.resume' : 'hotseat.action.pause',
                          defaultMessage: isPaused ? 'Resume' : 'Pause',
                        })}
                      >
                        <Clock size={22} aria-hidden="true" />
                        <span>{timeLeft}s</span>
                        {isPaused ? (
                          <Play size={18} fill="currentColor" aria-hidden="true" />
                        ) : (
                          <Pause size={18} fill="currentColor" aria-hidden="true" />
                        )}
                      </button>
                    )}

                    <div className="px-5 py-3 rounded-2xl bg-success-bg border-2 border-success-border text-success font-black text-2xl tabular-nums flex items-center gap-2">
                      <Check size={22} strokeWidth={3} aria-hidden="true" />
                      <span>{guessedWords.length}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setIsWordHidden((prev) => !prev);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      className="px-4 py-3 rounded-2xl bg-surface border-2 border-border text-text/70 hover:text-primary hover:border-primary/30 font-black text-sm uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95"
                    >
                      {isWordHidden ? (
                        <Eye size={20} aria-hidden="true" />
                      ) : (
                        <EyeOff size={20} aria-hidden="true" />
                      )}
                      <span>
                        {isWordHidden ? (
                          <FormattedMessage id="hotseat.action.show" defaultMessage="Show" />
                        ) : (
                          <FormattedMessage id="hotseat.action.hide" defaultMessage="Hide" />
                        )}
                      </span>
                    </button>

                    <button
                      onClick={handleEndRound}
                      className="px-4 py-3 rounded-2xl bg-surface border-2 border-border text-text/70 hover:text-caution hover:border-caution/40 font-black text-sm uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95"
                    >
                      <Square size={18} fill="currentColor" aria-hidden="true" />
                      <FormattedMessage id="hotseat.action.finish" defaultMessage="Finish" />
                    </button>
                  </div>
                </div>

                {/* Main Word Stage */}
                <div className="flex-1 flex items-center justify-center min-h-0 w-full">
                  <AnimatePresence mode="wait">
                    {isWordHidden ? (
                      <motion.button
                        key="hidden-card"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        onClick={() => {
                          setIsWordHidden(false);
                          audioEngine.playTick(settings.soundTheme);
                        }}
                        className="w-full max-w-3xl min-h-[240px] md:min-h-[320px] px-8 py-12 rounded-[2.5rem] bg-surface-muted border-4 border-dashed border-border flex flex-col items-center justify-center gap-4 text-text/60 hover:border-primary/40 hover:text-primary transition-all active:scale-[0.99]"
                      >
                        <Eye size={48} strokeWidth={2.5} aria-hidden="true" />
                        <span className="text-2xl md:text-4xl font-black uppercase tracking-wide">
                          <FormattedMessage
                            id="hotseat.playing.tapToShow"
                            defaultMessage="Tap to show word"
                          />
                        </span>
                      </motion.button>
                    ) : (
                      <motion.div
                        key={currentWord}
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.92 }}
                        className="w-full max-w-4xl min-h-[240px] md:min-h-[320px] px-8 py-12 rounded-[2.5rem] bg-surface border-4 border-border flex items-center justify-center text-center"
                      >
                        <span
                          className={`${wordTextSizeClass} font-black text-text tracking-tight break-words leading-tight select-none`}
                        >
                          {currentWord}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4 md:gap-6 w-full max-w-3xl mx-auto shrink-0">
                  <button
                    onClick={handleSkip}
                    className="py-6 md:py-8 rounded-[2rem] bg-surface border-4 border-border text-text/80 hover:border-primary/30 text-xl md:text-3xl font-black uppercase tracking-wider flex items-center justify-center gap-3 transition-all active:scale-95"
                  >
                    <SkipForward size={28} strokeWidth={2.5} aria-hidden="true" />
                    <FormattedMessage id="hotseat.action.skip" defaultMessage="Skip" />
                  </button>

                  <button
                    onClick={handleGotIt}
                    className="py-6 md:py-8 rounded-[2rem] bg-success text-white border-4 border-success-border text-xl md:text-3xl font-black uppercase tracking-wider flex items-center justify-center gap-3 hover:opacity-95 transition-all active:scale-95"
                  >
                    <Check size={32} strokeWidth={3} aria-hidden="true" />
                    <FormattedMessage id="hotseat.action.gotIt" defaultMessage="Got It!" />
                  </button>
                </div>
              </motion.div>
            )}

            {phase === 'summary' && (
              <motion.div
                key="summary"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex-1 w-full max-w-3xl flex flex-col items-center justify-center gap-6 min-h-0 text-center"
              >
                <div className="w-24 h-24 rounded-[2rem] bg-warning-bg text-warning flex items-center justify-center shrink-0">
                  <Trophy size={48} strokeWidth={2.5} aria-hidden="true" />
                </div>

                <div className="space-y-2 shrink-0">
                  <h2 className="text-4xl md:text-6xl font-black text-text tracking-tight">
                    <FormattedMessage id="hotseat.summary.title" defaultMessage="Time's Up!" />
                  </h2>
                  <p className="text-2xl md:text-4xl font-black text-primary tabular-nums">
                    <FormattedMessage
                      id="hotseat.summary.score"
                      defaultMessage="{n} guessed"
                      values={{ n: guessedWords.length }}
                    />
                  </p>
                </div>

                {(guessedWords.length > 0 || skippedWords.length > 0) && (
                  <div className="w-full max-h-[220px] overflow-y-auto custom-scrollbar p-4 rounded-[2rem] bg-surface-muted border-2 border-border flex flex-wrap justify-center gap-2.5">
                    {guessedWords.map((word, idx) => (
                      <span
                        key={`g-${idx}-${word}`}
                        className="px-4 py-2 rounded-xl bg-success-bg border-2 border-success-border text-success font-black text-sm md:text-base flex items-center gap-1.5"
                      >
                        <Check size={16} strokeWidth={3} aria-hidden="true" />
                        {word}
                      </span>
                    ))}
                    {skippedWords.map((word, idx) => (
                      <span
                        key={`s-${idx}-${word}`}
                        className="px-4 py-2 rounded-xl bg-surface border-2 border-border text-text/50 font-bold text-sm md:text-base flex items-center gap-1.5"
                      >
                        <SkipForward size={14} aria-hidden="true" />
                        {word}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  onClick={startRound}
                  className="w-full max-w-sm py-5 bg-primary text-white rounded-[2rem] text-xl md:text-2xl font-black uppercase tracking-wider flex items-center justify-center gap-3 hover:bg-primary/90 transition-all active:scale-95 shrink-0"
                >
                  <RotateCcw size={24} strokeWidth={2.5} aria-hidden="true" />
                  <FormattedMessage id="hotseat.action.playAgain" defaultMessage="Play Again" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToolPanel>
    </div>
  );
};

// Static content
const DURATION_OPTIONS = [
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 90, label: '90s' },
  { value: 120, label: '120s' },
  { value: 0, label: 'Off' },
] as const;

const QUICK_DURATIONS = [
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 90, label: '90s' },
  { value: 0, label: 'Off' },
] as const;

const HELP_CONTENT = (
  <HelpSteps
    titleId="hotseat.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'hotseat.help.step1',
        defaultMessage: 'Pick a word list and a timer.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'hotseat.help.step2',
        defaultMessage: 'One student sits facing away from the screen.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'hotseat.help.step3',
        defaultMessage: 'The class gives clues without saying the word.',
        badgeClassName: 'bg-success-bg text-success',
      },
      {
        id: 'hotseat.help.step4',
        defaultMessage: 'Tap Got It! for each right answer or Skip to move on.',
        badgeClassName: 'bg-caution-bg text-caution',
      },
    ]}
  />
);

// Types
type GamePhase = 'ready' | 'playing' | 'summary';
