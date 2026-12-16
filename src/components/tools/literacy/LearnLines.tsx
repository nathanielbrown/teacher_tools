import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { RotateCcw, Shuffle, Users, Volume2 } from 'lucide-react';
import {
  HelpSteps,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
  ToolPanel,
} from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { PlaySelector } from './LearnLines/PlaySelector';
import { ImportPlayModal } from './LearnLines/ImportPlayModal';
import { CharacterSelector } from './LearnLines/CharacterSelector';
import { PracticeView } from './LearnLines/PracticeView';
import { recordCardAnswer } from './LearnLines/progress';
import { getCharactersForPlay, loadShakespearePlay } from './LearnLines/shakespeareLoader';
import {
  getAvailableVoices,
  speakLine,
  stopSpeaking,
  subscribeVoicesChanged,
} from './LearnLines/tts';
import type {
  CharacterSummary,
  LearnLinesSettings,
  ProgressMap,
  SavedPlay,
  ScriptSpeech,
  ShakespeareCatalogEntry,
} from './LearnLines/types';

const DEFAULT_SETTINGS: LearnLinesSettings = {
  autoSpeak: true,
  speechRate: 0.9,
  voiceURI: 'auto',
  maleVoiceURI: 'auto',
  femaleVoiceURI: 'auto',
  shuffleOrder: false,
  cueMode: 'full',
  matchGender: true,
};

const HELP_CONTENT = (
  <HelpSteps
    titleId="learnlines.help.title"
    titleDefault="How to Use Learn Lines"
    steps={[
      {
        id: 'learnlines.help.step1',
        defaultMessage:
          'Pick a <b>Shakespeare</b> play or <b>Import</b> your own script.',
      },
      {
        id: 'learnlines.help.step2',
        defaultMessage: 'Choose the <b>Character</b> you are playing.',
      },
      {
        id: 'learnlines.help.step3',
        defaultMessage:
          'Listen to the line before yours, say your line, then tap <b>Show My Line</b>.',
      },
      {
        id: 'learnlines.help.step4',
        defaultMessage:
          'Tap <b>Correct</b> or <b>Incorrect</b>. Reach 100% and repeat for 200%, 300%, and more!',
      },
    ]}
  />
);

type ActiveView = 'plays' | 'characters' | 'practice';

