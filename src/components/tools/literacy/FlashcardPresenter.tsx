import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { motion } from 'framer-motion';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  HelpSteps,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
  WordPanel,
} from '@shared';
import { useIsMobile, useLocalStorage, useWordLists } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, shuffle, speak } from '@utils';
import {
  DEFAULT_FLASHCARD_SETTINGS,
  STARTER_DECKS,
  buildDeck,
  formatCardText,
  getAdaptiveFontClass,
  getLetterBreakdown,
} from './FlashcardPresenter/cards';
import type {
  CardMode,
  FlashcardItem,
  FlashcardSettings,
  StarterDeckSpec,
  TextCase,
} from './FlashcardPresenter/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="flashcards.help.title"
    titleDefault="How to Use Flashcard Presenter"
    steps={[
      {
        id: 'flashcards.help.step1',
        defaultMessage: 'Click <b>Word Lists</b> to pick a list or add your own cards.',
      },
      {
        id: 'flashcards.help.step2',
        defaultMessage: 'Listen to the word, then tap the <b>card</b> or press <b>Space</b> to flip and see it.',
      },
      {
        id: 'flashcards.help.step3',
        defaultMessage: 'Use <b>Prev</b>, <b>Next</b>, <b>Shuffle</b>, or <b>Play</b> to move through the deck.',
      },
      {
        id: 'flashcards.help.step4',
        defaultMessage: 'Open <b>Settings</b> for starter decks, text case, speed, and voice.',
      },
    ]}
  />
);

const STARTER_LABELS: Record<string, { id: string; defaultMessage: string }> = {
  'flashcards-sight-words': {
    id: 'flashcards.starter.sight_words',
    defaultMessage: 'Sight Words',
  },
  'flashcards-times-tables': {
    id: 'flashcards.starter.times_tables',
    defaultMessage: 'Times Tables',
  },
  'flashcards-opposites': {
    id: 'flashcards.starter.opposites',
    defaultMessage: 'Opposites',
  },
};

