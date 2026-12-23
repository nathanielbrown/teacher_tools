import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Trophy,
  Users,
  Play,
  RotateCcw,
  Trash2,
  TrendingUp,
  Check,
  Plus,
  Shuffle,
  AlertCircle,
} from 'lucide-react';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, ClassPanel, HelpSteps, ModalDialog } from '@shared';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, navigateTo, shuffle } from '@utils';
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
  subtitle: string;
  Icon: typeof Trophy;
}[] = [
  { id: 'single', label: 'Single', subtitle: '1 loss & out', Icon: Trophy },
  { id: 'double', label: 'Double', subtitle: '2nd chance', Icon: RotateCcw },
  { id: 'elo', label: 'Ranking', subtitle: 'Elo ladder', Icon: TrendingUp },
];

const TOURNAMENT_HELP = <HelpSteps prefix="tournaments" stepCount={4} />;

type ConfirmAction = 'delete' | 'reset' | null;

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
  const [shouldShuffleSeed, setShouldShuffleSeed] = useState(true);
  const [quickAddName, setQuickAddName] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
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

  // Sync local view state only when switching to a different active tournament.
  const syncedTournamentIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (syncedTournamentIdRef.current === activeTournamentId) return;
    syncedTournamentIdRef.current = activeTournamentId;

    if (activeTournament) {
      const nextClassId = activeTournament.classId || 'blank';
      setSelectedClassId(nextClassId);
      setStep(activeTournament.step || 'setup');
      setSelectedStudents(activeTournament.participants || []);
    } else {
      setSelectedClassId(settings.classes[0]?.id || 'blank');
      setStep('setup');
      setSelectedStudents([]);
    }
  }, [activeTournamentId, activeTournament, settings.classes]);

  const rosterStudents = useMemo(() => {
    if (selectedClassId === 'blank') {
      return activeTournament?.customRoster ?? selectedStudents;
    }
    return settings.classes.find((c) => c.id === selectedClassId)?.students ?? [];
  }, [selectedClassId, settings.classes, activeTournament, selectedStudents]);

  const hasBracketProgress = (activeTournament?.matches?.length ?? 0) > 0;
  const hasEloProgress =
    activeTournament?.type === 'elo' && (activeTournament.eloHistory?.length ?? 0) > 0;
  const isResumeReady = hasBracketProgress || hasEloProgress;

  const updateActiveTournament = useCallback(
    (updater: (t: Tournament) => Tournament) => {
      if (!activeTournamentId) return;
      setTournaments((prev) =>
        prev.map((t) => (t.id === activeTournamentId ? updater(t) : t))
      );
    },
    [activeTournamentId, setTournaments]
  );

  const performDeleteTournament = useCallback(() => {
    if (!activeTournamentId) return;
    const remaining = tournaments.filter((t) => t.id !== activeTournamentId);
    setTournaments(remaining);
    setActiveTournamentId(remaining[0]?.id ?? null);
    setConfirmAction(null);
    audioEngine.playTick(settings.soundTheme);
  }, [
    activeTournamentId,
    tournaments,
    setTournaments,
    setActiveTournamentId,
    settings.soundTheme,
  ]);

  const performResetProgress = useCallback(() => {
    if (!activeTournamentId) return;
    setTournaments((prev) =>
      prev.map((t) =>
        t.id === activeTournamentId
          ? {
              ...t,
              step: 'setup',
              matches: [],
              eloRatings: {},
              eloHistory: [],
            }
          : t
      )
    );
    setStep('setup');
    setConfirmAction(null);
    audioEngine.playTick(settings.soundTheme);
  }, [activeTournamentId, setTournaments, settings.soundTheme]);

  const addTournament = useCallback(() => {
    let nextNum = 1;
    const existingNames = tournaments.map((t) => t.name);
    while (existingNames.includes(`Tournament ${nextNum}`)) nextNum++;

    const defaultClass = settings.classes[0];
    const defaultClassId = defaultClass?.id || 'blank';
    const defaultParticipants = defaultClass?.students ? [...defaultClass.students] : [];

    const newTournament: Tournament = {
      id: (tournamentIdCounter.current++).toString(),
      name: `Tournament ${nextNum}`,
      type: 'single',
      step: 'setup',
      participants: defaultParticipants,
      classId: defaultClassId,
      customRoster: defaultClassId === 'blank' ? [] : undefined,
    };

    setTournaments((prev) => [...prev, newTournament]);
    setActiveTournamentId(newTournament.id);
    setSelectedClassId(defaultClassId);
    setSelectedStudents(defaultParticipants);
    setStep('setup');
    syncedTournamentIdRef.current = newTournament.id;
    audioEngine.playTick(settings.soundTheme);
  }, [
    tournaments,
    settings.classes,
    settings.soundTheme,
    setTournaments,
    setActiveTournamentId,
  ]);

  // Persist selected participants & classId changes back onto the active tournament.
  useEffect(() => {
    if (!activeTournamentId || !activeTournament) return;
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
  }, [selectedStudents, selectedClassId, activeTournamentId, activeTournament, setTournaments]);

  const handleClassChange = useCallback(
    (newClassId: string) => {
      setSelectedClassId(newClassId);
      if (hasBracketProgress) return;

      if (newClassId === 'blank') {
        setSelectedStudents(activeTournament?.customRoster ?? []);
      } else {
        const cls = settings.classes.find((c) => c.id === newClassId);
        setSelectedStudents(cls ? [...cls.students] : []);
      }
    },
    [hasBracketProgress, activeTournament, settings.classes]
  );

  const handleRosterStudentsChange = useCallback(
    (nextStudents: string[]) => {
      const prevSet = new Set(rosterStudents);
      const nextSet = new Set(nextStudents);

      setSelectedStudents((prevSelected) => {
        const kept = prevSelected.filter((name) => nextSet.has(name));
        const added = nextStudents.filter((name) => !prevSet.has(name));
        return Array.from(new Set([...kept, ...added]));
      });

      if (selectedClassId === 'blank') {
        updateActiveTournament((t) => ({ ...t, customRoster: nextStudents }));
      } else {
        const cls = settings.classes.find((c) => c.id === selectedClassId);
        if (cls) updateClass({ ...cls, students: nextStudents });
      }
    },
    [rosterStudents, selectedClassId, settings.classes, updateClass, updateActiveTournament]
  );

  const handleQuickAddPlayer = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      const trimmed = quickAddName.trim();
      if (!trimmed) return;

      const entries = trimmed
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (entries.length === 0) return;

      const nextRoster = Array.from(new Set([...rosterStudents, ...entries]));
      setSelectedStudents((prev) => Array.from(new Set([...prev, ...entries])));

      if (selectedClassId === 'blank') {
        updateActiveTournament((t) => ({ ...t, customRoster: nextRoster }));
      } else {
        const cls = settings.classes.find((c) => c.id === selectedClassId);
        if (cls) updateClass({ ...cls, students: nextRoster });
      }

      setQuickAddName('');
      audioEngine.playTick(settings.soundTheme);
    },
    [
      quickAddName,
      rosterStudents,
      selectedClassId,
      settings.classes,
      settings.soundTheme,
      updateClass,
      updateActiveTournament,
    ]
  );

  const handleHeaderReset = useCallback(() => {
    if (!activeTournament || !isResumeReady) return;
    setConfirmAction('reset');
  }, [activeTournament, isResumeReady]);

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
        <div className="flex items-center gap-1.5 bg-surface p-1 rounded-2xl border-2 border-border">
          <select
            value={activeTournamentId || ''}
            onChange={(e) => {
              setActiveTournamentId(e.target.value);
              audioEngine.playTick(settings.soundTheme);
            }}
            aria-label="Select tournament"
            className="max-w-[130px] sm:max-w-[180px] truncate px-2.5 sm:px-4 py-1.5 bg-transparent rounded-xl font-black text-xs text-text outline-none transition-all uppercase tracking-wider cursor-pointer"
          >
            <option value="" disabled>
              Select Session
            </option>
            {tournaments.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addTournament}
            className="min-h-[32px] px-3 py-1 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-wider hover:bg-primary/90 transition-all active:scale-95 flex items-center gap-1 shrink-0"
          >
            <Plus size={14} strokeWidth={3} />
            <span>New</span>
          </button>
        </div>
      </div>
    ),
    [
      activeTournamentId,
      tournaments,
      addTournament,
      setActiveTournamentId,
      isMobile,
      step,
      isClassPanelOpen,
      settings.soundTheme,
    ]
  );

  useToolHeader({
    help: TOURNAMENT_HELP,
    actions: headerActions,
    onReset: handleHeaderReset,
  });

  const initiateTournament = () => {
    if (selectedStudents.length < 2) return;
    audioEngine.playTick(settings.soundTheme);

    const type = activeTournament?.type || 'single';

    if (type === 'elo') {
      updateActiveTournament((t) => ({
        ...t,
        step: 'active',
        participants: selectedStudents,
        eloRatings: t.eloRatings && Object.keys(t.eloRatings).length > 0 ? t.eloRatings : {},
        eloHistory: t.eloHistory && t.eloHistory.length > 0 ? t.eloHistory : [],
      }));
      setStep('active');
      return;
    }

    if (activeTournament?.matches && activeTournament.matches.length > 0) {
      updateActiveTournament((t) => ({ ...t, step: 'active' }));
      setStep('active');
      return;
    }

    const seededPlayers = shouldShuffleSeed ? shuffle([...selectedStudents]) : [...selectedStudents];
    let matches: BracketMatch[] = [];
    if (type === 'single') {
      matches = generateSingleElimination(seededPlayers);
    } else if (type === 'double') {
      matches = generateDoubleElimination(seededPlayers);
    }

    updateActiveTournament((t) => ({
      ...t,
      step: 'active',
      participants: selectedStudents,
      matches,
    }));
    setStep('active');
  };

  const handleReturnToSetup = useCallback(() => {
    updateActiveTournament((t) => ({ ...t, step: 'setup' }));
    setStep('setup');
  }, [updateActiveTournament]);

  const handleRequestReset = useCallback(() => {
    setConfirmAction('reset');
  }, []);

  const showQuickAddBar = selectedClassId === 'blank' || rosterStudents.length === 0;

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
        onClassChange={handleClassChange}
        students={rosterStudents}
        onStudentsChange={handleRosterStudentsChange}
        onManageClasses={() => navigateTo('/config/classes')}
      />

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 440 : 1200}
        baseHeight={800}
        padding={isMobile ? 12 : 40}
      >
        <div className="w-full flex flex-col relative z-10 h-full overflow-hidden">
          {!activeTournament ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-8 relative overflow-hidden p-6">
              <div className="tool-grid-bg opacity-20 pointer-events-none" />
              <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-card bg-primary flex items-center justify-center text-white border-8 border-border rotate-3">
                <Trophy size={72} strokeWidth={1.5} />
              </div>
              <div className="text-center space-y-3 max-w-md">
                <h2 className="text-4xl sm:text-5xl font-black text-text uppercase tracking-tighter italic leading-none">
                  Tournament Maker
                </h2>
                <p className="text-xs font-black text-text/50 uppercase tracking-[0.3em]">
                  Brackets &amp; live Elo rankings for your class
                </p>
              </div>
              <button
                type="button"
                onClick={addTournament}
                className="h-16 px-12 bg-primary text-white rounded-card font-black text-lg uppercase tracking-[0.2em] hover:bg-primary/90 transition-all active:scale-95 border-4 border-border flex items-center gap-3"
              >
                <Plus size={22} strokeWidth={3} />
                Create Tournament
              </button>
            </div>
          ) : step === 'setup' ? (
            <div className="flex-1 flex flex-col gap-4 relative overflow-hidden min-h-0">
              {/* Tournament Config */}
              <div className="flex flex-col bg-surface rounded-card border-4 border-border shrink-0 relative z-10 overflow-hidden">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-4 lg:gap-6 p-4 lg:p-6">
                  <div className="flex-1 flex items-center gap-4">
                    <div className="w-12 h-12 lg:w-14 lg:h-14 rounded-inner bg-primary flex items-center justify-center text-white shrink-0">
                      <Trophy size={26} strokeWidth={2.5} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor="tournament-name-input"
                        className="text-[10px] font-black text-text/50 uppercase tracking-widest mb-1 block"
                      >
                        Tournament Name
                      </label>
                      <input
                        id="tournament-name-input"
                        type="text"
                        value={activeTournament.name || ''}
                        onChange={(e) =>
                          updateActiveTournament((t) => ({ ...t, name: e.target.value }))
                        }
                        className="w-full text-xl lg:text-2xl font-black text-text uppercase tracking-tight bg-surface-muted border-2 border-border focus:border-primary focus:bg-surface rounded-inner px-4 py-2 outline-none transition-all placeholder:text-text/40"
                        placeholder="Enter Tournament Name..."
                      />
                    </div>
                  </div>

                  <div className="hidden lg:block w-px h-14 bg-border mx-1" />

                  <div className="flex-1 flex flex-col lg:justify-center">
                    <span className="text-[10px] font-black text-text/50 uppercase tracking-widest mb-1.5 block">
                      Format
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {TOURNAMENT_TYPE_OPTIONS.map(({ id, label, subtitle, Icon }) => {
                        const isSelected = (activeTournament.type || 'single') === id;
                        const isDisabled = hasBracketProgress && !isSelected;

                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => {
                              updateActiveTournament((curr) => ({ ...curr, type: id }));
                              audioEngine.playTick(settings.soundTheme);
                            }}
                            className={`flex flex-col items-center justify-center gap-0.5 px-2 py-2.5 lg:py-3 rounded-inner border-2 transition-all ${
                              isSelected
                                ? 'bg-primary border-primary text-white'
                                : isDisabled
                                  ? 'bg-background border-border text-text/30 cursor-not-allowed opacity-60'
                                  : 'bg-surface-muted border-border text-text/70 hover:border-primary/40 hover:text-primary'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <Icon size={14} strokeWidth={2.5} />
                              <span className="font-black text-xs uppercase tracking-wider">
                                {label}
                              </span>
                            </div>
                            <span
                              className={`text-[10px] font-bold tracking-tight ${
                                isSelected ? 'text-white/80' : 'text-text/50'
                              }`}
                            >
                              {subtitle}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {isResumeReady && (
                  <div className="px-4 lg:px-6 py-2.5 bg-warning-bg border-t-2 border-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-warning text-xs font-bold">
                      <AlertCircle size={15} strokeWidth={2.5} />
                      <span>
                        Progress is saved. Reset progress to change format or re-seed the bracket.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRequestReset}
                      className="px-3 py-1.5 rounded-xl bg-surface border border-warning-border text-warning hover:bg-caution-bg hover:text-caution text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                    >
                      <RotateCcw size={13} strokeWidth={2.5} />
                      Reset Progress
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6 py-3 bg-surface-muted/60 border-t-2 border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-surface flex items-center justify-center text-primary border border-border">
                      <Users size={18} strokeWidth={2.5} />
                    </div>
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-lg font-black text-text uppercase tracking-tight leading-none">
                        Players
                      </h3>
                      <span className="px-2.5 py-1 bg-surface rounded-full text-xs font-black text-text/60 border border-border tabular-nums">
                        <span className="text-primary">{selectedStudents.length}</span> /{' '}
                        {rosterStudents.length}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeTournament.type !== 'elo' && !hasBracketProgress && (
                      <button
                        type="button"
                        onClick={() => {
                          setShouldShuffleSeed((prev) => !prev);
                          audioEngine.playTick(settings.soundTheme);
                        }}
                        className={`min-h-[34px] px-3 py-1.5 rounded-xl border text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                          shouldShuffleSeed
                            ? 'bg-primary/10 border-primary/40 text-primary'
                            : 'bg-surface border-border text-text/50 hover:text-text'
                        }`}
                        aria-pressed={shouldShuffleSeed}
                      >
                        <Shuffle size={13} strokeWidth={2.5} />
                        Randomize Order
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudents([...rosterStudents]);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      disabled={rosterStudents.length === 0}
                      className="min-h-[34px] px-3 py-1.5 bg-surface border border-border rounded-xl text-xs font-black text-text/70 uppercase tracking-wider hover:border-primary/40 hover:text-primary transition-all disabled:opacity-40"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudents([]);
                        audioEngine.playTick(settings.soundTheme);
                      }}
                      disabled={selectedStudents.length === 0}
                      className="min-h-[34px] px-3 py-1.5 bg-surface border border-border rounded-xl text-xs font-black text-text/70 uppercase tracking-wider hover:border-caution-border hover:text-caution transition-all disabled:opacity-40"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </div>

              {/* Inline quick-add bar for blank roster or empty state */}
              {showQuickAddBar && (
                <form
                  onSubmit={handleQuickAddPlayer}
                  className="flex items-center gap-2 bg-surface border-2 border-border rounded-inner p-2 shrink-0"
                >
                  <input
                    type="text"
                    value={quickAddName}
                    onChange={(e) => setQuickAddName(e.target.value)}
                    placeholder="Add player name (or comma-separated names)..."
                    aria-label="Add player name"
                    className="flex-1 min-w-0 bg-surface-muted border border-border focus:border-primary rounded-xl px-3 py-2 text-sm font-bold text-text placeholder:text-text/40 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!quickAddName.trim()}
                    className="min-h-[38px] px-4 py-2 bg-primary text-white rounded-xl font-black text-xs uppercase tracking-wider hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-40 flex items-center gap-1.5 shrink-0"
                  >
                    <Plus size={14} strokeWidth={3} />
                    Add
                  </button>
                </form>
              )}

              {/* Participant Grid */}
              <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar relative z-10 min-h-0">
                {rosterStudents.length === 0 ? (
                  <div className="h-full min-h-[160px] flex flex-col items-center justify-center gap-3 bg-surface-muted/50 border-2 border-dashed border-border rounded-card p-6 text-center">
                    <Users size={36} strokeWidth={1.5} className="text-text/30" />
                    <p className="text-sm font-black text-text/60 uppercase tracking-wider">
                      No players yet
                    </p>
                    <p className="text-xs font-bold text-text/40 max-w-sm">
                      Add names above or select a saved class from the Class Manager sidebar.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 pb-2">
                    {rosterStudents.map((student, i) => {
                      const isSelected = selectedStudents.includes(student);
                      return (
                        <button
                          key={`${student}-${i}`}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedStudents((prev) =>
                                prev.filter((name) => name !== student)
                              );
                            } else {
                              setSelectedStudents((prev) => [...prev, student]);
                            }
                            audioEngine.playTick(settings.soundTheme);
                          }}
                          className={`p-3 min-h-[3.75rem] rounded-inner border-2 transition-colors flex items-center gap-3 ${
                            isSelected
                              ? 'bg-primary border-primary text-white'
                              : 'bg-surface border-border text-text hover:border-primary/40'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center text-xs font-black tabular-nums ${
                              isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-surface-muted text-text/50'
                            }`}
                          >
                            {i + 1}
                          </div>
                          <span className="text-sm font-black uppercase tracking-tight whitespace-normal break-words leading-tight flex-1 text-left line-clamp-2">
                            {student}
                          </span>
                          {isSelected && <Check size={16} strokeWidth={3.5} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Actions */}
              <div className="shrink-0 flex justify-center items-center gap-3 pt-1 pb-1">
                <button
                  type="button"
                  onClick={() => setConfirmAction('delete')}
                  className="h-12 px-6 bg-surface border-2 border-border text-text/60 rounded-inner font-black uppercase tracking-widest text-xs hover:text-caution hover:border-caution-border transition-all active:scale-95 flex items-center gap-2"
                >
                  <Trash2 size={15} /> Delete
                </button>
                <button
                  type="button"
                  onClick={initiateTournament}
                  disabled={selectedStudents.length < 2}
                  className="h-12 px-10 bg-primary text-white rounded-inner font-black uppercase tracking-widest text-sm hover:bg-primary/90 transition-all active:scale-95 border-2 border-primary disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  <Play size={16} fill="currentColor" />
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
                  onResetElo={handleRequestReset}
                  isMobile={isMobile}
                />
              ) : (
                <BracketManager
                  tournament={activeTournament}
                  setTournaments={setTournaments}
                  activeTournamentId={activeTournamentId}
                  onBack={handleReturnToSetup}
                  onResetBracket={handleRequestReset}
                />
              )}
            </div>
          )}
        </div>
      </ToolPanel>

      {/* Delete / Reset Confirmation Modal */}
      <ModalDialog
        isOpen={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={confirmAction === 'delete' ? 'Delete Tournament?' : 'Reset Progress?'}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-5">
          <p className="text-sm font-bold text-text/70 leading-relaxed">
            {confirmAction === 'delete'
              ? `Are you sure you want to permanently delete "${activeTournament?.name ?? 'this tournament'}"? This cannot be undone.`
              : `This will clear all recorded matches and scores for "${activeTournament?.name ?? 'this tournament'}" and return to setup. Your player list will be kept.`}
          </p>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="px-5 py-2.5 rounded-inner bg-surface-muted border border-border text-text/70 font-black text-xs uppercase tracking-wider hover:text-text transition-all"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={
                confirmAction === 'delete' ? performDeleteTournament : performResetProgress
              }
              className="px-5 py-2.5 rounded-inner bg-caution text-white border border-caution font-black text-xs uppercase tracking-wider hover:opacity-90 transition-all active:scale-95"
            >
              {confirmAction === 'delete' ? 'Delete' : 'Reset'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
};