export const LearnLines: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const [savedPlays, setSavedPlays] = useLocalStorage<SavedPlay[]>(
    'learnlines_plays',
    []
  );
  const [progressMap, setProgressMap] = useLocalStorage<ProgressMap>(
    'learnlines_progress',
    {}
  );
  const [toolSettings, setToolSettings] = useLocalStorage<LearnLinesSettings>(
    'learnlines_settings',
    DEFAULT_SETTINGS
  );

  const [view, setView] = useState<ActiveView>('plays');
  const [activePlayId, setActivePlayId] = useState<string | null>(null);
  const [activeSpeeches, setActiveSpeeches] = useState<ScriptSpeech[]>([]);
  const [activeCharacter, setActiveCharacter] = useState<CharacterSummary | null>(null);
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    getAvailableVoices()
  );

  useEffect(() => {
    setVoices(getAvailableVoices());
    return subscribeVoicesChanged(() => {
      setVoices(getAvailableVoices());
    });
  }, []);

  const activePlay = useMemo(
    () => savedPlays.find((p) => p.id === activePlayId) ?? null,
    [savedPlays, activePlayId]
  );

  const handleReset = useCallback(() => {
    stopSpeaking();
    setIsImportOpen(false);
    setErrorMessage(null);
    setActiveCharacter(null);
    setView('plays');
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const headerActions = useMemo(() => null, []);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const handleOpenSavedPlay = useCallback(
    async (play: SavedPlay) => {
      setErrorMessage(null);
      if (play.source === 'shakespeare' && play.slug) {
        setLoadingSlug(play.slug);
        try {
          const loaded = await loadShakespearePlay(play.slug);
          setActivePlayId(play.id);
          setActiveSpeeches(loaded.speeches);
          setActiveCharacter(null);
          setView('characters');
        } catch {
          setErrorMessage(
            intl.formatMessage({
              id: 'learnlines.error.loadplay',
              defaultMessage: 'Could not load this play. Please try again.',
            })
          );
        } finally {
          setLoadingSlug(null);
        }
        return;
      }

      setActivePlayId(play.id);
      setActiveSpeeches(play.speeches ?? []);
      setActiveCharacter(null);
      setView('characters');
    },
    [intl]
  );

  const handleOpenShakespeare = useCallback(
    async (entry: ShakespeareCatalogEntry) => {
      setErrorMessage(null);
      setLoadingSlug(entry.slug);
      try {
        const loaded = await loadShakespearePlay(entry.slug);
        const characters = getCharactersForPlay(loaded);
        const playId = `shakespeare:${entry.slug}`;

        const lightweightPlay: SavedPlay = {
          id: playId,
          title: entry.title,
          author: 'William Shakespeare',
          source: 'shakespeare',
          slug: entry.slug,
          characters,
          speechCount: loaded.speeches.length,
          createdAt: Date.now(),
        };

        setSavedPlays((prev) => {
          const exists = prev.some((p) => p.id === playId);
          if (exists) {
            return prev.map((p) => (p.id === playId ? { ...p, characters, speechCount: loaded.speeches.length } : p));
          }
          return [lightweightPlay, ...prev];
        });

        setActivePlayId(playId);
        setActiveSpeeches(loaded.speeches);
        setActiveCharacter(null);
        setView('characters');
      } catch {
        setErrorMessage(
          intl.formatMessage({
            id: 'learnlines.error.loadplay',
            defaultMessage: 'Could not load this play. Please try again.',
          })
        );
      } finally {
        setLoadingSlug(null);
      }
    },
    [intl, setSavedPlays]
  );

  const handleSaveCustomPlay = useCallback(
    (play: SavedPlay) => {
      setErrorMessage(null);
      setSavedPlays((prev) => [play, ...prev]);
      setActivePlayId(play.id);
      setActiveSpeeches(play.speeches ?? []);
      setActiveCharacter(null);
      setView('characters');
      audioEngine.playTick(settings.soundTheme);
    },
    [setSavedPlays, settings.soundTheme]
  );

  const handleDeleteSavedPlay = useCallback(
    (playId: string) => {
      setSavedPlays((prev) => prev.filter((p) => p.id !== playId));
      setProgressMap((prev) => {
        if (!(playId in prev)) return prev;
        const next = { ...prev };
        delete next[playId];
        return next;
      });
      if (activePlayId === playId) {
        setActivePlayId(null);
        setActiveSpeeches([]);
        setActiveCharacter(null);
        setView('plays');
      }
    },
    [activePlayId, setProgressMap, setSavedPlays]
  );

  const handleSelectCharacter = useCallback((character: CharacterSummary) => {
    stopSpeaking();
    setActiveCharacter(character);
    setView('practice');
  }, []);

  const handleRecordAnswer = useCallback(
    (
      speechId: string,
      isCorrect: boolean,
      allCharacterSpeechIds: string[]
    ): boolean => {
      if (!activePlayId || !activeCharacter) return false;

      let completedRound = false;
      setProgressMap((prev) => {
        const playProg = prev[activePlayId] ?? {};
        const charProg = playProg[activeCharacter.name];
        const { nextProgress, completedFullRound } = recordCardAnswer(
          charProg,
          speechId,
          isCorrect,
          allCharacterSpeechIds
        );
        completedRound = completedFullRound;
        return {
          ...prev,
          [activePlayId]: {
            ...playProg,
            [activeCharacter.name]: nextProgress,
          },
        };
      });

      return completedRound;
    },
    [activePlayId, activeCharacter, setProgressMap]
  );

  const handleResetCharacterProgress = useCallback(() => {
    if (!activePlayId || !activeCharacter) return;
    stopSpeaking();
    setProgressMap((prev) => {
      const playProg = prev[activePlayId];
      if (!playProg) return prev;
      const nextPlayProg = { ...playProg };
      delete nextPlayProg[activeCharacter.name];
      return {
        ...prev,
        [activePlayId]: nextPlayProg,
      };
    });
    audioEngine.playTick(settings.soundTheme);
  }, [activeCharacter, activePlayId, setProgressMap, settings.soundTheme]);

  const sortedVoices = useMemo(
    () =>
      [...voices].sort((a, b) => {
        const aGb = a.lang.toLowerCase().includes('gb') ? 0 : 1;
        const bGb = b.lang.toLowerCase().includes('gb') ? 0 : 1;
        if (aGb !== bGb) return aGb - bGb;
        return a.name.localeCompare(b.name);
      }),
    [voices]
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'learnlines.settings.title',
          defaultMessage: 'Settings',
        })}
      >
        <div className="space-y-5">
          <SettingsToggle
            label={
              <FormattedMessage
                id="learnlines.settings.autospeak"
                defaultMessage="Auto-Read Cue"
              />
            }
            isOn={toolSettings.autoSpeak}
            onToggle={() =>
              setToolSettings((prev) => ({ ...prev, autoSpeak: !prev.autoSpeak }))
            }
            icon={<Volume2 size={16} className="text-primary" />}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="learnlines.settings.shuffle"
                defaultMessage="Shuffle Lines"
              />
            }
            isOn={toolSettings.shuffleOrder}
            onToggle={() =>
              setToolSettings((prev) => ({
                ...prev,
                shuffleOrder: !prev.shuffleOrder,
              }))
            }
            icon={<Shuffle size={16} className="text-primary" />}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="learnlines.settings.matchgender"
                defaultMessage="Match Actor Voice"
              />
            }
            isOn={toolSettings.matchGender ?? true}
            onToggle={() =>
              setToolSettings((prev) => ({
                ...prev,
                matchGender: !(prev.matchGender ?? true),
              }))
            }
            icon={<Users size={16} className="text-primary" />}
          />

          <RangeSlider
            label={
              <FormattedMessage
                id="learnlines.settings.speed"
                defaultMessage="Voice Speed"
              />
            }
            min={0.7}
            max={1.4}
            step={0.1}
            value={toolSettings.speechRate}
            displayValue={`${toolSettings.speechRate.toFixed(1)}x`}
            onChange={(val) =>
              setToolSettings((prev) => ({ ...prev, speechRate: val }))
            }
          />

          {/* Cue Length */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block">
              <FormattedMessage
                id="learnlines.settings.cuelength"
                defaultMessage="Cue Length"
              />
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setToolSettings((prev) => ({ ...prev, cueMode: 'full' }))
                }
                className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all ${
                  toolSettings.cueMode === 'full'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-slate-500 border-border hover:border-primary/30'
                }`}
              >
                <FormattedMessage
                  id="learnlines.settings.cue.full"
                  defaultMessage="Full Line"
                />
              </button>
              <button
                type="button"
                onClick={() =>
                  setToolSettings((prev) => ({ ...prev, cueMode: 'last2' }))
                }
                className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 transition-all ${
                  toolSettings.cueMode === 'last2'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-slate-500 border-border hover:border-primary/30'
                }`}
              >
                <FormattedMessage
                  id="learnlines.settings.cue.last2"
                  defaultMessage="Last 2 Lines"
                />
              </button>
            </div>
          </div>

          {/* Voice Selection */}
          {(toolSettings.matchGender ?? true) ? (
            <div className="space-y-4">
              {/* Male Voice */}
              <div className="space-y-2">
                <label
                  htmlFor="learnlines-male-voice-select"
                  className="text-[10px] font-black uppercase tracking-widest text-slate-400 block"
                >
                  <FormattedMessage
                    id="learnlines.settings.voice.male"
                    defaultMessage="Male Voice"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="learnlines-male-voice-select"
                    value={toolSettings.maleVoiceURI ?? 'auto'}
                    onChange={(e) =>
                      setToolSettings((prev) => ({
                        ...prev,
                        maleVoiceURI: e.target.value,
                      }))
                    }
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-surface border-2 border-border text-xs font-bold text-text outline-none focus:border-primary"
                  >
                    <option value="auto">
                      {intl.formatMessage({
                        id: 'learnlines.settings.voice.auto',
                        defaultMessage: 'Auto (British English · Google first)',
                      })}
                    </option>
                    {sortedVoices.map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      speakLine(
                        intl.formatMessage({
                          id: 'learnlines.settings.voice.sample',
                          defaultMessage:
                            'To be, or not to be, that is the question.',
                        }),
                        {
                          rate: toolSettings.speechRate,
                          voiceURI: toolSettings.voiceURI,
                          maleVoiceURI: toolSettings.maleVoiceURI,
                          femaleVoiceURI: toolSettings.femaleVoiceURI,
                          gender: 'male',
                        }
                      )
                    }
                    className="p-2.5 rounded-xl bg-surface border-2 border-border text-text hover:border-primary/40 active:scale-95 transition-all shrink-0"
                    aria-label={intl.formatMessage({
                      id: 'learnlines.settings.voice.test',
                      defaultMessage: 'Test Voice',
                    })}
                    title={intl.formatMessage({
                      id: 'learnlines.settings.voice.test',
                      defaultMessage: 'Test Voice',
                    })}
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
              </div>

              {/* Female Voice */}
              <div className="space-y-2">
                <label
                  htmlFor="learnlines-female-voice-select"
                  className="text-[10px] font-black uppercase tracking-widest text-slate-400 block"
                >
                  <FormattedMessage
                    id="learnlines.settings.voice.female"
                    defaultMessage="Female Voice"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="learnlines-female-voice-select"
                    value={toolSettings.femaleVoiceURI ?? 'auto'}
                    onChange={(e) =>
                      setToolSettings((prev) => ({
                        ...prev,
                        femaleVoiceURI: e.target.value,
                      }))
                    }
                    className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-surface border-2 border-border text-xs font-bold text-text outline-none focus:border-primary"
                  >
                    <option value="auto">
                      {intl.formatMessage({
                        id: 'learnlines.settings.voice.auto',
                        defaultMessage: 'Auto (British English · Google first)',
                      })}
                    </option>
                    {sortedVoices.map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name} ({voice.lang})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      speakLine(
                        intl.formatMessage({
                          id: 'learnlines.settings.voice.sample',
                          defaultMessage:
                            'To be, or not to be, that is the question.',
                        }),
                        {
                          rate: toolSettings.speechRate,
                          voiceURI: toolSettings.voiceURI,
                          maleVoiceURI: toolSettings.maleVoiceURI,
                          femaleVoiceURI: toolSettings.femaleVoiceURI,
                          gender: 'female',
                        }
                      )
                    }
                    className="p-2.5 rounded-xl bg-surface border-2 border-border text-text hover:border-primary/40 active:scale-95 transition-all shrink-0"
                    aria-label={intl.formatMessage({
                      id: 'learnlines.settings.voice.test',
                      defaultMessage: 'Test Voice',
                    })}
                    title={intl.formatMessage({
                      id: 'learnlines.settings.voice.test',
                      defaultMessage: 'Test Voice',
                    })}
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label
                htmlFor="learnlines-voice-select"
                className="text-[10px] font-black uppercase tracking-widest text-slate-400 block"
              >
                <FormattedMessage
                  id="learnlines.settings.voice"
                  defaultMessage="Voice"
                />
              </label>
              <select
                id="learnlines-voice-select"
                value={toolSettings.voiceURI}
                onChange={(e) =>
                  setToolSettings((prev) => ({
                    ...prev,
                    voiceURI: e.target.value,
                  }))
                }
                className="w-full px-3 py-2.5 rounded-xl bg-surface border-2 border-border text-xs font-bold text-text outline-none focus:border-primary"
              >
                <option value="auto">
                  {intl.formatMessage({
                    id: 'learnlines.settings.voice.auto',
                    defaultMessage: 'Auto (British English · Google first)',
                  })}
                </option>
                {sortedVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() =>
                  speakLine(
                    intl.formatMessage({
                      id: 'learnlines.settings.voice.sample',
                      defaultMessage:
                        'To be, or not to be, that is the question.',
                    }),
                    {
                      rate: toolSettings.speechRate,
                      voiceURI: toolSettings.voiceURI,
                    }
                  )
                }
                className="w-full py-2.5 rounded-xl bg-surface border-2 border-border text-xs font-black text-text flex items-center justify-center gap-2 hover:border-primary/40 active:scale-95 transition-all"
              >
                <Volume2 size={14} />
                <FormattedMessage
                  id="learnlines.settings.voice.test"
                  defaultMessage="Test Voice"
                />
              </button>
            </div>
          )}

          {/* Reset Character Progress */}
          {activePlay && activeCharacter && (
            <div className="pt-2 border-t border-border">
              <button
                type="button"
                onClick={handleResetCharacterProgress}
                className="w-full py-2.5 px-3 rounded-xl bg-caution-bg border-2 border-caution-border text-caution text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 active:scale-95 transition-all"
              >
                <RotateCcw size={14} />
                <FormattedMessage
                  id="learnlines.settings.resetrole"
                  defaultMessage="Reset {name} Score"
                  values={{ name: activeCharacter.name }}
                />
              </button>
            </div>
          )}
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1140}
        padding={isMobile ? 12 : 24}
        className="p-4 sm:p-6 bg-surface text-text border-border"
      >
        <div className="w-full h-full flex flex-col min-h-0">
          {view === 'plays' && (
            <PlaySelector
              savedPlays={savedPlays}
              progressMap={progressMap}
              loadingSlug={loadingSlug}
              errorMessage={errorMessage}
              onOpenSavedPlay={(play) => void handleOpenSavedPlay(play)}
              onDeleteSavedPlay={handleDeleteSavedPlay}
              onOpenShakespeare={(entry) => void handleOpenShakespeare(entry)}
              onOpenImport={() => setIsImportOpen(true)}
            />
          )}

          {view === 'characters' && activePlay && (
            <CharacterSelector
              play={activePlay}
              progressMap={progressMap}
              onSelectCharacter={handleSelectCharacter}
              onBack={() => {
                setActiveCharacter(null);
                setView('plays');
              }}
            />
          )}

          {view === 'practice' && activePlay && activeCharacter && (
            <PracticeView
              playTitle={activePlay.title}
              characterName={activeCharacter.name}
              speeches={activeSpeeches}
              progress={progressMap[activePlay.id]?.[activeCharacter.name]}
              toolSettings={toolSettings}
              onToggleShuffle={() =>
                setToolSettings((prev) => ({
                  ...prev,
                  shuffleOrder: !prev.shuffleOrder,
                }))
              }
              onRecordAnswer={handleRecordAnswer}
              onBack={() => {
                stopSpeaking();
                setView('characters');
              }}
            />
          )}
        </div>
      </ToolPanel>

      <ImportPlayModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSavePlay={handleSaveCustomPlay}
      />
    </div>
  );
};
