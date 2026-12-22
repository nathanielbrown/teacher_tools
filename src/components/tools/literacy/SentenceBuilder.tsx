import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Lightbulb,
  Play,
  Plus,
  Shuffle,
  Sparkles,
  Star,
  Trash2,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  HelpSteps,
  QuizProgressHeader,
  QuizResultCard,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage, useQuizSession } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, shuffle, speak } from '@utils';
import {
  DEFAULT_SENTENCE_SETTINGS,
  POS_ORDER,
  POS_STYLES,
  QUIZ_POS_CHOICES,
  SCRAMBLE_PUZZLES,
  WORD_BANK,
  checkScrambleOrder,
  evaluateSentence,
  formatSentenceText,
  generatePosQuizQuestions,
  generateRandomSentence,
  makeTile,
} from './SentenceBuilder/sentenceData';
import type {
  PartOfSpeech,
  PosQuizHistory,
  PosQuizQuestion,
  SentenceBuilderMode,
  SentenceBuilderSettings,
  WordTile,
} from './SentenceBuilder/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="sentencebuilder.help.title"
    titleDefault="How to Use Sentence Builder"
    steps={[
      {
        id: 'sentencebuilder.help.step1',
        defaultMessage:
          'Tap words from the colour-coded <b>Word Bank</b> to build a complete sentence.',
      },
      {
        id: 'sentencebuilder.help.step2',
        defaultMessage:
          'Tap any tile in your sentence to move it left/right or remove it.',
      },
      {
        id: 'sentencebuilder.help.step3',
        defaultMessage:
          'Try <b>Scramble</b> to put mixed-up sentences in order, or <b>Grammar Quiz</b>.',
      },
      {
        id: 'sentencebuilder.help.step4',
        defaultMessage:
          'Open <b>Settings</b> to hide grammar labels, turn off colours, or disable auto-capitals.',
      },
    ]}
  />
);

