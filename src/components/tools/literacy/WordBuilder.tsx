import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, Reorder } from 'framer-motion';
import confetti from 'canvas-confetti';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  Volume2,
  AudioLines,
  Square,
  Delete,
  BookmarkPlus,
  X,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Eye,
  EyeOff,
  MoveHorizontal,
  Trash2,
} from 'lucide-react';
import { audioEngine } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import {
  ToolShell,
  ToolCard,
  ChallengeBar,
  WordPanel,
  HelpSteps,
  SettingsSection,
  SettingsToggle,
  SegmentedControl,
} from '@shared';
import { useIsMobile, useLocalStorage, useWordLists } from '@hooks';
import {
  ALL_GROUP_IDS,
  DEFAULT_PHONICS_LISTS,
  DEFAULT_WORDBUILDER_SETTINGS,
  PHONICS_GROUPS,
  TILES_BY_CHAR,
  formatTileChar,
  getBankTileClasses,
  getBoardTileClasses,
  segmentWordToTiles,
} from './WordBuilder/phonicsData';
import type {
  LetterCase,
  PhonicsCategory,
  PhonicsGroupId,
  PhonicsTile,
  PlacedTile,
  PlaybackSpeed,
  WordBuilderMode,
  WordBuilderSettings,
} from './WordBuilder/phonicsData';
import { usePhonicsAudio } from './WordBuilder/usePhonicsAudio';

