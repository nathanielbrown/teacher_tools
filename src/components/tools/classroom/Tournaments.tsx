import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Trophy, Users, Play, RotateCcw, Trash2, TrendingUp, Check } from 'lucide-react';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, ClassPanel, HelpSteps } from '@shared';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, navigateTo } from '@utils';
import {
  generateDoubleElimination,
  generateSingleElimination,
} from './Tournaments/bracketLogic';
import { EloManager } from './Tournaments/EloManager';
import { BracketManager } from './Tournaments/BracketManager';
import { BracketMatch, Tournament, TournamentStep, TournamentType } from './Tournaments/types';

const TOURNAMENT_TYPE_OPTIONS: {
  id: TournamentType;
  label: string;
  Icon: typeof Trophy;
}[] = [
  { id: 'single', label: 'Single', Icon: Trophy },
  { id: 'double', label: 'Double', Icon: RotateCcw },
  { id: 'elo', label: 'Ranking', Icon: TrendingUp },
];

const TOURNAMENT_HELP = <HelpSteps prefix="tournaments" stepCount={4} />;

export const Tournaments: React.FC = () => {
  const { settings, updateClass } = useSettings();
  const isMobile = useIsMobile(1024);
  const [tournaments, setTournaments] = useLocalStorage<Tournament[]>('tournaments_list', []);
  const [activeTournamentId, setActiveTournamentId] = useLocalStorage<string | null>(
    'tournaments_active_id',
    null
  );
  const [step, setStep] = useState<TournamentStep>('setup');
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('blank');
  const [isClassPanelOpen, setIsClassPanelOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const tournamentIdCounter = useRef(0);

  useEffect(() => {
    if (tournamentIdCounter.current === 0) {
      tournamentIdCounter.current = Date.now();
    }
  }, []);

  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === activeTournamentId),
    [tournaments, activeTournamentId]
  );

  useEffect(() => {
    if (activeTournament) {
      setSelectedClassId(activeTournament.classId || 'blank');
      setStep(activeTournament.step || 'setup');
      setSelectedStudents(activeTournament.participants || []);
    } else {
      setStep('setup');
      setSelectedStudents([]);
    }
  }, [activeTournamentId, activeTournament]);

  const deleteTournament = useCallback(() => {
    if (!activeTournamentId) return;
    if (
      typeof window.confirm === 'function' &&
      !window.confirm('Are you sure you want to delete this tournament? This cannot be undone.')
    ) {
      return;
    }
    setTournaments((prev) => prev.filter((t) => t.id !== activeTournamentId));
    setActiveTournamentId(null);
    audioEngine.playTick(settings.soundTheme);
  }, [activeTournamentId, setTournaments, setActiveTournamentId, settings.soundTheme]);

  const addTournament = useCallback(() => {
    let nextNum = 1;
    const existingNames = tournaments.map((t) => t.name);
    while (existingNames.includes(`Tournament ${nextNum}`)) nextNum++;
    const newTournament: Tournament = {
      id: (tournamentIdCounter.current++).toString(),
      name: `Tournament ${nextNum}`,
      type: 'elo',
      step: 'setup',
      participants: [],
      classId: settings.classes[0]?.id || '',
    };
    setTournaments([...tournaments, newTournament]);
    setActiveTournamentId(newTournament.id);
    audioEngine.playTick(settings.soundTheme);
  }, [tournaments, settings.classes, settings.soundTheme, setTournaments, setActiveTournamentId]);

  useEffect(() => {
    if (activeTournamentId && activeTournament) {
      const currentParticipants = activeTournament.participants || [];
      const currentClassId = activeTournament.classId || 'blank';
      if (
        JSON.stringify(currentParticipants) !== JSON.stringify(selectedStudents) ||
        currentClassId !== selectedClassId
      ) {
        setTournaments((prev) =>
          prev.map((t) =>
            t.id === activeTournamentId
              ? { ...t, participants: selectedStudents, classId: selectedClassId }
              : t
          )
        );
      }
    }
  }, [selectedStudents, selectedClassId, activeTournamentId, setTournaments, activeTournament]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2 italic">
        {isMobile && step === 'setup' && (
          <button
            type="button"
            onClick={() => {
              setIsClassPanelOpen((prev) => !prev);
              audioEngine.playTick(settings.soundTheme);
            }}
            className={`min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 rounded-xl border-2 transition-all ${
              isClassPanelOpen
                ? 'bg-primary border-primary text-white'
                : 'bg-surface border-border text-primary'
            }`}
            aria-label="Toggle class roster"
          >
            <Users size={16} strokeWidth={2.5} />
          </button>
        )}
        <div className="flex bg-surface p-1 rounded-2xl border-2 border-border">
          <select
            value={activeTournamentId || ''}
            onChange={(e) =>
              e.target.value === 'new' ? addTournament() : setActiveTournamentId(e.target.value)
            }
            className="max-w-[140px] sm:max-w-[200px] truncate px-2.5 sm:px-6 py-1.5 sm:py-2 bg-transparent rounded-xl font-black text-base sm:text-[10px] text-text outline-none transition-all uppercase tracking-wider cursor-pointer"
          >
            <option value="" disabled>
              Active Session
            </option>
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value="new" className="text-primary font-black">
              + Start New
            </option>
          </select>
        </div>
      </div>
    ),
    [activeTournamentId, tournaments, addTournament, setActiveTournamentId, isMobile, step, isClassPanelOpen, settings.soundTheme]
  );

  useToolHeader({
    help: TOURNAMENT_HELP,
    actions: headerActions,
  });

  const initiateTournament = () => {
    if (!selectedStudents.length) return;
    audioEngine.playTick(settings.soundTheme);

    const type = activeTournament?.type || 'elo';

    if (type === 'elo') {
      setTournaments((prev) =>
        prev.map((t) => {
          if (t.id !== activeTournamentId) return t;
          return {
            ...t,
            step: 'active',
            participants: selectedStudents,
            eloRatings:
              t.eloRatings && Object.keys(t.eloRatings).length > 0 ? t.eloRatings : {},
            eloHistory: t.eloHistory && t.eloHistory.length > 0 ? t.eloHistory : [],
          };
        })
      );
      setStep('active');
      return;
    }

    if (activeTournament?.matches && activeTournament.matches.length > 0) {
      setTournaments((prev) =>
        prev.map((t) => (t.id === activeTournamentId ? { ...t, step: 'active' } : t))
      );
      setStep('active');
      return;
    }

    let matches: BracketMatch[] = [];
    if (type === 'single') {
      matches = generateSingleElimination(selectedStudents);
    } else if (type === 'double') {
      matches = generateDoubleElimination(selectedStudents);
    }

    setTournaments((prev) =>
      prev.map((t) =>
        t.id === activeTournamentId
          ? { ...t, step: 'active', participants: selectedStudents, matches }
          : t
      )
    );
    setStep('active');
  };

  const activeClassStudents =
    settings.classes.find((c) => c.id === selectedClassId)?.students || [];

  const handleReturnToSetup = () => {
    setTournaments((prev) =>
      prev.map((t) => (t.id === activeTournamentId ? { ...t, step: 'setup' } : t))
    );
    setStep('setup');
  };

  const isResumeReady =
    (activeTournament?.type === 'elo' && (activeTournament.eloHistory?.length ?? 0) > 0) ||
    (activeTournament?.matches?.length ?? 0) > 0;

  return (
    <div
      className="flex h-full w-full italic overflow-hidden transition-all duration-500 ease-in-out"
      style={{ gap: step === 'setup' && !isMobile ? '2rem' : '0' }}
    >
      <ClassPanel
        isOpen={step === 'setup' && (isMobile ? isClassPanelOpen : true)}
        hideClose={!isMobile}
        onClose={() => setIsClassPanelOpen(false)}
        selectedClassId={selectedClassId}
        onClassChange={setSelectedClassId}
        students={
          settings.classes.find((c) => c.id === selectedClassId)?.students ||
          (selectedClassId === 'blank' ? selectedStudents : [])
        }
        onStudentsChange={(students) => {
          setSelectedStudents(students);
          const cls = settings.classes.find((c) => c.id === selectedClassId);
          if (cls) updateClass({ ...cls, students });
        }}
        onManageClasses={() => navigateTo('/config/classes')}
      />

      <ToolPanel alignTop fluid baseWidth={isMobile ? 440 : 1200} baseHeight={800} padding={isMobile ? 12 : 40}>
        <div className="w-full flex flex-col relative z-10 h-full overflow-hidden">
          {!activeTournament ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-12 relative overflow-hidden group">
              <div className="tool-grid-bg opacity-20 pointer-events-none" />
              <div className="relative w-48 h-48 rounded-card bg-primary flex items-center justify-center text-white border-[12px] border-white rotate-3">
                <Trophy size={96} strokeWidth={1} />
              </div>
              <div className="text-center space-y-4">
                <h2 className="text-5xl font-black text-text uppercase tracking-tighter italic leading-none">
                  Tournament Maker
                </h2>
                <p className="text-[11px] font-black text-neutral-400 uppercase tracking-[0.5em] mt-4">
                  Make a new game or leaderboard
                </p>
              </div>
              <button
                onClick={addTournament}
                className="h-20 px-16 bg-primary text-white rounded-card font-black text-xl lg:text-lg uppercase tracking-[0.2em] hover:bg-dark-bg transition-all active:scale-95 border-8 border-white"
              >
                Start
              </button>
            </div>
          ) : step === 'setup' ? (
            <div className="flex-1 flex flex-col gap-6 relative overflow-hidden group">
              {/* Tournament Config */}
              <div className="flex flex-col bg-surface/40 backdrop-blur-md rounded-card border-4 border-white shrink-0 relative z-10 overflow-hidden">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-6 p-6 lg:p-8">
                  <div className="flex-1 flex items-center gap-6">
                    <div className="w-16 h-16 rounded-[2rem] bg-primary flex items-center justify-center text-white shrink-0">
                      <Trophy size={32} strokeWidth={3} />
                    </div>
                    <div className="flex-1">
                      <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 block">
                        Tournament Name
                      </span>
                      <div className="relative group/input">
                        <input
                          type="text"
                          value={activeTournament.name || ''}
                          onChange={(e) =>
                            setTournaments((prev) =>
                              prev.map((t) =>
                                t.id === activeTournamentId
                                  ? { ...t, name: e.target.value }
                                  : t
                              )
                            )
                          }
                          className="w-full text-3xl font-black text-text uppercase tracking-tight bg-surface/60 border-4 border-white focus:border-indigo-500 focus:bg-surface rounded-[1.5rem] px-5 py-3 outline-none transition-all placeholder:text-slate-200"
                          placeholder="Enter Tournament Name..."
                        />
                      </div>
                    </div>
                  </div>

                  <div className="hidden lg:block w-px h-16 bg-surface/50 mx-2" />

                  <div className="flex-1 flex flex-col lg:justify-center">
                    <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-1.5 block lg:hidden">
                      Tournament Type
                    </span>
                    <div className="flex gap-2">
                      {TOURNAMENT_TYPE_OPTIONS.map(({ id, label, Icon }) => {
                        const isDisabled = (activeTournament.matches?.length ?? 0) > 0;

                        return (
                          <button
                            key={id}
                            disabled={isDisabled}
                            onClick={() => {
                              setTournaments((prev) =>
                                prev.map((curr) =>
                                  curr.id === activeTournamentId ? { ...curr, type: id } : curr
                                )
                              );
                              audioEngine.playTick(settings.soundTheme);
                            }}
                            className={`flex-1 flex items-center justify-center gap-3 px-4 py-6 lg:py-4 rounded-[1.5rem] font-black text-xl lg:text-xs uppercase tracking-widest transition-all ${
                              (activeTournament.type || 'elo') === id
                                ? 'bg-primary text-white scale-105'
                                : isDisabled
                                  ? 'bg-background border-4 border-border text-slate-200 cursor-not-allowed opacity-50'
                                  : 'bg-surface border-4 border-white text-neutral-400 hover:border-primary/20 hover:text-primary'
                            }`}
                          >
                            <Icon size={isMobile ? 24 : 16} /> {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="h-px bg-surface/50" />

                <div className="flex items-center justify-between px-8 py-6 bg-surface/20">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-surface flex items-center justify-center text-primary border-2 border-border">
                      <Users size={24} strokeWidth={3} />
                    </div>
                    <div className="flex flex-col">
                      <h3 className="text-3xl font-black text-text uppercase tracking-tight leading-none">
                        Players
                      </h3>
                      <span className="text-xs font-black text-neutral-400 uppercase tracking-widest mt-1">
                        Select participants
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <button
                      onClick={() => {
                        setSelectedStudents(activeClassStudents);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      className="px-8 py-4 bg-surface border-2 border-border rounded-xl text-xs font-black text-neutral-400 uppercase tracking-widest hover:border-primary/20 hover:text-primary transition-all"
                    >
                      All
                    </button>
                    <div className="h-14 px-8 bg-surface/60 rounded-full flex items-center justify-center text-xs font-black text-neutral-400 uppercase tracking-[0.2em] border-2 border-white">
                      <span className="text-primary mr-2">{selectedStudents.length}</span> Selected
                    </div>
                  </div>
                </div>
              </div>

              {/* Participant Grid */}
              <div className="flex-1 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto pr-2 no-scrollbar relative z-10 pb-4">
                {activeClassStudents.map((student, i) => {
                  const isSelected = selectedStudents.includes(student);
                  return (
                    <button
                      key={`${student}-${i}`}
                      onClick={() => {
                        if (isSelected) {
                          setSelectedStudents((prev) => prev.filter((name) => name !== student));
                        } else {
                          setSelectedStudents((prev) => [...prev, student]);
                        }
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      className={`p-3 min-h-[4rem] rounded-2xl border-4 transition-none group/item flex items-center gap-3 ${
                        isSelected
                          ? 'bg-primary border-indigo-600 text-white'
                          : 'bg-surface border-white text-text/80 hover:border-slate-50'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 shrink-0 rounded-xl flex items-center justify-center text-xs font-black ${
                          isSelected
                            ? 'bg-surface/20 text-white'
                            : 'bg-background text-slate-300'
                        }`}
                      >
                        {i + 1}
                      </div>
                      <span className="text-sm lg:text-base font-black uppercase tracking-tight whitespace-normal break-words leading-tight flex-1 text-left line-clamp-2">
                        {student}
                      </span>
                      {isSelected && <Check size={18} strokeWidth={4} />}
                    </button>
                  );
                })}
              </div>

              {/* Bottom Actions */}
              <div className="shrink-0 flex justify-center items-center gap-4 pb-2">
                <button
                  onClick={deleteTournament}
                  className="h-14 px-8 bg-surface border-4 border-white text-neutral-400 rounded-2xl font-black uppercase tracking-widest text-xs hover:text-caution transition-all active:scale-95 flex items-center gap-2"
                >
                  <Trash2 size={16} /> Delete
                </button>
                <button
                  onClick={initiateTournament}
                  disabled={selectedStudents.length < 2}
                  className="h-14 px-14 bg-primary text-white rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-dark-bg transition-all active:scale-95 border-4 border-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Play size={18} fill="currentColor" className="inline mr-3" />
                  {isResumeReady ? 'Resume' : 'Start'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0 italic overflow-hidden">
              {activeTournament.type === 'elo' ? (
                <EloManager
                  participants={activeTournament.participants}
                  eloRatings={activeTournament.eloRatings || {}}
                  setEloRatings={(updater) =>
                    setTournaments((prev) =>
                      prev.map((t) =>
                        t.id === activeTournamentId
                          ? {
                              ...t,
                              eloRatings:
                                typeof updater === 'function'
                                  ? updater(t.eloRatings || {})
                                  : updater,
                            }
                          : t
                      )
                    )
                  }
                  eloHistory={activeTournament.eloHistory || []}
                  setEloHistory={(updater) =>
                    setTournaments((prev) =>
                      prev.map((t) =>
                        t.id === activeTournamentId
                          ? {
                              ...t,
                              eloHistory:
                                typeof updater === 'function'
                                  ? updater(t.eloHistory || [])
                                  : updater,
                            }
                          : t
                      )
                    )
                  }
                  onBack={handleReturnToSetup}
                  isMobile={isMobile}
                />
              ) : (
                <BracketManager
                  tournament={activeTournament}
                  setTournaments={setTournaments}
                  activeTournamentId={activeTournamentId}
                  onBack={handleReturnToSetup}
                />
              )}
            </div>
          )}
        </div>
      </ToolPanel>
    </div>
  );
};