export const FlashcardPresenter: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const {
    lists,
    setLists,
    selectedListId,
    setSelectedListId,
    currentList,
    words,
    handleWordsChange,
    handleManageLists,
  } = useWordLists({ selectedListStorageKey: 'flashcards_selected_list_id' });

  const [prefs, setPrefs] = useLocalStorage<FlashcardSettings>(
    'flashcards_settings',
    DEFAULT_FLASHCARD_SETTINGS
  );
  const [isWordPanelOpen, setIsWordPanelOpen] = useState(false);
  const [deck, setDeck] = useState<FlashcardItem[]>(() =>
    buildDeck(words, { swapSides: prefs.swapSides })
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  const wordsSignature = useMemo(() => words.join('\n'), [words]);

  useEffect(() => {
    setDeck(buildDeck(words, { swapSides: prefs.swapSides }));
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsFinished(false);
    setIsPlaying(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordsSignature, prefs.swapSides]);

  const activeCard = deck[currentIndex] ?? null;

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const goNext = useCallback(() => {
    if (deck.length === 0) return;
    setCurrentIndex((prev) => {
      if (prev + 1 >= deck.length) {
        if (prefs.loopDeck) {
          setIsFlipped(false);
          setIsFinished(false);
          audioEngine.playTick(settings.soundTheme);
          return 0;
        }
        setIsFinished(true);
        setIsPlaying(false);
        audioEngine.playSuccess(settings.soundTheme);
        return prev;
      }
      setIsFlipped(false);
      audioEngine.playTick(settings.soundTheme);
      return prev + 1;
    });
  }, [deck.length, prefs.loopDeck, settings.soundTheme]);

  const goPrev = useCallback(() => {
    if (deck.length === 0) return;
    if (isFinished) {
      setIsFinished(false);
      setIsFlipped(false);
      setCurrentIndex(deck.length - 1);
      audioEngine.playTick(settings.soundTheme);
      return;
    }
    setCurrentIndex((prev) => {
      if (prev === 0) {
        if (prefs.loopDeck) {
          setIsFlipped(false);
          audioEngine.playTick(settings.soundTheme);
          return deck.length - 1;
        }
        return 0;
      }
      setIsFlipped(false);
      audioEngine.playTick(settings.soundTheme);
      return prev - 1;
    });
  }, [deck.length, isFinished, prefs.loopDeck, settings.soundTheme]);

  const handleCardTap = useCallback(() => {
    if (!activeCard || isFinished) return;
    if (prefs.mode === 'flash') {
      goNext();
      return;
    }
    setIsFlipped((prev) => !prev);
    audioEngine.playTick(settings.soundTheme);
  }, [activeCard, isFinished, prefs.mode, goNext, settings.soundTheme]);

  const handleShuffleDeck = useCallback(() => {
    if (deck.length === 0) return;
    setDeck((prev) => shuffle(prev));
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsFinished(false);
    setIsPlaying(false);
    audioEngine.playTick(settings.soundTheme);
  }, [deck.length, settings.soundTheme]);

  const handleSpeakCurrent = useCallback(() => {
    if (!activeCard || isFinished) return;
    const textToSpeak =
      isFlipped && activeCard.back ? activeCard.back : activeCard.front;
    speak(textToSpeak);
  }, [activeCard, isFinished, isFlipped]);

  const handleReset = useCallback(() => {
    stopSpeech();
    setIsPlaying(false);
    setDeck(buildDeck(words, { swapSides: prefs.swapSides }));
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsFinished(false);
    audioEngine.playTick(settings.soundTheme);
  }, [stopSpeech, words, prefs.swapSides, settings.soundTheme]);

  const setIsConfigOpenRef = useRef<(val: boolean) => void>(() => {});

  const handleToggleWordPanel = useCallback(() => {
    setIsWordPanelOpen((prev) => {
      const next = !prev;
      if (next) setIsConfigOpenRef.current(false);
      return next;
    });
  }, []);

  const headerActions = useMemo(
    () => (
      <button
        type="button"
        onClick={handleToggleWordPanel}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 transition-all active:scale-95 ${
          isWordPanelOpen
            ? 'bg-primary text-white border-primary'
            : 'bg-surface text-text/80 border-border hover:border-primary/40'
        }`}
      >
        <BookOpen size={14} />
        <FormattedMessage
          id="flashcards.action.words"
          defaultMessage="Word Lists"
        />
      </button>
    ),
    [isWordPanelOpen, handleToggleWordPanel]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpenRef.current = setIsConfigOpen;
  }, [setIsConfigOpen]);

  useEffect(() => {
    if (isConfigOpen) {
      setIsWordPanelOpen(false);
    }
  }, [isConfigOpen]);

  useEffect(() => {
    if (!isPlaying || isFinished || deck.length === 0) return;
    const timer = window.setInterval(() => {
      if (prefs.mode === 'flip' && !isFlipped) {
        setIsFlipped(true);
        audioEngine.playTick(settings.soundTheme);
      } else {
        goNext();
      }
    }, prefs.intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [
    isPlaying,
    isFinished,
    deck.length,
    prefs.mode,
    prefs.intervalSeconds,
    isFlipped,
    goNext,
    settings.soundTheme,
  ]);

  useEffect(() => {
    if (!prefs.autoSpeak || isFinished || !activeCard) return;
    if (isFlipped && activeCard.back === null) return;
    const textToSpeak =
      isFlipped && activeCard.back ? activeCard.back : activeCard.front;
    speak(textToSpeak);
  }, [prefs.autoSpeak, isFinished, activeCard, isFlipped]);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        handleCardTap();
      } else if (e.key === 's' || e.key === 'S') {
        handleSpeakCurrent();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev, handleCardTap, handleSpeakCurrent]);

  const handleLoadStarterDeck = (starter: StarterDeckSpec) => {
    const exists = lists.some((l) => l.id === starter.id);
    if (!exists) {
      setLists((prev) => [
        ...prev,
        { id: starter.id, name: starter.defaultName, words: [...starter.words] },
      ]);
    }
    setSelectedListId(starter.id);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRestartDeck = (withShuffle: boolean) => {
    setDeck(
      buildDeck(words, { shuffled: withShuffle, swapSides: prefs.swapSides })
    );
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsFinished(false);
    setIsPlaying(false);
    audioEngine.playTick(settings.soundTheme);
  };

  const frontText = activeCard
    ? formatCardText(activeCard.front, prefs.textCase)
    : '';
  const backText =
    activeCard && activeCard.back
      ? formatCardText(activeCard.back, prefs.textCase)
      : '';
  const letterTiles =
    activeCard && activeCard.back === null
      ? getLetterBreakdown(frontText)
      : [];
  const isSingleWordFlip = Boolean(
    activeCard && prefs.mode === 'flip' && activeCard.back === null
  );

  const progressPct =
    deck.length > 0
      ? isFinished
        ? 100
        : Math.round(((currentIndex + 1) / deck.length) * 100)
      : 0;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'flashcards.settings.title',
          defaultMessage: 'Settings',
        })}
      >
        <div className="space-y-6">
          {/* Card Mode */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage
                id="flashcards.settings.mode"
                defaultMessage="Card Mode"
              />
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['flip', 'flash'] as CardMode[]).map((mode) => {
                const active = prefs.mode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setPrefs((p) => ({ ...p, mode }));
                      setIsFlipped(false);
                    }}
                    className={`py-2.5 px-3 rounded-xl border-2 text-xs font-black uppercase tracking-wider transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/80 border-border hover:border-primary/40'
                    }`}
                  >
                    {mode === 'flip' ? (
                      <FormattedMessage
                        id="flashcards.mode.flip"
                        defaultMessage="Flip"
                      />
                    ) : (
                      <FormattedMessage
                        id="flashcards.mode.flash"
                        defaultMessage="Flash"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Text Case */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage
                id="flashcards.settings.case"
                defaultMessage="Text Case"
              />
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['original', 'lower', 'upper'] as TextCase[]).map((tc) => {
                const active = prefs.textCase === tc;
                return (
                  <button
                    key={tc}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, textCase: tc }))}
                    className={`py-2 px-2 rounded-xl border-2 text-xs font-black transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/80 border-border hover:border-primary/40'
                    }`}
                  >
                    {tc === 'original' ? (
                      <FormattedMessage
                        id="flashcards.case.original"
                        defaultMessage="Aa"
                      />
                    ) : tc === 'lower' ? (
                      <FormattedMessage
                        id="flashcards.case.lower"
                        defaultMessage="aa"
                      />
                    ) : (
                      <FormattedMessage
                        id="flashcards.case.upper"
                        defaultMessage="AA"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Speed Slider */}
          <RangeSlider
            label={
              <FormattedMessage
                id="flashcards.settings.speed"
                defaultMessage="Auto Speed"
              />
            }
            value={prefs.intervalSeconds}
            min={2}
            max={15}
            step={1}
            displayValue={`${prefs.intervalSeconds}s`}
            onChange={(val) =>
              setPrefs((p) => ({ ...p, intervalSeconds: val }))
            }
          />

          {/* Toggles */}
          <div className="space-y-3">
            <SettingsToggle
              label={
                <FormattedMessage
                  id="flashcards.settings.autospeak"
                  defaultMessage="Read Aloud"
                />
              }
              isOn={prefs.autoSpeak}
              onToggle={() =>
                setPrefs((p) => ({ ...p, autoSpeak: !p.autoSpeak }))
              }
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="flashcards.settings.swap"
                  defaultMessage="Swap Front & Back"
                />
              }
              isOn={prefs.swapSides}
              onToggle={() =>
                setPrefs((p) => ({ ...p, swapSides: !p.swapSides }))
              }
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="flashcards.settings.loop"
                  defaultMessage="Loop Deck"
                />
              }
              isOn={prefs.loopDeck}
              onToggle={() =>
                setPrefs((p) => ({ ...p, loopDeck: !p.loopDeck }))
              }
            />
          </div>

          {/* Starter Decks */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage
                id="flashcards.settings.starters"
                defaultMessage="Starter Decks"
              />
            </span>
            <div className="grid grid-cols-1 gap-2">
              {STARTER_DECKS.map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  onClick={() => handleLoadStarterDeck(starter)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-border bg-surface text-xs font-bold text-text hover:border-primary/40 transition-all"
                >
                  <Sparkles size={14} className="text-primary shrink-0" />
                  <FormattedMessage {...STARTER_LABELS[starter.id]} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsPanel>

      <WordPanel
        isOpen={isWordPanelOpen}
        onClose={() => setIsWordPanelOpen(false)}
        selectedListId={selectedListId}
        onListChange={setSelectedListId}
        lists={lists}
        onWordsChange={handleWordsChange}
        onManageLists={handleManageLists}
      >
        <p className="text-xs font-bold text-text/60 px-1">
          <FormattedMessage
            id="flashcards.card.format_tip"
            defaultMessage='Use "front | back" for two-sided cards.'
          />
        </p>
      </WordPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1140}
        padding={isMobile ? 12 : 24}
        className="p-4 sm:p-6 bg-surface text-text border-border"
      >
        <div className="w-full h-full flex flex-col gap-4 min-h-0">
          {/* Top Progress & Deck Header */}
          <div className="flex flex-col gap-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full bg-surface-muted border border-border text-xs font-black text-text/80 truncate max-w-[60%]">
                {currentList?.name ?? 'Deck'}
              </span>
              <span
                data-testid="flashcard-counter"
                className="text-xs font-black text-text/60 tabular-nums"
              >
                {deck.length > 0 ? (
                  <FormattedMessage
                    id="flashcards.card.counter"
                    defaultMessage="Card {current} of {total}"
                    values={{
                      current: isFinished ? deck.length : currentIndex + 1,
                      total: deck.length,
                    }}
                  />
                ) : (
                  '0 / 0'
                )}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-200 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Center Card Stage */}
          <div className="flex-1 min-h-0 flex items-center justify-center w-full">
            {deck.length === 0 ? (
              <div className="w-full max-w-lg rounded-3xl border-2 border-dashed border-border bg-surface-muted p-8 text-center flex flex-col items-center gap-4">
                <BookOpen size={40} className="text-text/35" />
                <p className="text-sm sm:text-base font-bold text-text/70">
                  <FormattedMessage
                    id="flashcards.card.empty_hint"
                    defaultMessage="This word list is empty. Open Word Lists to add cards."
                  />
                </p>
                <button
                  type="button"
                  onClick={() => setIsWordPanelOpen(true)}
                  className="px-5 py-2.5 rounded-2xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                >
                  <FormattedMessage
                    id="flashcards.action.open_lists"
                    defaultMessage="Open Word Lists"
                  />
                </button>
              </div>
            ) : isFinished ? (
              <div
                data-testid="flashcard-done"
                className="w-full max-w-xl rounded-3xl border-4 border-border bg-surface-muted p-8 sm:p-10 text-center flex flex-col items-center gap-5"
              >
                <Sparkles size={44} className="text-primary" />
                <div className="space-y-1.5">
                  <h2 className="text-2xl sm:text-3xl font-black text-text">
                    <FormattedMessage
                      id="flashcards.card.done_title"
                      defaultMessage="Great Job!"
                    />
                  </h2>
                  <p className="text-sm font-bold text-text/65">
                    <FormattedMessage
                      id="flashcards.card.done_subtitle"
                      defaultMessage="You finished all {count} cards."
                      values={{ count: deck.length }}
                    />
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleRestartDeck(false)}
                    className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    <RotateCcw size={16} />
                    <FormattedMessage
                      id="flashcards.action.play_again"
                      defaultMessage="Play Again"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRestartDeck(true)}
                    className="flex items-center gap-2 px-5 py-3 rounded-2xl border-2 border-border bg-surface text-text text-xs font-black uppercase tracking-wider hover:border-primary/40 transition-all active:scale-95"
                  >
                    <Shuffle size={16} />
                    <FormattedMessage
                      id="flashcards.action.shuffle_play"
                      defaultMessage="Shuffle & Play"
                    />
                  </button>
                </div>
              </div>
            ) : (
              activeCard && (
                <div
                  className="w-full max-w-2xl"
                  style={{ perspective: 1200 }}
                >
                  {prefs.mode === 'flash' ? (
                    <motion.div
                      key={`flash-${currentIndex}-${activeCard.id}`}
                        data-testid="flashcard-stage"
                        data-flipped="false"
                        onClick={handleCardTap}
                        initial={{ opacity: 0, scale: 0.96, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: -10 }}
                        transition={{ duration: 0.2 }}
                        className="w-full min-h-[260px] sm:min-h-[340px] rounded-3xl border-4 border-border bg-surface-muted hover:border-primary/50 p-6 sm:p-10 flex flex-col items-center justify-between cursor-pointer select-none transition-colors"
                      >
                        <div className="w-full flex items-center justify-between gap-2">
                          <span className="px-3 py-1 rounded-full bg-surface border border-border text-[10px] font-black uppercase tracking-widest text-text/60">
                            <FormattedMessage
                              id="flashcards.card.word"
                              defaultMessage="Word"
                            />
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSpeakCurrent();
                            }}
                            aria-label={intl.formatMessage({
                              id: 'flashcards.action.speak',
                              defaultMessage: 'Listen',
                            })}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border-2 border-border text-xs font-black text-text/80 hover:border-primary/40 hover:text-primary transition-colors"
                          >
                            <Volume2 size={15} />
                            <FormattedMessage
                              id="flashcards.action.speak"
                              defaultMessage="Listen"
                            />
                          </button>
                        </div>

                        <div className="flex-1 flex flex-col items-center justify-center py-6 w-full text-center">
                          <span
                            data-testid="flashcard-front-text"
                            className={`font-black text-text leading-tight break-words max-w-full ${getAdaptiveFontClass(
                              frontText
                            )}`}
                          >
                            {frontText}
                          </span>
                        </div>

                        <span className="text-xs font-bold text-text/45">
                          <FormattedMessage
                            id="flashcards.card.tap_next"
                            defaultMessage="Tap for next card"
                          />
                        </span>
                      </motion.div>
                  ) : (
                    <motion.div
                      key={`flip-${currentIndex}-${activeCard.id}`}
                      data-testid="flashcard-stage"
                      data-flipped={isFlipped ? 'true' : 'false'}
                      onClick={handleCardTap}
                      initial={{ rotateY: 0, opacity: 0, scale: 0.96 }}
                      animate={{
                        rotateY: isFlipped ? 180 : 0,
                        opacity: 1,
                        scale: 1,
                      }}
                      transition={{
                        rotateY: {
                          type: 'spring',
                          stiffness: 260,
                          damping: 22,
                          mass: 0.9,
                        },
                        opacity: { duration: 0.18 },
                        scale: { duration: 0.2 },
                      }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className="w-full grid grid-cols-1 grid-rows-1 cursor-pointer select-none"
                    >
                        {/* Front Face */}
                        <div
                          data-testid="flashcard-front-face"
                          aria-hidden={isFlipped}
                          style={{
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                          }}
                          className={`col-start-1 row-start-1 w-full min-h-[260px] sm:min-h-[340px] rounded-3xl border-4 border-border bg-surface-muted hover:border-primary/50 p-6 sm:p-10 flex flex-col items-center justify-between transition-colors ${
                            isFlipped ? 'pointer-events-none' : ''
                          }`}
                        >
                          <div className="w-full flex items-center justify-between gap-2">
                            <span className="px-3 py-1 rounded-full bg-surface border border-border text-[10px] font-black uppercase tracking-widest text-text/60">
                              <FormattedMessage
                                id="flashcards.card.front"
                                defaultMessage="Front"
                              />
                            </span>
                            {!isSingleWordFlip && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSpeakCurrent();
                                }}
                                aria-label={intl.formatMessage({
                                  id: 'flashcards.action.speak',
                                  defaultMessage: 'Listen',
                                })}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border-2 border-border text-xs font-black text-text/80 hover:border-primary/40 hover:text-primary transition-colors"
                              >
                                <Volume2 size={15} />
                                <FormattedMessage
                                  id="flashcards.action.speak"
                                  defaultMessage="Listen"
                                />
                              </button>
                            )}
                          </div>

                          <div className="flex-1 flex flex-col items-center justify-center py-6 w-full text-center">
                            {isSingleWordFlip ? (
                              <div className="flex flex-col items-center gap-4">
                                <button
                                  type="button"
                                  data-testid="flashcard-front-play"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSpeakCurrent();
                                  }}
                                  aria-label={intl.formatMessage({
                                    id: 'flashcards.action.speak',
                                    defaultMessage: 'Listen',
                                  })}
                                  className="w-28 h-28 sm:w-36 sm:h-36 rounded-full bg-primary text-white border-4 border-surface flex flex-col items-center justify-center gap-1.5 hover:bg-primary/90 active:scale-95 transition-transform"
                                >
                                  <Volume2 size={44} strokeWidth={2.5} />
                                  <span className="text-xs font-black uppercase tracking-widest">
                                    <FormattedMessage
                                      id="flashcards.action.speak"
                                      defaultMessage="Listen"
                                    />
                                  </span>
                                </button>
                                <span className="text-xs font-bold text-text/55">
                                  <FormattedMessage
                                    id="flashcards.card.listen_hint"
                                    defaultMessage="Listen, then flip to check"
                                  />
                                </span>
                              </div>
                            ) : (
                              <span
                                data-testid="flashcard-front-text"
                                className={`font-black text-text leading-tight break-words max-w-full ${getAdaptiveFontClass(
                                  frontText
                                )}`}
                              >
                                {frontText}
                              </span>
                            )}
                          </div>

                          <span className="text-xs font-bold text-text/45">
                            <FormattedMessage
                              id="flashcards.card.tap_flip"
                              defaultMessage="Tap card to flip"
                            />
                          </span>
                        </div>

                        {/* Back Face */}
                        <div
                          data-testid="flashcard-back-face"
                          aria-hidden={!isFlipped}
                          style={{
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                            transform: 'rotateY(180deg)',
                          }}
                          className={`col-start-1 row-start-1 w-full min-h-[260px] sm:min-h-[340px] rounded-3xl border-4 border-primary bg-primary/5 p-6 sm:p-10 flex flex-col items-center justify-between ${
                            !isFlipped ? 'pointer-events-none' : ''
                          }`}
                        >
                          <div className="w-full flex items-center justify-between gap-2">
                            <span className="px-3 py-1 rounded-full bg-surface border border-border text-[10px] font-black uppercase tracking-widest text-text/60">
                              <FormattedMessage
                                id="flashcards.card.back"
                                defaultMessage="Back"
                              />
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSpeakCurrent();
                              }}
                              aria-label={intl.formatMessage({
                                id: 'flashcards.action.speak',
                                defaultMessage: 'Listen',
                              })}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border-2 border-border text-xs font-black text-text/80 hover:border-primary/40 hover:text-primary transition-colors"
                            >
                              <Volume2 size={15} />
                              <FormattedMessage
                                id="flashcards.action.speak"
                                defaultMessage="Listen"
                              />
                            </button>
                          </div>

                          <div className="flex-1 flex flex-col items-center justify-center py-6 w-full text-center">
                            {activeCard.back !== null ? (
                              <span
                                data-testid="flashcard-back-text"
                                className={`font-black text-primary leading-tight break-words max-w-full ${getAdaptiveFontClass(
                                  backText
                                )}`}
                              >
                                {backText}
                              </span>
                            ) : (
                              <div className="flex flex-col items-center gap-5 w-full">
                                <span
                                  data-testid="flashcard-back-word"
                                  className={`font-black text-primary leading-tight break-words max-w-full ${getAdaptiveFontClass(
                                    frontText
                                  )}`}
                                >
                                  {frontText}
                                </span>
                                <div
                                  data-testid="flashcard-letter-breakdown"
                                  className="flex flex-col items-center gap-3"
                                >
                                  <div className="flex flex-wrap items-center justify-center gap-2">
                                    {letterTiles.map((ch, idx) => (
                                      <span
                                        key={`${ch}-${idx}`}
                                        className="min-w-[40px] h-11 sm:min-w-[48px] sm:h-12 px-2 rounded-2xl bg-surface border-2 border-primary/40 flex items-center justify-center text-xl sm:text-2xl font-black text-primary"
                                      >
                                        {ch}
                                      </span>
                                    ))}
                                  </div>
                                  <span className="px-3 py-1 rounded-full bg-surface border border-border text-xs font-bold text-text/70">
                                    <FormattedMessage
                                      id="flashcards.card.letters"
                                      defaultMessage="{count} letters"
                                      values={{ count: letterTiles.length }}
                                    />
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          <span className="text-xs font-bold text-text/45">
                            <FormattedMessage
                              id="flashcards.card.tap_flip"
                              defaultMessage="Tap card to flip"
                            />
                          </span>
                        </div>
                      </motion.div>
                    )}
                </div>
              )
            )}
          </div>

          {/* Bottom Presenter Controls */}
          {deck.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={goPrev}
                disabled={!prefs.loopDeck && !isFinished && currentIndex === 0}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black uppercase tracking-wider text-text disabled:opacity-35 hover:border-primary/40 transition-all active:scale-95"
              >
                <ChevronLeft size={16} />
                <FormattedMessage
                  id="flashcards.action.prev"
                  defaultMessage="Prev"
                />
              </button>

              {prefs.mode === 'flip' && !isFinished && (
                <button
                  type="button"
                  onClick={handleCardTap}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border-2 border-primary bg-primary/10 text-xs font-black uppercase tracking-wider text-primary transition-all active:scale-95"
                >
                  <RotateCw size={15} />
                  <FormattedMessage
                    id="flashcards.action.flip"
                    defaultMessage="Flip"
                  />
                </button>
              )}

              {!isFinished && (
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border-2 text-xs font-black uppercase tracking-wider transition-all active:scale-95 ${
                    isPlaying
                      ? 'bg-warning-bg text-warning border-warning-border'
                      : 'bg-success-bg text-success border-success-border'
                  }`}
                >
                  {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                  {isPlaying ? (
                    <FormattedMessage
                      id="flashcards.action.pause"
                      defaultMessage="Pause"
                    />
                  ) : (
                    <FormattedMessage
                      id="flashcards.action.play"
                      defaultMessage="Play"
                    />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={goNext}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-primary text-white text-xs font-black uppercase tracking-wider transition-all active:scale-95"
              >
                <FormattedMessage
                  id="flashcards.action.next"
                  defaultMessage="Next"
                />
                <ChevronRight size={16} />
              </button>

              <button
                type="button"
                onClick={handleShuffleDeck}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 transition-all active:scale-95"
              >
                <Shuffle size={15} />
                <FormattedMessage
                  id="flashcards.action.shuffle"
                  defaultMessage="Shuffle"
                />
              </button>
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  );
};