// Exported component
export const WordBuilder = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [wbSettings, setWbSettings] = useLocalStorage<WordBuilderSettings>(
    'wordbuilder_settings',
    DEFAULT_WORDBUILDER_SETTINGS
  );

  const [mode, setMode] = useState<WordBuilderMode>('build');
  const [word, setWord] = useState<PlacedTile[]>([]);
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [activeGroup, setActiveGroup] = useState<PhonicsGroupId>('single');
  const [wordHistory, setWordHistory] = useState<string[]>([]);

  // Challenge mode state
  const {
    lists,
    selectedListId,
    setSelectedListId,
    words: challengeWords,
    handleWordsChange,
    handleManageLists,
  } = useWordLists({
    defaultLists: DEFAULT_PHONICS_LISTS,
    selectedListStorageKey: 'wordbuilder_selected_list_id',
  });
  const [isWordPanelOpen, setIsWordPanelOpen] = useState(false);
  const [challengeIndex, setChallengeIndex] = useState(0);
  const [solvedIndices, setSolvedIndices] = useState<number[]>([]);
  const [isHintVisible, setIsHintVisible] = useState(false);
  const [isWordPeeked, setIsWordPeeked] = useState(false);
  const [checkFeedback, setCheckFeedback] = useState<CheckFeedback>('idle');

  const nextIdRef = useRef(1);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sweepActiveRef = useRef(false);
  const lastSweptIdRef = useRef<number | null>(null);
  const isDraggingTileRef = useRef(false);

  const normalizedSettings = useMemo<WordBuilderSettings>(() => {
    const validGroups = wbSettings.visibleGroups.filter((g) => ALL_GROUP_IDS.includes(g));
    return {
      ...DEFAULT_WORDBUILDER_SETTINGS,
      ...wbSettings,
      visibleGroups: validGroups.length > 0 ? validGroups : ['single'],
    };
  }, [wbSettings]);

  const {
    speakingId,
    isSpeakingWord,
    isPlaying,
    stopAudio,
    playTileSound,
    speakWholeWord,
    soundOutTiles,
    blendTiles,
  } = usePhonicsAudio(normalizedSettings.playbackSpeed);

  // Keep mobile active group valid when groups are toggled in settings
  useEffect(() => {
    if (!normalizedSettings.visibleGroups.includes(activeGroup)) {
      setActiveGroup(normalizedSettings.visibleGroups[0]);
    }
  }, [activeGroup, normalizedSettings.visibleGroups]);

  const createPlacedTile = useCallback((tile: PhonicsTile): PlacedTile => {
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    return { ...tile, id };
  }, []);

  const safeChallengeIndex =
    challengeWords.length > 0 ? Math.min(challengeIndex, challengeWords.length - 1) : 0;
  const targetWord =
    mode === 'challenge' && challengeWords.length > 0 ? challengeWords[safeChallengeIndex] : '';
  const targetTiles = useMemo(
    () => (targetWord ? segmentWordToTiles(targetWord) : []),
    [targetWord]
  );

  const selectedTile = useMemo(
    () => word.find((t) => t.id === selectedTileId) ?? null,
    [word, selectedTileId]
  );

  const builtWordText = useMemo(() => word.map((t) => t.char).join(''), [word]);

  const saveWordToHistory = useCallback((text: string) => {
    const clean = text.trim().toLowerCase();
    if (clean.length < 2) return;
    setWordHistory((prev) => {
      if (prev[0] === clean) return prev;
      return [clean, ...prev.filter((w) => w !== clean)].slice(0, MAX_HISTORY_WORDS);
    });
  }, []);

  const clearBoard = useCallback(() => {
    stopAudio();
    setWord([]);
    setSelectedTileId(null);
    setCheckFeedback('idle');
    audioEngine.playTick(settings.soundTheme);
  }, [stopAudio, settings.soundTheme]);

  const applyBankTile = useCallback(
    (tile: PhonicsTile) => {
      setCheckFeedback('idle');
      audioEngine.playTick(settings.soundTheme);

      if (selectedTileId !== null) {
        const replacedId = selectedTileId;
        setWord((prev) =>
          prev.map((item) => (item.id === replacedId ? { ...tile, id: replacedId } : item))
        );
        setSelectedTileId(null);
        void playTileSound(tile, replacedId);
        return;
      }

      const placed = createPlacedTile(tile);
      setWord((prev) => [...prev, placed]);
      void playTileSound(tile, placed.id);
    },
    [selectedTileId, createPlacedTile, playTileSound, settings.soundTheme]
  );

  const removeTile = useCallback(
    (id: number) => {
      stopAudio();
      setCheckFeedback('idle');
      setWord((prev) => prev.filter((item) => item.id !== id));
      setSelectedTileId((prev) => (prev === id ? null : prev));
      audioEngine.playTick(settings.soundTheme);
    },
    [stopAudio, settings.soundTheme]
  );

  const removeSelectedOrLast = useCallback(() => {
    if (word.length === 0) return;
    stopAudio();
    setCheckFeedback('idle');
    if (selectedTileId !== null) {
      setWord((prev) => prev.filter((item) => item.id !== selectedTileId));
      setSelectedTileId(null);
    } else {
      setWord((prev) => prev.slice(0, -1));
    }
    audioEngine.playTick(settings.soundTheme);
  }, [word.length, selectedTileId, stopAudio, settings.soundTheme]);

  const handleTileTap = useCallback(
    (tile: PlacedTile) => {
      if (isDraggingTileRef.current) return;
      setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
      void playTileSound(tile, tile.id);
    },
    [playTileSound]
  );

  const handleBlend = useCallback(() => {
    if (word.length === 0) return;
    if (mode === 'build') {
      saveWordToHistory(builtWordText);
    }
    void blendTiles(word);
  }, [word, mode, builtWordText, saveWordToHistory, blendTiles]);

  const handleSoundOut = useCallback(() => {
    if (word.length === 0) return;
    void soundOutTiles(word);
  }, [word, soundOutTiles]);

  const handleSayWord = useCallback(() => {
    if (!builtWordText) return;
    void speakWholeWord(builtWordText);
  }, [builtWordText, speakWholeWord]);

  const handleLoadHistoryWord = useCallback(
    (historyWord: string) => {
      stopAudio();
      const tiles = segmentWordToTiles(historyWord).map(createPlacedTile);
      setWord(tiles);
      setSelectedTileId(null);
      setCheckFeedback('idle');
      void speakWholeWord(historyWord);
    },
    [stopAudio, createPlacedTile, speakWholeWord]
  );

  const handleCheckChallenge = useCallback(() => {
    if (!targetWord || word.length === 0) return;
    const isCorrect =
      builtWordText.trim().toLowerCase() === targetWord.trim().toLowerCase();

    if (isCorrect) {
      setCheckFeedback('correct');
      setSolvedIndices((prev) =>
        prev.includes(safeChallengeIndex) ? prev : [...prev, safeChallengeIndex]
      );
      audioEngine.playSuccess(settings.soundTheme);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      void blendTiles(word);
    } else {
      setCheckFeedback('try-again');
      audioEngine.playTick(settings.soundTheme);
    }
  }, [
    targetWord,
    word,
    builtWordText,
    safeChallengeIndex,
    settings.soundTheme,
    blendTiles,
  ]);

  const goToChallengeIndex = useCallback(
    (nextIdx: number) => {
      if (challengeWords.length === 0) return;
      const wrapped = ((nextIdx % challengeWords.length) + challengeWords.length) % challengeWords.length;
      stopAudio();
      setChallengeIndex(wrapped);
      setWord([]);
      setSelectedTileId(null);
      setIsHintVisible(false);
      setIsWordPeeked(false);
      setCheckFeedback('idle');
      audioEngine.playTick(settings.soundTheme);
    },
    [challengeWords.length, stopAudio, settings.soundTheme]
  );

  const handleListChange = useCallback(
    (id: string) => {
      stopAudio();
      setSelectedListId(id);
      setChallengeIndex(0);
      setSolvedIndices([]);
      setWord([]);
      setSelectedTileId(null);
      setIsHintVisible(false);
      setIsWordPeeked(false);
      setCheckFeedback('idle');
    },
    [stopAudio, setSelectedListId]
  );

  const handleModeChange = useCallback(
    (nextMode: WordBuilderMode) => {
      stopAudio();
      setMode(nextMode);
      setSelectedTileId(null);
      setCheckFeedback('idle');
      if (nextMode === 'challenge') {
        setWord([]);
        setIsWordPeeked(false);
        setIsHintVisible(false);
      } else {
        setIsWordPanelOpen(false);
      }
      audioEngine.playTick(settings.soundTheme);
    },
    [stopAudio, settings.soundTheme]
  );

  // Sweep-to-blend pointer interaction across tile columns
  const triggerSweepAt = useCallback(
    (clientX: number) => {
      const container = stageRef.current;
      if (!container || word.length === 0) return;
      const tileElements = Array.from(
        container.querySelectorAll<HTMLElement>('[data-tile-id]')
      );
      if (tileElements.length === 0) return;

      for (const el of tileElements) {
        const rect = el.getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right) {
          const tileId = Number(el.dataset.tileId);
          if (tileId !== lastSweptIdRef.current) {
            const found = word.find((t) => t.id === tileId);
            if (found) {
              lastSweptIdRef.current = tileId;
              void playTileSound(found, found.id);
            }
          }
          break;
        }
      }
    },
    [word, playTileSound]
  );

  const handleSweepPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (word.length < 2) return;
      sweepActiveRef.current = true;
      lastSweptIdRef.current = null;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      triggerSweepAt(e.clientX);
    },
    [word.length, triggerSweepAt]
  );

  const handleSweepPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!sweepActiveRef.current) return;
      triggerSweepAt(e.clientX);
    },
    [triggerSweepAt]
  );

  const handleSweepPointerEnd = useCallback(() => {
    sweepActiveRef.current = false;
    lastSweptIdRef.current = null;
  }, []);

  // Keyboard shortcuts (ignored when typing inside inputs/textareas/selects)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        stopAudio();
        setSelectedTileId(null);
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        removeSelectedOrLast();
        return;
      }

      if (e.key === 'Enter') {
        if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) {
          return;
        }
        if (word.length > 0) {
          e.preventDefault();
          if (mode === 'challenge') {
            handleCheckChallenge();
          } else {
            handleBlend();
          }
        }
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        const tile = TILES_BY_CHAR.get(e.key.toLowerCase());
        if (tile) {
          e.preventDefault();
          applyBankTile(tile);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    stopAudio,
    removeSelectedOrLast,
    word.length,
    mode,
    handleCheckChallenge,
    handleBlend,
    applyBankTile,
  ]);

  const toggleGroup = useCallback(
    (groupId: PhonicsGroupId) => {
      setWbSettings((prev) => {
        const current = prev.visibleGroups.filter((g) => ALL_GROUP_IDS.includes(g));
        const hasGroup = current.includes(groupId);
        if (hasGroup && current.length <= 1) {
          return prev;
        }
        const next = hasGroup
          ? current.filter((g) => g !== groupId)
          : ALL_GROUP_IDS.filter((g) => g === groupId || current.includes(g));
        return { ...prev, visibleGroups: next };
      });
    },
    [setWbSettings]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <SegmentedControl<WordBuilderMode>
          value={mode}
          onChange={handleModeChange}
          size="md"
          options={MODE_OPTIONS}
        />
        {mode === 'challenge' && (
          <button
            type="button"
            onClick={() => setIsWordPanelOpen((prev) => !prev)}
            className={`p-2 rounded-xl border-2 transition-colors ${
              isWordPanelOpen
                ? 'bg-primary text-white border-primary'
                : 'bg-surface text-primary border-border hover:border-primary/40'
            }`}
            aria-label={intl.formatMessage({
              id: 'wordbuilder.challenge.openWords',
              defaultMessage: 'Open Word List',
            })}
            title={intl.formatMessage({
              id: 'wordbuilder.challenge.openWords',
              defaultMessage: 'Open Word List',
            })}
          >
            <BookOpen size={18} strokeWidth={2.5} aria-hidden="true" />
          </button>
        )}
      </div>
    ),
    [mode, handleModeChange, isWordPanelOpen, intl]
  );

  const settingsContent = (
    <div className="space-y-6">
      <SettingsSection
        label={
          <FormattedMessage
            id="wordbuilder.settings.groups"
            defaultMessage="Phonics Groups"
          />
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {ALL_GROUP_IDS.map((groupId) => {
            const isEnabled = normalizedSettings.visibleGroups.includes(groupId);
            const isOnlyOne = isEnabled && normalizedSettings.visibleGroups.length === 1;
            return (
              <button
                key={groupId}
                type="button"
                aria-pressed={isEnabled}
                disabled={isOnlyOne}
                onClick={() => toggleGroup(groupId)}
                className={`px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider border-2 transition-colors text-left truncate disabled:opacity-60 ${
                  isEnabled
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text/60 border-border hover:border-primary/40'
                }`}
              >
                <FormattedMessage id={`wordbuilder.group.${groupId}`} />
              </button>
            );
          })}
        </div>
      </SettingsSection>

      <SettingsSection
        label={
          <FormattedMessage
            id="wordbuilder.settings.case"
            defaultMessage="Letter Case"
          />
        }
      >
        <SegmentedControl<LetterCase>
          value={normalizedSettings.letterCase}
          onChange={(letterCase) => setWbSettings((prev) => ({ ...prev, letterCase }))}
          options={CASE_OPTIONS}
          className="w-full"
          buttonClassName="flex-1 py-2"
        />
      </SettingsSection>

      <SettingsSection
        label={
          <FormattedMessage
            id="wordbuilder.settings.speed"
            defaultMessage="Speed"
          />
        }
      >
        <SegmentedControl<PlaybackSpeed>
          value={normalizedSettings.playbackSpeed}
          onChange={(playbackSpeed) =>
            setWbSettings((prev) => ({ ...prev, playbackSpeed }))
          }
          options={SPEED_OPTIONS}
          className="w-full"
          buttonClassName="flex-1 py-2"
        />
      </SettingsSection>

      <SettingsToggle
        label={
          <FormattedMessage
            id="wordbuilder.settings.soundButtons"
            defaultMessage="Sound Buttons"
          />
        }
        isOn={normalizedSettings.showSoundButtons}
        onToggle={() =>
          setWbSettings((prev) => ({ ...prev, showSoundButtons: !prev.showSoundButtons }))
        }
      />

      <SettingsToggle
        label={
          <FormattedMessage
            id="wordbuilder.settings.colorCoding"
            defaultMessage="Color Coding"
          />
        }
        isOn={normalizedSettings.useColorCoding}
        onToggle={() =>
          setWbSettings((prev) => ({ ...prev, useColorCoding: !prev.useColorCoding }))
        }
      />

      {normalizedSettings.useColorCoding && (
        <SettingsSection
          label={
            <FormattedMessage
              id="wordbuilder.settings.legend"
              defaultMessage="Color Key"
            />
          }
        >
          <div className="grid grid-cols-2 gap-2">
            {LEGEND_ITEMS.map(({ type, swatchClass }) => (
              <div
                key={type}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-surface-muted border border-border"
              >
                <span className={`w-3.5 h-3.5 rounded-md shrink-0 ${swatchClass}`} />
                <span className="text-[11px] font-bold text-text truncate">
                  <FormattedMessage id={`wordbuilder.legend.${type}`} />
                </span>
              </div>
            ))}
          </div>
        </SettingsSection>
      )}
    </div>
  );

  const sidebar =
    mode === 'challenge' ? (
      <WordPanel
        isOpen={isWordPanelOpen}
        onClose={() => setIsWordPanelOpen(false)}
        selectedListId={selectedListId}
        onListChange={handleListChange}
        lists={lists}
        onWordsChange={handleWordsChange}
        onManageLists={handleManageLists}
        manageListsLabel={
          <FormattedMessage
            id="wordpanel.link.addRemove"
            defaultMessage="Add/Remove Lists"
          />
        }
      />
    ) : undefined;

  const isCompactTiles = word.length >= 7;
  const maskedPrompt = targetWord
    ? targetWord
        .split('')
        .map(() => '_')
        .join(' ')
    : '';
  const firstSoundLabel = targetTiles[0]
    ? formatTileChar(targetTiles[0].char, normalizedSettings.letterCase)
    : '';

  return (
    <ToolShell
      help={HELP_CONTENT}
      onReset={clearBoard}
      actions={headerActions}
      settings={settingsContent}
      settingsTitle={intl.formatMessage({
        id: 'wordbuilder.settings.title',
        defaultMessage: 'Word Builder Settings',
      })}
      sidebar={sidebar}
      mobileBaseWidth={440}
      desktopBaseWidth={1200}
      mobileBaseHeight={900}
      desktopBaseHeight={800}
    >
      <div className="flex-1 w-full h-full min-h-0 flex flex-col gap-3 lg:gap-4 relative overflow-y-auto p-3 sm:p-4 lg:p-6">
        <div className="tool-grid-bg opacity-20 pointer-events-none" />

        {/* Challenge Bar */}
        {mode === 'challenge' &&
          (challengeWords.length === 0 ? (
            <ToolCard
              variant="muted"
              className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shrink-0"
            >
              <p className="text-sm font-bold text-text/80">
                <FormattedMessage
                  id="wordbuilder.challenge.emptyList"
                  defaultMessage="Add words in the Word Manager panel to start a challenge."
                />
              </p>
              <button
                type="button"
                onClick={() => setIsWordPanelOpen(true)}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all"
              >
                <BookOpen size={14} aria-hidden="true" />
                <FormattedMessage
                  id="wordbuilder.challenge.openWords"
                  defaultMessage="Open Word List"
                />
              </button>
            </ToolCard>
          ) : (
            <ChallengeBar
              index={safeChallengeIndex}
              total={challengeWords.length}
              completedCount={solvedIndices.length}
              isSolved={solvedIndices.includes(safeChallengeIndex)}
              title={
                <span className="inline-flex items-center gap-2">
                  <span>
                    <FormattedMessage
                      id="wordbuilder.challenge.title"
                      defaultMessage="Build the word you hear"
                    />
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-surface-muted border border-border text-text font-mono text-xs tracking-widest">
                    {isWordPeeked
                      ? formatTileChar(targetWord, normalizedSettings.letterCase)
                      : maskedPrompt}
                  </span>
                </span>
              }
              hintText={
                <FormattedMessage
                  id="wordbuilder.challenge.hint"
                  defaultMessage="{count} sounds · starts with {first}"
                  values={{
                    count: targetTiles.length,
                    first: firstSoundLabel,
                  }}
                />
              }
              isHintVisible={isHintVisible}
              onToggleHint={() => setIsHintVisible((prev) => !prev)}
              onPrev={() => goToChallengeIndex(safeChallengeIndex - 1)}
              onNext={() => goToChallengeIndex(safeChallengeIndex + 1)}
              extraActions={
                <>
                  <button
                    type="button"
                    onClick={() => void speakWholeWord(targetWord)}
                    className="px-2.5 py-1.5 rounded-xl bg-primary text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1 hover:opacity-90 active:scale-95 transition-all"
                  >
                    <Volume2 size={13} aria-hidden="true" />
                    <FormattedMessage
                      id="wordbuilder.action.hearWord"
                      defaultMessage="Hear Word"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsWordPeeked((prev) => !prev)}
                    aria-pressed={isWordPeeked}
                    className="px-2.5 py-1.5 rounded-xl bg-surface-muted border border-border text-text/70 hover:text-text text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors"
                  >
                    {isWordPeeked ? (
                      <EyeOff size={13} aria-hidden="true" />
                    ) : (
                      <Eye size={13} aria-hidden="true" />
                    )}
                    <FormattedMessage
                      id={
                        isWordPeeked
                          ? 'wordbuilder.action.hideWord'
                          : 'wordbuilder.action.showWord'
                      }
                      defaultMessage={isWordPeeked ? 'Hide' : 'Show'}
                    />
                  </button>
                </>
              }
            />
          ))}

        {/* Word Stage */}
        <ToolCard
          variant="surface"
          className="flex-1 min-h-[190px] sm:min-h-[220px] flex flex-col items-center justify-center p-4 lg:p-6 relative overflow-hidden gap-3"
        >
          <div className="tool-grid-bg opacity-10 pointer-events-none" />

          {/* Status Banner (Swap hint / Challenge feedback) */}
          <div className="min-h-[24px] flex items-center justify-center z-10">
            {selectedTile ? (
              <motion.div
                key={`swap-hint-${selectedTile.id}`}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold"
              >
                <FormattedMessage
                  id="wordbuilder.swap.hint"
                  defaultMessage="Tap a sound below to swap {sound}"
                  values={{
                    sound: formatTileChar(
                      selectedTile.char,
                      normalizedSettings.letterCase
                    ),
                  }}
                />
              </motion.div>
            ) : checkFeedback === 'correct' ? (
              <motion.div
                key="check-correct"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-bg border border-success-border text-success text-xs font-black"
              >
                <CheckCircle2 size={14} aria-hidden="true" />
                <FormattedMessage
                  id="wordbuilder.challenge.correct"
                  defaultMessage="Great job! You built {word}!"
                  values={{
                    word: formatTileChar(targetWord, normalizedSettings.letterCase),
                  }}
                />
              </motion.div>
            ) : checkFeedback === 'try-again' ? (
              <motion.div
                key="check-try-again"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-warning-bg border border-warning-border text-warning text-xs font-black"
              >
                <AlertCircle size={14} aria-hidden="true" />
                <FormattedMessage
                  id="wordbuilder.challenge.tryAgain"
                  defaultMessage="Almost! Listen again and swap a sound."
                />
              </motion.div>
            ) : null}
          </div>

          {/* Tiles Row */}
          <div
            ref={stageRef}
            className="flex flex-col items-center justify-center gap-3 w-full z-10"
          >
            {word.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-4">
                <div className="flex items-center gap-3">
                  {[0, 1, 2].map((slot) => (
                    <div
                      key={slot}
                      className="w-16 h-20 lg:w-24 lg:h-28 rounded-card border-2 border-dashed border-border bg-surface-muted/60"
                    />
                  ))}
                </div>
                <p className="text-xs sm:text-sm font-bold text-text/60 text-center">
                  <FormattedMessage
                    id="wordbuilder.empty.hint"
                    defaultMessage="Tap sounds below or type to build a word"
                  />
                </p>
              </div>
            ) : (
              <motion.div
                animate={{ scale: isSpeakingWord ? 1.05 : 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                className="flex justify-center w-full overflow-x-auto pb-1"
              >
                <Reorder.Group
                  axis="x"
                  values={word}
                  onReorder={(nextOrder) => {
                    setWord(nextOrder);
                    setCheckFeedback('idle');
                  }}
                  className="flex items-center justify-center gap-2 sm:gap-3 lg:gap-4 px-2 py-2"
                >
                  {word.map((tile) => (
                    <WordStageTile
                      key={tile.id}
                      tile={tile}
                      isSelected={selectedTileId === tile.id}
                      isHighlighted={speakingId === tile.id || isSpeakingWord}
                      isCompact={isCompactTiles}
                      letterCase={normalizedSettings.letterCase}
                      useColorCoding={normalizedSettings.useColorCoding}
                      showSoundButton={normalizedSettings.showSoundButtons}
                      onTap={handleTileTap}
                      onRemove={removeTile}
                      onDragStart={() => {
                        isDraggingTileRef.current = true;
                      }}
                      onDragEnd={() => {
                        setTimeout(() => {
                          isDraggingTileRef.current = false;
                        }, 0);
                      }}
                    />
                  ))}
                </Reorder.Group>
              </motion.div>
            )}

            {/* Sweep-to-blend rail */}
            {word.length >= 2 && (
              <div
                onPointerDown={handleSweepPointerDown}
                onPointerMove={handleSweepPointerMove}
                onPointerUp={handleSweepPointerEnd}
                onPointerCancel={handleSweepPointerEnd}
                className="w-full max-w-xl h-8 rounded-full bg-surface-muted border border-border flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-wider text-text/60 select-none touch-none cursor-ew-resize hover:border-primary/40 hover:text-primary transition-colors"
                role="slider"
                aria-label={intl.formatMessage({
                  id: 'wordbuilder.sweep.hint',
                  defaultMessage: 'Drag across to blend',
                })}
                aria-valuemin={0}
                aria-valuemax={word.length}
                aria-valuenow={0}
              >
                <MoveHorizontal size={14} aria-hidden="true" />
                <FormattedMessage
                  id="wordbuilder.sweep.hint"
                  defaultMessage="Drag across to blend"
                />
              </div>
            )}
          </div>
        </ToolCard>

        {/* Playback & Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {isPlaying ? (
              <button
                type="button"
                onClick={stopAudio}
                className="min-h-[42px] px-5 py-2 bg-rose-500 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all"
              >
                <Square size={14} fill="currentColor" aria-hidden="true" />
                <FormattedMessage id="wordbuilder.action.stop" defaultMessage="Stop" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSoundOut}
                  disabled={word.length === 0}
                  className="min-h-[42px] px-4 py-2 bg-surface border-2 border-border text-text rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 hover:border-primary/40 hover:text-primary disabled:opacity-40 active:scale-95 transition-all"
                >
                  <AudioLines size={15} aria-hidden="true" />
                  <FormattedMessage
                    id="wordbuilder.action.soundOut"
                    defaultMessage="Sound Out"
                  />
                </button>
                <button
                  type="button"
                  onClick={handleSayWord}
                  disabled={word.length === 0}
                  className="min-h-[42px] px-4 py-2 bg-surface border-2 border-border text-text rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 hover:border-primary/40 hover:text-primary disabled:opacity-40 active:scale-95 transition-all"
                >
                  <Volume2 size={15} aria-hidden="true" />
                  <FormattedMessage
                    id="wordbuilder.action.sayWord"
                    defaultMessage="Say Word"
                  />
                </button>
                <button
                  type="button"
                  onClick={handleBlend}
                  disabled={word.length === 0}
                  className="min-h-[42px] px-5 py-2 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 hover:opacity-90 disabled:opacity-40 active:scale-95 transition-all"
                >
                  <Volume2 size={15} aria-hidden="true" />
                  <FormattedMessage id="wordbuilder.label.listen" defaultMessage="Listen" />
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={removeSelectedOrLast}
              disabled={word.length === 0}
              className="min-h-[42px] px-3.5 py-2 bg-surface border-2 border-border text-text/80 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 hover:border-rose-400 hover:text-rose-600 disabled:opacity-40 active:scale-95 transition-all"
            >
              <Delete size={15} aria-hidden="true" />
              <FormattedMessage
                id="wordbuilder.action.backspace"
                defaultMessage="Undo"
              />
            </button>

            {mode === 'build' ? (
              <button
                type="button"
                onClick={() => saveWordToHistory(builtWordText)}
                disabled={builtWordText.length < 2}
                className="min-h-[42px] px-3.5 py-2 bg-surface border-2 border-border text-text/80 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 hover:border-emerald-500 hover:text-emerald-600 disabled:opacity-40 active:scale-95 transition-all"
              >
                <BookmarkPlus size={15} aria-hidden="true" />
                <FormattedMessage id="wordbuilder.action.save" defaultMessage="Save" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCheckChallenge}
                disabled={!targetWord || word.length === 0}
                className="min-h-[42px] px-5 py-2 bg-emerald-600 text-white rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 active:scale-95 transition-all"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <FormattedMessage id="wordbuilder.action.check" defaultMessage="Check" />
              </button>
            )}
          </div>
        </div>

        {/* Word Chain / History Strip (Free Build) */}
        {mode === 'build' && wordHistory.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 shrink-0">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 shrink-0 mr-1">
              <FormattedMessage
                id="wordbuilder.wall.title"
                defaultMessage="Word Chain"
              />
            </span>
            {wordHistory.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => handleLoadHistoryWord(item)}
                className="px-3 py-1 rounded-full bg-surface border border-border text-text text-xs font-bold hover:border-primary hover:text-primary transition-colors shrink-0"
              >
                {formatTileChar(item, normalizedSettings.letterCase)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setWordHistory([])}
              className="ml-auto px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider text-text/50 hover:text-rose-600 flex items-center gap-1 shrink-0 transition-colors"
              aria-label={intl.formatMessage({
                id: 'wordbuilder.action.clearWall',
                defaultMessage: 'Clear',
              })}
            >
              <Trash2 size={12} aria-hidden="true" />
              <FormattedMessage id="wordbuilder.action.clearWall" defaultMessage="Clear" />
            </button>
          </div>
        )}

        {/* Phonics Tile Bank */}
        <ToolCard variant="muted" className="shrink-0 p-3 sm:p-4 lg:p-5">
          {isMobile && normalizedSettings.visibleGroups.length > 1 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {normalizedSettings.visibleGroups.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveGroup(key)}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border-2 transition-colors ${
                    activeGroup === key
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border'
                  }`}
                >
                  <FormattedMessage id={`wordbuilder.group.${key}`} />
                </button>
              ))}
            </div>
          )}

          <div
            className={
              isMobile
                ? 'block'
                : 'flex flex-row flex-wrap gap-5 lg:gap-7 items-start justify-between w-full'
            }
          >
            {normalizedSettings.visibleGroups
              .filter((key) => !isMobile || key === activeGroup)
              .map((key) => {
                const sounds = PHONICS_GROUPS[key];
                const desktopCols =
                  key === 'single'
                    ? 'grid-cols-7'
                    : key === 'longvowel'
                      ? 'grid-cols-4'
                      : 'grid-cols-3';

                return (
                  <div
                    key={key}
                    className={`space-y-2 shrink-0 ${
                      key === 'single' ? 'flex-[2] min-w-[260px]' : 'flex-1 min-w-[140px]'
                    }`}
                  >
                    {!isMobile && (
                      <h4 className="text-[10px] font-black text-text/50 uppercase tracking-[0.18em] px-1 truncate">
                        <FormattedMessage id={`wordbuilder.group.${key}`} />
                      </h4>
                    )}
                    <div
                      className={`grid gap-1.5 ${
                        isMobile ? 'grid-cols-6 sm:grid-cols-8' : desktopCols
                      }`}
                    >
                      {sounds.map((sound) => (
                        <button
                          key={sound.char}
                          type="button"
                          onClick={() => applyBankTile(sound)}
                          className={`min-h-[44px] min-w-[44px] w-full rounded-xl font-bold text-base flex items-center justify-center transition-all border-2 hover:scale-105 active:scale-95 touch-manipulation ${getBankTileClasses(
                            sound.type,
                            normalizedSettings.useColorCoding
                          )}`}
                        >
                          {formatTileChar(sound.char, normalizedSettings.letterCase)}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </ToolCard>
      </div>
    </ToolShell>
  );
};

// Subcomponents
interface WordStageTileProps {
  tile: PlacedTile;
  isSelected: boolean;
  isHighlighted: boolean;
  isCompact: boolean;
  letterCase: LetterCase;
  useColorCoding: boolean;
  showSoundButton: boolean;
  onTap: (tile: PlacedTile) => void;
  onRemove: (id: number) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

const WordStageTile: React.FC<WordStageTileProps> = ({
  tile,
  isSelected,
  isHighlighted,
  isCompact,
  letterCase,
  useColorCoding,
  showSoundButton,
  onTap,
  onRemove,
  onDragStart,
  onDragEnd,
}) => {
  const isMultiChar = tile.char.length > 1;
  const sizeClass = isCompact
    ? 'w-14 h-16 sm:w-16 sm:h-20 lg:w-20 lg:h-24 text-2xl sm:text-3xl lg:text-4xl'
    : 'w-20 h-24 lg:w-28 lg:h-32 text-3xl lg:text-5xl';

  return (
    <Reorder.Item
      value={tile}
      data-tile-id={tile.id}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className="flex flex-col items-center gap-2 shrink-0 select-none touch-none cursor-grab active:cursor-grabbing"
    >
      <div className="relative">
        <motion.button
          type="button"
          onClick={() => onTap(tile)}
          animate={{ scale: isHighlighted ? 1.12 : 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 20 }}
          aria-pressed={isSelected}
          aria-label={formatTileChar(tile.char, letterCase)}
          className={`${sizeClass} rounded-card flex items-center justify-center font-bold border-4 transition-colors active:scale-95 ${getBoardTileClasses(
            tile.type,
            useColorCoding
          )} ${isSelected ? 'ring-4 ring-amber-400 ring-offset-2 ring-offset-surface' : ''}`}
        >
          <span>{formatTileChar(tile.char, letterCase)}</span>
        </motion.button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(tile.id);
          }}
          aria-label={`Remove ${tile.char}`}
          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-surface border-2 border-border text-text/70 hover:text-rose-600 hover:border-rose-400 flex items-center justify-center transition-colors"
        >
          <X size={12} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>

      {showSoundButton && (
        <span
          data-sound-button={isMultiChar ? 'dash' : 'dot'}
          className={`transition-all duration-150 rounded-full ${
            isMultiChar
              ? isCompact
                ? 'w-10 h-2'
                : 'w-14 h-2.5'
              : isCompact
                ? 'w-2.5 h-2.5'
                : 'w-3.5 h-3.5'
          } ${
            isHighlighted
              ? 'bg-amber-400 scale-125'
              : 'bg-text/30'
          }`}
        />
      )}
    </Reorder.Item>
  );
};

// Static content & types
type CheckFeedback = 'idle' | 'correct' | 'try-again';

const MAX_HISTORY_WORDS = 12;

const HELP_CONTENT = <HelpSteps prefix="wordbuilder" stepCount={5} />;

const MODE_OPTIONS = [
  {
    value: 'build' as const,
    label: <FormattedMessage id="wordbuilder.mode.build" defaultMessage="Build" />,
  },
  {
    value: 'challenge' as const,
    label: (
      <FormattedMessage id="wordbuilder.mode.challenge" defaultMessage="Challenge" />
    ),
  },
];

const CASE_OPTIONS = [
  {
    value: 'lower' as const,
    label: <FormattedMessage id="wordbuilder.case.lower" defaultMessage="abc" />,
  },
  {
    value: 'upper' as const,
    label: <FormattedMessage id="wordbuilder.case.upper" defaultMessage="ABC" />,
  },
];

const SPEED_OPTIONS = [
  {
    value: 'slow' as const,
    label: <FormattedMessage id="wordbuilder.speed.slow" defaultMessage="Slow" />,
  },
  {
    value: 'normal' as const,
    label: <FormattedMessage id="wordbuilder.speed.normal" defaultMessage="Normal" />,
  },
];

const LEGEND_ITEMS: ReadonlyArray<{ type: PhonicsCategory; swatchClass: string }> = [
  { type: 'vowel', swatchClass: 'bg-rose-500' },
  { type: 'consonant', swatchClass: 'bg-primary' },
  { type: 'digraph', swatchClass: 'bg-emerald-600' },
  { type: 'blend', swatchClass: 'bg-violet-600' },
];
