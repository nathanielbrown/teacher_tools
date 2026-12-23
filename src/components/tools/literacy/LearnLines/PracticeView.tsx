import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { audioEngine, shuffle } from '@utils';
import { useSettings } from '@contexts/SettingsContext';
import { cleanTextForSpeech } from './parser';
import { buildSpeakerGenderMap } from './gender';
import {
  buildPracticeCards,
  getActsAndScenes,
  getCharacterScore,
} from './progress';
import { speakLine, stopSpeaking } from './tts';
import type {
  CharacterProgress,
  LearnLinesSettings,
  PracticeCard,
  ScriptSpeech,
} from './types';

interface PracticeViewProps {
  playTitle: string;
  characterName: string;
  speeches: ScriptSpeech[];
  progress: CharacterProgress | undefined;
  toolSettings: LearnLinesSettings;
  onToggleShuffle: () => void;
  onRecordAnswer: (
    speechId: string,
    isCorrect: boolean,
    allCharacterSpeechIds: string[]
  ) => boolean;
  onBack: () => void;
}

type CardPhase = 'cue' | 'reveal';

export const PracticeView: React.FC<PracticeViewProps> = ({
  playTitle,
  characterName,
  speeches,
  progress,
  toolSettings,
  onToggleShuffle,
  onRecordAnswer,
  onBack,
}) => {
  const intl = useIntl();
  const { settings } = useSettings();

  const [selectedAct, setSelectedAct] = useState<string>('');
  const [selectedScene, setSelectedScene] = useState<string>('');
  const [cardPhase, setCardPhase] = useState<CardPhase>('cue');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [completedBannerScore, setCompletedBannerScore] = useState<number | null>(null);

  const allCards = useMemo(
    () =>
      buildPracticeCards(speeches, characterName, {
        cueMode: toolSettings.cueMode,
      }),
    [speeches, characterName, toolSettings.cueMode]
  );

  const allSpeechIds = useMemo(
    () => allCards.map((c) => c.speech.id),
    [allCards]
  );

  const speakerGenders = useMemo(
    () => buildSpeakerGenderMap(speeches),
    [speeches]
  );

  const { acts, scenesByAct } = useMemo(
    () => getActsAndScenes(speeches, characterName),
    [speeches, characterName]
  );

  const availableScenes = useMemo(() => {
    if (selectedAct) return scenesByAct[selectedAct] ?? [];
    if (acts.length === 0) return scenesByAct.__default__ ?? [];
    return [];
  }, [acts.length, scenesByAct, selectedAct]);

  const filteredCards = useMemo(
    () =>
      buildPracticeCards(speeches, characterName, {
        act: selectedAct || undefined,
        scene: selectedScene || undefined,
        cueMode: toolSettings.cueMode,
      }),
    [speeches, characterName, selectedAct, selectedScene, toolSettings.cueMode]
  );

  const cardById = useMemo(() => {
    const map = new Map<string, PracticeCard>();
    for (const card of allCards) {
      map.set(card.speech.id, card);
    }
    return map;
  }, [allCards]);

  const scoreInfo = useMemo(
    () => getCharacterScore(progress, allCards.length),
    [progress, allCards.length]
  );

  const buildQueue = useCallback(
    (cards: PracticeCard[], excludeLearned: boolean) => {
      const learnedSet = new Set(progress?.learnedSpeechIds ?? []);
      const candidates = excludeLearned
        ? cards.filter((c) => !learnedSet.has(c.speech.id))
        : cards;
      const ids = candidates.map((c) => c.speech.id);
      return toolSettings.shuffleOrder ? shuffle(ids) : ids;
    },
    [progress?.learnedSpeechIds, toolSettings.shuffleOrder]
  );

  // Rebuild queue when character, filter, or shuffle mode changes
  useEffect(() => {
    setCompletedBannerScore(null);
    setCardPhase('cue');
    setQueueIds(buildQueue(filteredCards, true));
    // Intentionally exclude progress?.learnedSpeechIds so answering cards mutates queue incrementally
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterName, selectedAct, selectedScene, toolSettings.shuffleOrder, allCards.length]);

  const currentCard = queueIds.length > 0 ? cardById.get(queueIds[0]) ?? null : null;

  const playCueSpeech = useCallback(
    (card: PracticeCard) => {
      const textToSpeak = card.isSceneStart
        ? card.cueText
        : cleanTextForSpeech(card.cueText);

      if (!textToSpeak) return;
      const shouldMatchGender = toolSettings.matchGender ?? true;
      const gender =
        shouldMatchGender && !card.isSceneStart && card.cueSpeaker
          ? (speakerGenders.get(card.cueSpeaker) ?? 'neutral')
          : 'neutral';

      speakLine(textToSpeak, {
        rate: toolSettings.speechRate,
        voiceURI: toolSettings.voiceURI,
        maleVoiceURI: toolSettings.maleVoiceURI,
        femaleVoiceURI: toolSettings.femaleVoiceURI,
        gender,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [
      toolSettings.speechRate,
      toolSettings.voiceURI,
      toolSettings.maleVoiceURI,
      toolSettings.femaleVoiceURI,
      toolSettings.matchGender,
      speakerGenders,
    ]
  );

  const playMyLineSpeech = useCallback(
    (card: PracticeCard) => {
      const textToSpeak = cleanTextForSpeech(card.speech.text);
      if (!textToSpeak) return;
      const shouldMatchGender = toolSettings.matchGender ?? true;
      const gender = shouldMatchGender
        ? (speakerGenders.get(characterName) ?? 'neutral')
        : 'neutral';

      speakLine(textToSpeak, {
        rate: toolSettings.speechRate,
        voiceURI: toolSettings.voiceURI,
        maleVoiceURI: toolSettings.maleVoiceURI,
        femaleVoiceURI: toolSettings.femaleVoiceURI,
        gender,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    },
    [
      toolSettings.speechRate,
      toolSettings.voiceURI,
      toolSettings.maleVoiceURI,
      toolSettings.femaleVoiceURI,
      toolSettings.matchGender,
      speakerGenders,
      characterName,
    ]
  );

  // Auto-speak cue when a new card appears
  useEffect(() => {
    if (!currentCard || cardPhase !== 'cue' || completedBannerScore !== null) {
      return;
    }
    if (!toolSettings.autoSpeak) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    playCueSpeech(currentCard);
    return () => {
      stopSpeaking();
    };
  }, [currentCard, cardPhase, completedBannerScore, toolSettings.autoSpeak, playCueSpeech]);

  // Ensure TTS stops on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleReveal = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
    setCardPhase('reveal');
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const handleAnswer = useCallback(
    (isCorrect: boolean) => {
      if (!currentCard) return;
      stopSpeaking();
      setIsSpeaking(false);

      const completedRound = onRecordAnswer(
        currentCard.speech.id,
        isCorrect,
        allSpeechIds
      );

      if (isCorrect) {
        audioEngine.playTick(settings.soundTheme);
        if (completedRound) {
          const nextScore = (scoreInfo.completedRounds + 1) * 100;
          setCompletedBannerScore(nextScore);
          setQueueIds([]);
          confetti({
            particleCount: 70,
            spread: 60,
            origin: { y: 0.6 },
          });
          return;
        }
        setQueueIds((prev) => prev.slice(1));
      } else {
        setQueueIds((prev) => {
          if (prev.length <= 1) return prev;
          return [...prev.slice(1), prev[0]];
        });
      }
      setCardPhase('cue');
    },
    [
      currentCard,
      onRecordAnswer,
      allSpeechIds,
      settings.soundTheme,
      scoreInfo.completedRounds,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON')
      ) {
        return;
      }
      if (!currentCard || completedBannerScore !== null) return;

      if (cardPhase === 'cue') {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          handleReveal();
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          playCueSpeech(currentCard);
        }
      } else if (cardPhase === 'reveal') {
        if (e.key === 'ArrowRight' || e.key === '1') {
          e.preventDefault();
          handleAnswer(true);
        } else if (e.key === 'ArrowLeft' || e.key === '2') {
          e.preventDefault();
          handleAnswer(false);
        } else if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          playCueSpeech(currentCard);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, cardPhase, completedBannerScore, handleReveal, handleAnswer, playCueSpeech]);

  const handleStartNextPass = () => {
    setCompletedBannerScore(null);
    setCardPhase('cue');
    setQueueIds(buildQueue(filteredCards, false));
  };

  const handleReplayFilteredScene = () => {
    setCardPhase('cue');
    setQueueIds(buildQueue(filteredCards, false));
  };

  const handleResetFilters = () => {
    setSelectedAct('');
    setSelectedScene('');
  };

  const isFiltered = Boolean(selectedAct || selectedScene);
  const locationText = currentCard
    ? [currentCard.speech.act, currentCard.speech.scene].filter(Boolean).join(' · ')
    : '';

  return (
    <section
      className="w-full h-full flex flex-col gap-4 min-h-0"
      aria-label="Practice Lines"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onBack();
            }}
            className="p-2.5 rounded-xl bg-surface-muted border-2 border-border text-text hover:border-primary/40 active:scale-95 transition-all shrink-0"
            aria-label={intl.formatMessage({
              id: 'learnlines.back.characters',
              defaultMessage: 'Back to characters',
            })}
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-black text-text truncate">
              {characterName}
            </h1>
            <p className="text-xs font-bold text-slate-400 truncate">{playTitle}</p>
          </div>
        </div>

        {/* Filters & Shuffle */}
        <div className="flex flex-wrap items-center gap-2">
          {acts.length > 1 && (
            <select
              aria-label={intl.formatMessage({
                id: 'learnlines.filter.act',
                defaultMessage: 'Filter by Act',
              })}
              value={selectedAct}
              onChange={(e) => {
                setSelectedAct(e.target.value);
                setSelectedScene('');
              }}
              className="px-3 py-2 rounded-xl bg-surface-muted border-2 border-border text-base sm:text-xs font-bold text-text outline-none focus:border-primary max-w-[140px]"
            >
              <option value="">
                {intl.formatMessage({
                  id: 'learnlines.filter.allacts',
                  defaultMessage: 'All Acts',
                })}
              </option>
              {acts.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          )}

          {availableScenes.length > 1 && (
            <select
              aria-label={intl.formatMessage({
                id: 'learnlines.filter.scene',
                defaultMessage: 'Filter by Scene',
              })}
              value={selectedScene}
              onChange={(e) => setSelectedScene(e.target.value)}
              className="px-3 py-2 rounded-xl bg-surface-muted border-2 border-border text-base sm:text-xs font-bold text-text outline-none focus:border-primary max-w-[170px]"
            >
              <option value="">
                {intl.formatMessage({
                  id: 'learnlines.filter.allscenes',
                  defaultMessage: 'All Scenes',
                })}
              </option>
              {availableScenes.map((scene) => (
                <option key={scene} value={scene}>
                  {scene}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onToggleShuffle}
            className={`px-3 py-2 rounded-xl border-2 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
              toolSettings.shuffleOrder
                ? 'bg-primary text-white border-primary'
                : 'bg-surface-muted text-slate-500 border-border hover:border-primary/30'
            }`}
          >
            <Shuffle size={14} />
            <FormattedMessage id="learnlines.shuffle" defaultMessage="Shuffle" />
          </button>
        </div>
      </div>

      {/* Percentage Progress Bar */}
      <div className="rounded-2xl bg-surface-muted border-2 border-border p-3.5 sm:p-4 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              data-testid="learnlines-round-percent"
              className="text-lg sm:text-xl font-black text-primary tabular-nums"
            >
              {scoreInfo.roundPercent}%
            </span>
            <span className="text-xs font-bold text-slate-500">
              <FormattedMessage
                id="learnlines.progress.summary"
                defaultMessage="{learned} learned · {left} left"
                values={{
                  learned: scoreInfo.learnedCount,
                  left: scoreInfo.remainingCount,
                }}
              />
            </span>
          </div>

          <span
            data-testid="learnlines-total-score"
            className="px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-black text-text tabular-nums flex items-center gap-1.5"
          >
            <Trophy size={13} className="text-primary" />
            {scoreInfo.completedRounds > 0 ? (
              <FormattedMessage
                id="learnlines.progress.passscore"
                defaultMessage="{total}% · Pass {pass}"
                values={{
                  total: scoreInfo.totalPercent,
                  pass: scoreInfo.completedRounds + 1,
                }}
              />
            ) : (
              <FormattedMessage
                id="learnlines.progress.score"
                defaultMessage="Score: {total}%"
                values={{ total: scoreInfo.totalPercent }}
              />
            )}
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={scoreInfo.roundPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-3.5 rounded-full bg-surface border border-border overflow-hidden flex"
        >
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${scoreInfo.roundPercent}%` }}
          />
        </div>
      </div>

      {/* Main Flashcard Stage */}
      <div className="flex-1 min-h-0 flex flex-col overflow-y-auto custom-scrollbar">
        {completedBannerScore !== null ? (
          <div className="mx-auto my-auto w-full max-w-xl rounded-3xl bg-surface-muted border-2 border-success-border p-6 sm:p-8 text-center space-y-5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-success-bg text-success border-2 border-success-border flex items-center justify-center">
              <Sparkles size={32} />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl font-black text-text">
                <FormattedMessage
                  id="learnlines.complete.title"
                  defaultMessage="{score}% Complete!"
                  values={{ score: completedBannerScore }}
                />
              </h2>
              <p className="text-sm font-bold text-slate-500">
                <FormattedMessage
                  id="learnlines.complete.body"
                  defaultMessage="You knew every line! Practice again to reach {next}%."
                  values={{ next: completedBannerScore + 100 }}
                />
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleStartNextPass}
                className="px-6 py-3 rounded-2xl bg-primary text-white text-sm font-black uppercase tracking-wider flex items-center gap-2 hover:bg-primary/90 active:scale-95 transition-all"
              >
                <RotateCcw size={16} />
                <FormattedMessage
                  id="learnlines.complete.next"
                  defaultMessage="Go for {next}%"
                  values={{ next: completedBannerScore + 100 }}
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onBack();
                }}
                className="px-5 py-3 rounded-2xl bg-surface border-2 border-border text-sm font-black text-text hover:border-primary/40 active:scale-95 transition-all"
              >
                <FormattedMessage
                  id="learnlines.complete.change"
                  defaultMessage="Change Character"
                />
              </button>
            </div>
          </div>
        ) : !currentCard ? (
          <div className="mx-auto my-auto w-full max-w-xl rounded-3xl bg-surface-muted border-2 border-border p-6 sm:p-8 text-center space-y-4">
            <h2 className="text-xl font-black text-text">
              <FormattedMessage
                id="learnlines.scenedone.title"
                defaultMessage="Scene Complete!"
              />
            </h2>
            <p className="text-xs font-bold text-slate-500">
              <FormattedMessage
                id="learnlines.scenedone.body"
                defaultMessage="You finished every line in this section."
              />
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleReplayFilteredScene}
                className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 active:scale-95 transition-all"
              >
                <RotateCcw size={14} />
                <FormattedMessage
                  id="learnlines.scenedone.replay"
                  defaultMessage="Practice Scene Again"
                />
              </button>
              {isFiltered && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-5 py-2.5 rounded-xl bg-surface border-2 border-border text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 active:scale-95 transition-all"
                >
                  <FormattedMessage
                    id="learnlines.scenedone.all"
                    defaultMessage="All Scenes"
                  />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto my-auto w-full max-w-2xl flex flex-col gap-4">
            {/* Cue Card */}
            <div className="rounded-3xl bg-surface-muted border-2 border-border p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-info-bg text-info border border-info-border text-xs font-black uppercase tracking-wider">
                    {currentCard.cueSpeaker ?? (
                      <FormattedMessage
                        id="learnlines.cue.scenestart"
                        defaultMessage="Scene Start"
                      />
                    )}
                  </span>
                  {locationText && (
                    <span className="text-[11px] font-bold text-slate-400">
                      {locationText}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) {
                      stopSpeaking();
                      setIsSpeaking(false);
                    } else {
                      playCueSpeech(currentCard);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-surface border-2 border-border text-xs font-black text-text flex items-center gap-1.5 hover:border-primary/40 active:scale-95 transition-all"
                >
                  {isSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  {isSpeaking ? (
                    <FormattedMessage id="learnlines.tts.stop" defaultMessage="Stop" />
                  ) : (
                    <FormattedMessage
                      id="learnlines.tts.listen"
                      defaultMessage="Listen"
                    />
                  )}
                </button>
              </div>

              <div className="max-h-40 overflow-y-auto custom-scrollbar pr-1">
                <p className="text-base sm:text-lg font-bold text-text whitespace-pre-line leading-relaxed">
                  {currentCard.cueText}
                </p>
              </div>
            </div>

            {/* Answer / Reveal Area */}
            {cardPhase === 'cue' ? (
              <div className="rounded-3xl bg-surface border-2 border-border p-5 sm:p-6 flex flex-col items-center text-center gap-4">
                <p className="text-xs sm:text-sm font-bold text-slate-500">
                  <FormattedMessage
                    id="learnlines.cue.prompt"
                    defaultMessage="Say your line out loud, then check it."
                  />
                </p>
                <button
                  type="button"
                  onClick={handleReveal}
                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-primary text-white text-base font-black uppercase tracking-wider flex items-center justify-center gap-2.5 hover:bg-primary/90 active:scale-95 transition-all"
                >
                  <Eye size={20} />
                  <FormattedMessage
                    id="learnlines.showline"
                    defaultMessage="Show My Line"
                  />
                </button>
              </div>
            ) : (
              <div className="rounded-3xl bg-surface border-2 border-primary/40 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-black uppercase tracking-wider">
                    {characterName}
                  </span>
                  <button
                    type="button"
                    onClick={() => playMyLineSpeech(currentCard)}
                    className="px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-bold text-slate-500 hover:text-text flex items-center gap-1.5"
                  >
                    <Volume2 size={14} />
                    <FormattedMessage
                      id="learnlines.tts.hearmyline"
                      defaultMessage="Hear My Line"
                    />
                  </button>
                </div>

                <div className="max-h-48 overflow-y-auto custom-scrollbar pr-1">
                  <p className="text-base sm:text-xl font-black text-text whitespace-pre-line leading-relaxed">
                    {currentCard.speech.text}
                  </p>
                </div>

                <div className="pt-3 border-t border-border space-y-3">
                  <p className="text-xs font-black uppercase tracking-wider text-slate-400 text-center">
                    <FormattedMessage
                      id="learnlines.check.prompt"
                      defaultMessage="Did you say it right?"
                    />
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => handleAnswer(false)}
                      className="py-3.5 px-4 rounded-2xl bg-caution-bg border-2 border-caution-border text-caution text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all"
                    >
                      <XCircle size={18} />
                      <FormattedMessage
                        id="learnlines.answer.incorrect"
                        defaultMessage="Incorrect"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAnswer(true)}
                      className="py-3.5 px-4 rounded-2xl bg-success-bg border-2 border-success-border text-success text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all"
                    >
                      <CheckCircle2 size={18} />
                      <FormattedMessage
                        id="learnlines.answer.correct"
                        defaultMessage="Correct"
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