export const SentenceBuilder: React.FC = () => {
  const intl = useIntl();
  const isMobile = useIsMobile();
  const { settings } = useSettings();

  const [prefs, setPrefs] = useLocalStorage<SentenceBuilderSettings>(
    'sentence_builder_settings',
    DEFAULT_SENTENCE_SETTINGS
  );

  // Build & Expand state
  const [tiles, setTiles] = useState<WordTile[]>([]);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [activePos, setActivePos] = useState<PartOfSpeech>('determiner');
  const [customWord, setCustomWord] = useState('');
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Scramble state
  const [scrambleIdx, setScrambleIdx] = useState(0);
  const activeScramble = SCRAMBLE_PUZZLES[scrambleIdx] ?? SCRAMBLE_PUZZLES[0];
  const [scrambleBank, setScrambleBank] = useState<WordTile[]>(() =>
    shuffle(SCRAMBLE_PUZZLES[0].tokens.map((t) => makeTile(t.text, t.pos)))
  );
  const [scramblePlaced, setScramblePlaced] = useState<WordTile[]>([]);
  const [scrambleFeedback, setScrambleFeedback] = useState<'correct' | 'wrong' | null>(null);

  // Grammar Quiz state
  const handleSound = useCallback(
    (isCorrect?: boolean) => {
      if (isCorrect === true) audioEngine.playSuccess(settings.soundTheme);
      else if (isCorrect === false) audioEngine.playError(settings.soundTheme);
      else audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const quiz = useQuizSession<PosQuizQuestion, PartOfSpeech, PosQuizHistory>({
    totalQuestions: 10,
    confettiThreshold: 8,
    onSound: handleSound,
  });

  const evaluation = useMemo(
    () => evaluateSentence(tiles, prefs.autoCapitalize),
    [tiles, prefs.autoCapitalize]
  );

  const loadScramble = useCallback((idx: number) => {
    const puzzle = SCRAMBLE_PUZZLES[idx] ?? SCRAMBLE_PUZZLES[0];
    setScrambleIdx(idx);
    setScrambleBank(shuffle(puzzle.tokens.map((t) => makeTile(t.text, t.pos))));
    setScramblePlaced([]);
    setScrambleFeedback(null);
  }, []);

  const handleAddTile = useCallback(
    (text: string, pos: PartOfSpeech) => {
      const next = makeTile(text, pos);
      setTiles((prev) => [...prev, next]);
      audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const handleAddCustomWord = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const trimmed = customWord.trim();
      if (!trimmed) return;
      handleAddTile(trimmed, activePos);
      setCustomWord('');
    },
    [customWord, activePos, handleAddTile]
  );

  const handleMoveSelected = useCallback(
    (dir: -1 | 1) => {
      if (!selectedTileId) return;
      setTiles((prev) => {
        const idx = prev.findIndex((t) => t.id === selectedTileId);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= prev.length) return prev;
        const copy = [...prev];
        [copy[idx], copy[target]] = [copy[target], copy[idx]];
        return copy;
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [selectedTileId, settings.soundTheme]
  );

  const handleRemoveSelected = useCallback(() => {
    if (!selectedTileId) return;
    setTiles((prev) => prev.filter((t) => t.id !== selectedTileId));
    setSelectedTileId(null);
    audioEngine.playTick(settings.soundTheme);
  }, [selectedTileId, settings.soundTheme]);

  const handleSurprise = useCallback(() => {
    setTiles(generateRandomSentence());
    setSelectedTileId(null);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleSaveSentence = useCallback(() => {
    if (!evaluation.text.trim()) return;
    setPrefs((prev) => {
      if (prev.savedSentences.includes(evaluation.text)) return prev;
      return {
        ...prev,
        savedSentences: [evaluation.text, ...prev.savedSentences].slice(0, 20),
      };
    });
    audioEngine.playSuccess(settings.soundTheme);
  }, [evaluation.text, setPrefs, settings.soundTheme]);

  const handleCopySentence = useCallback(() => {
    if (!evaluation.text.trim()) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(evaluation.text).catch(() => {});
    }
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 1600);
    audioEngine.playTick(settings.soundTheme);
  }, [evaluation.text, settings.soundTheme]);

  const handleSpeak = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      speak(text, 0.9, undefined, settings.language);
    },
    [settings.language]
  );

  const handleScramblePick = useCallback(
    (tile: WordTile) => {
      setScrambleBank((prev) => prev.filter((t) => t.id !== tile.id));
      setScramblePlaced((prev) => [...prev, tile]);
      setScrambleFeedback(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const handleScrambleReturn = useCallback(
    (tile: WordTile) => {
      setScramblePlaced((prev) => prev.filter((t) => t.id !== tile.id));
      setScrambleBank((prev) => [...prev, tile]);
      setScrambleFeedback(null);
      audioEngine.playTick(settings.soundTheme);
    },
    [settings.soundTheme]
  );

  const handleScrambleHint = useCallback(() => {
    const nextExpected = activeScramble.tokens[scramblePlaced.length];
    if (!nextExpected) return;
    const matchIdx = scrambleBank.findIndex(
      (t) => t.text.toLowerCase() === nextExpected.text.toLowerCase()
    );
    if (matchIdx < 0) return;
    const tile = scrambleBank[matchIdx];
    handleScramblePick(tile);
  }, [activeScramble.tokens, scramblePlaced.length, scrambleBank, handleScramblePick]);

  const handleScrambleCheck = useCallback(() => {
    const ok = checkScrambleOrder(scramblePlaced, activeScramble);
    setScrambleFeedback(ok ? 'correct' : 'wrong');
    if (ok) {
      audioEngine.playSuccess(settings.soundTheme);
      confetti({ particleCount: 60, spread: 60, origin: { y: 0.65 } });
      if (!prefs.solvedScrambleIds.includes(activeScramble.id)) {
        setPrefs((prev) => ({
          ...prev,
          solvedScrambleIds: [...prev.solvedScrambleIds, activeScramble.id],
        }));
      }
    } else {
      audioEngine.playError(settings.soundTheme);
    }
  }, [scramblePlaced, activeScramble, prefs.solvedScrambleIds, setPrefs, settings.soundTheme]);

  const handleStartQuiz = useCallback(() => {
    quiz.startSession(generatePosQuizQuestions(10));
  }, [quiz]);

  const handleAnswerQuiz = useCallback(
    (pos: PartOfSpeech) => {
      if (quiz.feedback || !quiz.currentQuestion) return;
      const isCorrect = pos === quiz.currentQuestion.answer;
      quiz.recordAnswer(isCorrect, quiz.currentQuestion.answer, {
        question: quiz.currentQuestion,
        picked: pos,
        isCorrect,
      });
    },
    [quiz]
  );

  const handleReset = useCallback(() => {
    if (prefs.mode === 'build') {
      setTiles([]);
      setSelectedTileId(null);
      setCustomWord('');
    } else if (prefs.mode === 'scramble') {
      loadScramble(scrambleIdx);
    } else {
      quiz.resetSession();
    }
    audioEngine.playTick(settings.soundTheme);
  }, [prefs.mode, scrambleIdx, loadScramble, quiz, settings.soundTheme]);

  const handleSwitchMode = useCallback(
    (nextMode: SentenceBuilderMode) => {
      setPrefs((prev) => ({ ...prev, mode: nextMode }));
      if (nextMode !== 'quiz') quiz.resetSession();
      audioEngine.playTick(settings.soundTheme);
    },
    [setPrefs, quiz, settings.soundTheme]
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-surface-muted border border-border rounded-xl p-0.5">
          {(['build', 'scramble', 'quiz'] as SentenceBuilderMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleSwitchMode(m)}
              className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                prefs.mode === m
                  ? 'bg-primary text-white'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              <FormattedMessage id={`sentencebuilder.mode.${m}`} defaultMessage={m} />
            </button>
          ))}
        </div>
        {prefs.mode === 'quiz' && quiz.gameState === 'playing' && (
          <QuizProgressHeader
            isPlaying
            showBack={false}
            currentIndex={quiz.currentIndex}
            totalQuestions={quiz.totalQuestions}
            score={quiz.score}
            history={quiz.history}
            onBack={quiz.resetSession}
          />
        )}
      </div>
    ),
    [
      prefs.mode,
      quiz.gameState,
      quiz.currentIndex,
      quiz.totalQuestions,
      quiz.score,
      quiz.history,
      quiz.resetSession,
      handleSwitchMode,
    ]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const renderTileClasses = (pos: PartOfSpeech, isSelected: boolean) => {
    const base = 'border-2 rounded-xl px-3 py-1.5 font-bold text-sm transition-colors';
    if (isSelected) return `${base} border-primary bg-primary text-white`;
    if (!prefs.colorCodeTiles) return `${base} border-border bg-surface text-text`;
    const style = POS_STYLES[pos];
    return `${base} ${style.bg} ${style.border} ${style.text}`;
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'sentencebuilder.config.title',
          defaultMessage: 'Sentence Settings',
        })}
      >
        <div className="space-y-3">
          <SettingsToggle
            label={intl.formatMessage({
              id: 'sentencebuilder.setting.posLabels',
              defaultMessage: 'Show Grammar Labels',
            })}
            isOn={prefs.showPosLabels}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, showPosLabels: !prev.showPosLabels }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'sentencebuilder.setting.colorCode',
              defaultMessage: 'Colour-Code Tiles',
            })}
            isOn={prefs.colorCodeTiles}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, colorCodeTiles: !prev.colorCodeTiles }))
            }
          />
          <SettingsToggle
            label={intl.formatMessage({
              id: 'sentencebuilder.setting.autoCap',
              defaultMessage: 'Auto-Capitalize Start',
            })}
            isOn={prefs.autoCapitalize}
            onToggle={() =>
              setPrefs((prev) => ({ ...prev, autoCapitalize: !prev.autoCapitalize }))
            }
          />
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1200}
        padding={16}
        className="bg-surface text-text border-border"
      >
        <div className="flex-1 flex flex-col w-full h-full min-h-0 overflow-y-auto gap-3 p-3 sm:p-5">
        {prefs.mode === 'build' && (
          <div className="flex flex-col gap-3 max-w-5xl mx-auto w-full">
            {/* Sentence Strip */}
            <div className="p-4 rounded-2xl border-2 border-border bg-background space-y-3">
              <div className="flex flex-wrap items-center gap-2 min-h-[60px]">
                {tiles.length === 0 ? (
                  <span className="text-sm font-semibold text-text-muted">
                    <FormattedMessage
                      id="sentencebuilder.label.empty"
                      defaultMessage="Tap words below to build your sentence..."
                    />
                  </span>
                ) : (
                  tiles.map((tile, idx) => {
                    const isSelected = tile.id === selectedTileId;
                    const displayText =
                      prefs.autoCapitalize && idx === 0 && tile.text.length > 0
                        ? tile.text[0].toUpperCase() + tile.text.slice(1)
                        : tile.text;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        data-testid={`placed-tile-${idx}`}
                        onClick={() =>
                          setSelectedTileId(isSelected ? null : tile.id)
                        }
                        className={`${renderTileClasses(tile.pos, isSelected)} flex flex-col items-center`}
                      >
                        <span>{displayText}</span>
                        {prefs.showPosLabels && (
                          <span className="text-[10px] font-bold uppercase opacity-75">
                            <FormattedMessage
                              id={`sentencebuilder.pos.${tile.pos}`}
                              defaultMessage={tile.pos}
                            />
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {selectedTileId && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMoveSelected(-1)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-muted border border-border text-xs font-bold hover:border-primary"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <FormattedMessage id="sentencebuilder.action.moveLeft" defaultMessage="Left" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveSelected(1)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-muted border border-border text-xs font-bold hover:border-primary"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <FormattedMessage id="sentencebuilder.action.moveRight" defaultMessage="Right" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveSelected}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-700 dark:text-rose-300 text-xs font-bold"
                  >
                    <X className="w-3.5 h-3.5" />
                    <FormattedMessage id="sentencebuilder.action.remove" defaultMessage="Remove" />
                  </button>
                </div>
              )}

              {evaluation.text && (
                <div
                  data-testid="sentence-preview"
                  className="pt-2 border-t border-border text-lg sm:text-xl font-black text-text"
                >
                  {evaluation.text}
                </div>
              )}
            </div>

            {/* Quality Checklist + Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { ok: evaluation.hasCapital, id: 'sentencebuilder.check.capital', label: 'Capital' },
                  { ok: evaluation.hasNoun, id: 'sentencebuilder.check.noun', label: 'Noun' },
                  { ok: evaluation.hasVerb, id: 'sentencebuilder.check.verb', label: 'Verb' },
                  { ok: evaluation.hasEndPunctuation, id: 'sentencebuilder.check.punct', label: '. ! ?' },
                ].map((item) => (
                  <span
                    key={item.id}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border ${
                      item.ok
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                        : 'bg-surface-muted border-border text-text-muted'
                    }`}
                  >
                    {item.ok && <Check className="w-3 h-3" />}
                    <FormattedMessage id={item.id} defaultMessage={item.label} />
                  </span>
                ))}
                {evaluation.isDescriptive && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300">
                    <Star className="w-3 h-3 fill-current" />
                    <FormattedMessage
                      id="sentencebuilder.badge.descriptive"
                      defaultMessage="Descriptive"
                    />
                  </span>
                )}
                {evaluation.isCompound && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-teal-500/15 border border-teal-500/40 text-teal-700 dark:text-teal-300">
                    <Star className="w-3 h-3 fill-current" />
                    <FormattedMessage
                      id="sentencebuilder.badge.compound"
                      defaultMessage="Compound"
                    />
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!evaluation.text}
                  onClick={() => handleSpeak(evaluation.text)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-xs font-bold hover:border-primary disabled:opacity-40"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <FormattedMessage id="sentencebuilder.action.speak" defaultMessage="Read" />
                </button>
                <button
                  type="button"
                  onClick={handleSurprise}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-xs font-bold hover:border-primary"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <FormattedMessage id="sentencebuilder.action.surprise" defaultMessage="Surprise" />
                </button>
                <button
                  type="button"
                  disabled={!evaluation.text}
                  onClick={handleSaveSentence}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-xs font-bold hover:border-primary disabled:opacity-40"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <FormattedMessage id="sentencebuilder.action.save" defaultMessage="Save" />
                </button>
                <button
                  type="button"
                  disabled={!evaluation.text}
                  onClick={handleCopySentence}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-xs font-bold hover:border-primary disabled:opacity-40"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <FormattedMessage
                    id={copiedNotice ? 'sentencebuilder.action.copied' : 'sentencebuilder.action.copy'}
                    defaultMessage={copiedNotice ? 'Copied!' : 'Copy'}
                  />
                </button>
                <button
                  type="button"
                  disabled={tiles.length === 0}
                  onClick={() => {
                    setTiles([]);
                    setSelectedTileId(null);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border bg-surface-muted text-xs font-bold hover:border-rose-500 disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <FormattedMessage id="sentencebuilder.action.clear" defaultMessage="Clear" />
                </button>
              </div>
            </div>

            {/* POS Tabbed Word Bank */}
            <div className="p-3.5 rounded-2xl border border-border bg-surface-muted/50 space-y-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {POS_ORDER.map((pos) => {
                  const isActive = activePos === pos;
                  const style = POS_STYLES[pos];
                  return (
                    <button
                      key={pos}
                      type="button"
                      data-testid={`pos-tab-${pos}`}
                      onClick={() => setActivePos(pos)}
                      className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                        isActive
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface text-text border-border hover:bg-background'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          isActive ? 'bg-white' : style.dot
                        }`}
                      />
                      <FormattedMessage
                        id={`sentencebuilder.pos.${pos}`}
                        defaultMessage={pos}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                {WORD_BANK[activePos].map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => handleAddTile(word, activePos)}
                    className={renderTileClasses(activePos, false)}
                  >
                    {word}
                  </button>
                ))}
              </div>

              <form onSubmit={handleAddCustomWord} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customWord}
                  onChange={(e) => setCustomWord(e.target.value)}
                  placeholder={intl.formatMessage({
                    id: 'sentencebuilder.placeholder.custom',
                    defaultMessage: 'Add your own word...',
                  })}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-border bg-surface text-text text-sm font-semibold focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-black hover:opacity-90"
                >
                  <Plus className="w-4 h-4" />
                  <FormattedMessage id="sentencebuilder.action.add" defaultMessage="Add" />
                </button>
              </form>
            </div>

            {/* Saved Notebook */}
            {prefs.savedSentences.length > 0 && (
              <div
                data-testid="saved-notebook"
                className="p-3.5 rounded-2xl border border-border bg-surface-muted/40 space-y-2"
              >
                <div className="text-xs font-black uppercase tracking-wider text-text-muted">
                  <FormattedMessage
                    id="sentencebuilder.label.notebook"
                    defaultMessage="Saved Sentences ({count})"
                    values={{ count: prefs.savedSentences.length }}
                  />
                </div>
                <div className="space-y-1.5">
                  {prefs.savedSentences.map((sentence, idx) => (
                    <div
                      key={`${idx}-${sentence}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-surface border border-border text-sm font-bold"
                    >
                      <span>{sentence}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSpeak(sentence)}
                          aria-label="Read saved sentence"
                          className="p-1.5 rounded-lg hover:bg-surface-muted text-text-muted hover:text-primary"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPrefs((prev) => ({
                              ...prev,
                              savedSentences: prev.savedSentences.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Delete saved sentence"
                          className="p-1.5 rounded-lg hover:bg-surface-muted text-text-muted hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {prefs.mode === 'scramble' && (
          <div className="flex flex-col gap-4 max-w-4xl mx-auto w-full">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {SCRAMBLE_PUZZLES.map((p, idx) => {
                const isActive = idx === scrambleIdx;
                const isDone = prefs.solvedScrambleIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadScramble(idx)}
                    className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-black transition-colors ${
                      isActive
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text border-border hover:bg-background'
                    }`}
                  >
                    {isDone && (
                      <Check
                        className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-emerald-500'}`}
                      />
                    )}
                    <span>#{idx + 1}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 rounded-2xl border-2 border-border bg-background space-y-2">
              <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-text-muted">
                <FormattedMessage
                  id="sentencebuilder.label.unscramble"
                  defaultMessage="Put the sentence in order"
                />
                <span>
                  <FormattedMessage
                    id={`sentencebuilder.difficulty.${activeScramble.difficulty}`}
                    defaultMessage={activeScramble.difficulty}
                  />
                </span>
              </div>
              <div
                data-testid="scramble-answer-strip"
                className="flex flex-wrap items-center gap-2 min-h-[56px]"
              >
                {scramblePlaced.map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => handleScrambleReturn(tile)}
                    className={renderTileClasses(tile.pos, false)}
                  >
                    {tile.text}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-border bg-surface-muted/50 flex flex-wrap gap-2 min-h-[68px]">
              {scrambleBank.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  data-testid="scramble-bank-tile"
                  onClick={() => handleScramblePick(tile)}
                  className={renderTileClasses(tile.pos, false)}
                >
                  {tile.text}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleScrambleHint}
                disabled={scrambleBank.length === 0}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-surface-muted text-xs font-bold hover:border-amber-500 disabled:opacity-40"
              >
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <FormattedMessage id="sentencebuilder.action.hint" defaultMessage="Hint" />
              </button>
              <button
                type="button"
                onClick={() => loadScramble(scrambleIdx)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-surface-muted text-xs font-bold hover:border-primary"
              >
                <Shuffle className="w-4 h-4" />
                <FormattedMessage id="sentencebuilder.action.shuffle" defaultMessage="Reset" />
              </button>
              <button
                type="button"
                disabled={scramblePlaced.length !== activeScramble.tokens.length}
                onClick={handleScrambleCheck}
                className="ml-auto flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-black disabled:opacity-40"
              >
                <Check className="w-4 h-4" />
                <FormattedMessage id="sentencebuilder.action.check" defaultMessage="Check" />
              </button>
            </div>

            {scrambleFeedback && (
              <div
                data-testid="scramble-feedback"
                className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl border-2 text-sm font-black ${
                  scrambleFeedback === 'correct'
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  {scrambleFeedback === 'correct' ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <XCircle className="w-5 h-5" />
                  )}
                  <span>
                    {scrambleFeedback === 'correct' ? (
                      formatSentenceText(activeScramble.tokens, true)
                    ) : (
                      <FormattedMessage
                        id="sentencebuilder.feedback.tryAgain"
                        defaultMessage="Not quite! Check word order and punctuation."
                      />
                    )}
                  </span>
                </div>
                {scrambleFeedback === 'correct' && (
                  <button
                    type="button"
                    onClick={() =>
                      loadScramble((scrambleIdx + 1) % SCRAMBLE_PUZZLES.length)
                    }
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black"
                  >
                    <FormattedMessage
                      id="sentencebuilder.action.nextPuzzle"
                      defaultMessage="Next Puzzle"
                    />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {prefs.mode === 'quiz' && (
          <div className="flex-1 flex flex-col items-center justify-center max-w-3xl mx-auto w-full gap-5">
            {quiz.gameState === 'menu' && (
              <div className="w-full p-6 rounded-3xl border-2 border-border bg-surface-muted/40 text-center space-y-5">
                <h2 className="text-2xl sm:text-3xl font-black text-text">
                  <FormattedMessage
                    id="sentencebuilder.quiz.heading"
                    defaultMessage="Spot the Part of Speech"
                  />
                </h2>
                <p className="text-sm font-semibold text-text-muted">
                  <FormattedMessage
                    id="sentencebuilder.quiz.subtitle"
                    defaultMessage="Identify the highlighted word in each sentence (10 questions)."
                  />
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {QUIZ_POS_CHOICES.map((pos) => (
                    <span key={pos} className={renderTileClasses(pos, false)}>
                      <FormattedMessage
                        id={`sentencebuilder.pos.${pos}`}
                        defaultMessage={pos}
                      />
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleStartQuiz}
                  className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-primary text-white font-black text-base hover:opacity-90"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <FormattedMessage id="sentencebuilder.quiz.start" defaultMessage="Start Quiz" />
                </button>
              </div>
            )}

            {quiz.gameState === 'playing' && quiz.currentQuestion && (
              <div className="w-full space-y-5">
                <div className="p-6 rounded-3xl border-2 border-border bg-background text-center flex flex-wrap items-center justify-center gap-2 text-xl sm:text-2xl font-bold">
                  {quiz.currentQuestion.tokens.map((token, idx) => {
                    const isTarget = idx === quiz.currentQuestion!.targetIndex;
                    return (
                      <span
                        key={idx}
                        data-testid={isTarget ? 'quiz-target-word' : undefined}
                        className={
                          isTarget
                            ? 'px-3 py-1 rounded-xl bg-primary text-white font-black'
                            : ''
                        }
                      >
                        {token.text}
                      </span>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {QUIZ_POS_CHOICES.map((pos) => {
                    const isAnswer = pos === quiz.currentQuestion!.answer;
                    const last = quiz.history[quiz.history.length - 1];
                    const isPicked = Boolean(quiz.feedback && last?.picked === pos);
                    let cls =
                      'p-4 rounded-2xl border-2 text-sm font-black transition-colors ';
                    if (quiz.feedback) {
                      if (isAnswer) {
                        cls += 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
                      } else if (isPicked) {
                        cls += 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
                      } else {
                        cls += 'bg-surface-muted border-border text-text-muted opacity-55';
                      }
                    } else {
                      const s = POS_STYLES[pos];
                      cls += `${s.bg} ${s.border} ${s.text} hover:border-primary`;
                    }
                    return (
                      <button
                        key={pos}
                        type="button"
                        disabled={Boolean(quiz.feedback)}
                        data-testid={`quiz-choice-${pos}`}
                        onClick={() => handleAnswerQuiz(pos)}
                        className={cls}
                      >
                        <FormattedMessage
                          id={`sentencebuilder.pos.${pos}`}
                          defaultMessage={pos}
                        />
                      </button>
                    );
                  })}
                </div>

                {quiz.feedback && (
                  <div className="flex items-center justify-between gap-3 px-5 py-3 rounded-2xl border-2 border-border bg-surface-muted">
                    <span className="text-sm font-black">
                      {quiz.feedback.isCorrect ? (
                        <FormattedMessage
                          id="sentencebuilder.feedback.correct"
                          defaultMessage="Correct!"
                        />
                      ) : (
                        <FormattedMessage
                          id="sentencebuilder.feedback.wrong"
                          defaultMessage="It is a {pos}."
                          values={{
                            pos: intl.formatMessage({
                              id: `sentencebuilder.pos.${quiz.currentQuestion.answer}`,
                              defaultMessage: quiz.currentQuestion.answer,
                            }),
                          }}
                        />
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={quiz.nextQuestion}
                      className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-black"
                    >
                      <FormattedMessage id="sentencebuilder.action.next" defaultMessage="Next" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {quiz.gameState === 'result' && (
              <QuizResultCard
                score={quiz.score}
                totalQuestions={quiz.totalQuestions}
                onMenu={quiz.resetSession}
                onReplay={handleStartQuiz}
              />
            )}
          </div>
        )}
        </div>
      </ToolPanel>
    </div>
  );
};
