import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  Trash2,
  X,
  History,
  ChevronLeft,
  Zap,
  FileSpreadsheet,
  Undo2,
  Search,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV } from '@utils';
import { PaginationBar, HistoryPanel, SegmentedControl } from '@shared';
import {
  BASE_RATING,
  calculateEloDelta,
  computeEloStats,
  recalculateEloHistory,
  suggestBalancedMatchup,
} from './eloLogic';
import { EloMatch } from './types';

interface EloManagerProps {
  participants: string[];
  eloRatings: Record<string, number>;
  setEloRatings: (
    updater:
      | Record<string, number>
      | ((prev: Record<string, number>) => Record<string, number>)
  ) => void;
  eloHistory: EloMatch[];
  setEloHistory: (updater: EloMatch[] | ((prev: EloMatch[]) => EloMatch[])) => void;
  onBack: () => void;
  onResetElo: () => void;
  isMobile: boolean;
}

const getRankBadgeClass = (rank: number, isHighlighted: boolean): string => {
  if (isHighlighted) return 'bg-white/20 text-white';
  if (rank === 1) return 'bg-warning-bg text-warning border border-warning-border';
  if (rank === 2) return 'bg-surface-muted text-text/70 border border-border';
  if (rank === 3) return 'bg-caution-bg text-caution border border-caution-border';
  return 'bg-surface-muted text-text/50';
};

/**
 * Interactive ELO leaderboard and match recorder with search, suggested balanced matchups,
 * undo, W-L records, CSV export, and readable editable match history.
 */
export const EloManager: React.FC<EloManagerProps> = ({
  participants,
  eloRatings,
  setEloRatings,
  eloHistory,
  setEloHistory,
  onBack,
  onResetElo,
  isMobile,
}) => {
  const [selectedWinner, setSelectedWinner] = useState('');
  const [editingMatchId, setEditingMatchId] = useState<number | null>(null);
  const [leaderboardPage, setLeaderboardPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestedPair, setSuggestedPair] = useState<[string, string] | null>(null);
  const [mobileTab, setMobileTab] = useState<'leaderboard' | 'history'>('leaderboard');
  const { settings } = useSettings();
  const matchIdCounter = useRef(0);

  useEffect(() => {
    if (matchIdCounter.current === 0) {
      matchIdCounter.current = Date.now();
    }
  }, []);

  const recalculateAll = (history: EloMatch[]) => {
    const { ratings, history: processedHistory } = recalculateEloHistory(participants, history);
    setEloRatings(ratings);
    setEloHistory(processedHistory);
  };

  const recordMatch = (winner: string, loser: string) => {
    if (!winner || !loser || winner === loser) return;
    const result = calculateEloDelta(
      eloRatings[winner] ?? BASE_RATING,
      eloRatings[loser] ?? BASE_RATING
    );
    setEloRatings((prev) => ({
      ...prev,
      [winner]: result.winnerNew,
      [loser]: result.loserNew,
    }));
    const match: EloMatch = {
      id: matchIdCounter.current++,
      winner,
      loser,
      winnerOld: result.winnerOld,
      winnerNew: result.winnerNew,
      loserOld: result.loserOld,
      loserNew: result.loserNew,
      date: new Date().toISOString(),
    };
    setEloHistory([match, ...eloHistory]);
    setSuggestedPair(null);
    audioEngine.playAlarm(settings.soundTheme);
  };

  const handleStudentClick = (student: string) => {
    audioEngine.playTick(settings.soundTheme);
    if (editingMatchId !== null) {
      const match = eloHistory.find((m) => m.id === editingMatchId);
      if (!match) return;

      let newHistory: EloMatch[];
      if (match.winner === student) {
        newHistory = eloHistory.map((m) =>
          m.id === editingMatchId ? { ...m, winner: null } : m
        );
      } else if (match.loser === student) {
        newHistory = eloHistory.map((m) =>
          m.id === editingMatchId ? { ...m, loser: null } : m
        );
      } else if (!match.winner) {
        newHistory = eloHistory.map((m) =>
          m.id === editingMatchId ? { ...m, winner: student } : m
        );
      } else if (!match.loser) {
        newHistory = eloHistory.map((m) =>
          m.id === editingMatchId ? { ...m, loser: student } : m
        );
      } else {
        return;
      }

      recalculateAll(newHistory);
      const updatedMatch = newHistory.find((m) => m.id === editingMatchId);
      if (updatedMatch?.winner && updatedMatch?.loser) {
        setEditingMatchId(null);
      }
      return;
    }

    if (!selectedWinner) {
      setSelectedWinner(student);
    } else if (selectedWinner === student) {
      setSelectedWinner('');
    } else {
      recordMatch(selectedWinner, student);
      setSelectedWinner('');
    }
  };

  const deleteMatch = (id: number) => {
    const newHistory = eloHistory.filter((m) => m.id !== id);
    recalculateAll(newHistory);
    setEditingMatchId(null);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleUndoLastMatch = () => {
    if (eloHistory.length === 0) return;
    const newHistory = eloHistory.slice(1);
    recalculateAll(newHistory);
    setEditingMatchId(null);
    setSelectedWinner('');
    audioEngine.playTick(settings.soundTheme);
  };

  const handleSuggestMatchup = () => {
    const nextPair = suggestBalancedMatchup(
      participants,
      eloRatings,
      eloHistory,
      suggestedPair
    );
    setSuggestedPair(nextPair);
    setSelectedWinner('');
    audioEngine.playTick(settings.soundTheme);
  };

  const stats = useMemo(
    () => computeEloStats(participants, eloHistory),
    [participants, eloHistory]
  );

  const sortedParticipants = useMemo(
    () =>
      [...participants].sort(
        (a, b) => (eloRatings[b] ?? BASE_RATING) - (eloRatings[a] ?? BASE_RATING)
      ),
    [participants, eloRatings]
  );

  const rankByParticipant = useMemo(() => {
    const map: Record<string, number> = {};
    sortedParticipants.forEach((p, idx) => {
      map[p] = idx + 1;
    });
    return map;
  }, [sortedParticipants]);

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedParticipants;
    return sortedParticipants.filter((p) => p.toLowerCase().includes(q));
  }, [sortedParticipants, searchQuery]);

  const leaderboardItemsPerPage = isMobile ? 6 : 15;
  const totalLeaderboardPages = Math.max(
    1,
    Math.ceil(filteredParticipants.length / leaderboardItemsPerPage)
  );
  const safeLeaderboardPage = Math.min(leaderboardPage, totalLeaderboardPages);
  const currentLeaderboardParticipants = filteredParticipants.slice(
    (safeLeaderboardPage - 1) * leaderboardItemsPerPage,
    safeLeaderboardPage * leaderboardItemsPerPage
  );

  const editingMatchIndex =
    editingMatchId !== null ? eloHistory.findIndex((m) => m.id === editingMatchId) : -1;
  const editingMatch = editingMatchIndex !== -1 ? eloHistory[editingMatchIndex] : undefined;

  const handleExportCSV = () => {
    const rows = sortedParticipants.map((participant, index) => ({
      Rank: index + 1,
      Name: participant,
      Rating: eloRatings[participant] ?? BASE_RATING,
      Wins: stats[participant]?.wins ?? 0,
      Losses: stats[participant]?.losses ?? 0,
    }));
    downloadCSV(rows, `leaderboard-${Date.now()}.csv`);
    audioEngine.playTick(settings.soundTheme);
  };

  return (
    <div className="flex flex-col lg:flex-row-reverse gap-3 lg:gap-4 h-full min-h-0 italic">
      {isMobile && (
        <SegmentedControl<'leaderboard' | 'history'>
          value={mobileTab}
          onChange={setMobileTab}
          size="md"
          className="rounded-2xl shrink-0"
          buttonClassName="flex-1 min-h-[40px] tracking-widest"
          options={[
            { value: 'leaderboard', label: 'Leaderboard' },
            { value: 'history', label: `History (${eloHistory.length})` },
          ]}
        />
      )}

      {/* Leaderboard Panel */}
      <div
        className={`${
          isMobile && mobileTab !== 'leaderboard' ? 'hidden' : 'flex'
        } flex-1 bg-surface rounded-card border-2 border-border flex-col overflow-hidden min-h-0`}
      >
        <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 border-b-2 border-border bg-surface-muted/50 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[36px] min-h-[36px] rounded-xl bg-surface border border-border flex items-center justify-center text-text/60 hover:text-primary transition-all active:scale-95 shrink-0"
              aria-label="Back to setup"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white shrink-0">
                <Trophy size={16} strokeWidth={2.5} />
              </div>
              <h3 className="text-base sm:text-lg font-black text-text uppercase tracking-tight leading-none truncate">
                Leaderboard
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text/40 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setLeaderboardPage(1);
                }}
                placeholder="Search..."
                aria-label="Search players"
                className="w-32 sm:w-40 pl-8 pr-7 py-1.5 bg-surface border border-border focus:border-primary rounded-xl text-xs font-bold text-text placeholder:text-text/40 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setLeaderboardPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text/40 hover:text-text"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleUndoLastMatch}
              disabled={eloHistory.length === 0}
              className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-surface border border-border text-text/70 hover:text-primary hover:border-primary/40 transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-wider disabled:opacity-40"
              title="Undo last match"
              aria-label="Undo last match"
            >
              <Undo2 size={14} strokeWidth={2.5} />
              <span className="hidden sm:inline">Undo</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="min-h-[34px] px-3 py-1.5 rounded-xl bg-primary border border-primary text-white hover:bg-primary/90 transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-wider shrink-0"
              title="Export as CSV"
            >
              <FileSpreadsheet size={14} strokeWidth={2.5} />
              <span className="hidden sm:inline">CSV</span>
            </button>
          </div>
        </div>

        {/* Guided Match Action Bar */}
        <div className="px-4 py-2.5 border-b-2 border-border shrink-0">
          {editingMatch ? (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-primary/10 border border-primary/30 rounded-inner px-3 py-2">
              <span className="text-xs font-black text-primary uppercase tracking-wider">
                Editing Match #{eloHistory.length - editingMatchIndex} — Tap players to assign
                Winner / Loser
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => deleteMatch(editingMatch.id)}
                  className="px-2.5 py-1 rounded-lg bg-surface border border-caution-border text-caution text-xs font-black uppercase tracking-wider flex items-center gap-1"
                >
                  <Trash2 size={12} /> Delete
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMatchId(null)}
                  className="px-2.5 py-1 rounded-lg bg-primary text-white text-xs font-black uppercase tracking-wider"
                >
                  Done
                </button>
              </div>
            </div>
          ) : selectedWinner ? (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-success-bg border border-success-border rounded-inner px-3 py-2">
              <span className="text-xs font-black text-success uppercase tracking-wider">
                Winner: {selectedWinner} — Now tap who they played
              </span>
              <button
                type="button"
                onClick={() => setSelectedWinner('')}
                className="px-2.5 py-1 rounded-lg bg-surface border border-success-border text-success text-xs font-black uppercase tracking-wider flex items-center gap-1"
              >
                <X size={12} /> Cancel
              </button>
            </div>
          ) : suggestedPair ? (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-info-bg border border-info-border rounded-inner px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles size={14} className="text-primary shrink-0" />
                <span className="text-xs font-black text-text uppercase tracking-wider">
                  Suggested: {suggestedPair[0]} vs {suggestedPair[1]}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => recordMatch(suggestedPair[0], suggestedPair[1])}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-xs font-black uppercase tracking-wider hover:bg-emerald-600 transition-colors"
                >
                  {suggestedPair[0]} Won
                </button>
                <button
                  type="button"
                  onClick={() => recordMatch(suggestedPair[1], suggestedPair[0])}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white text-xs font-black uppercase tracking-wider hover:bg-emerald-600 transition-colors"
                >
                  {suggestedPair[1]} Won
                </button>
                <button
                  type="button"
                  onClick={handleSuggestMatchup}
                  className="px-2 py-1 rounded-lg bg-surface border border-border text-text/70 hover:text-primary text-xs font-black uppercase tracking-wider flex items-center gap-1"
                  aria-label="New suggested pair"
                >
                  <RefreshCw size={12} />
                  <span className="hidden sm:inline">New Pair</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSuggestedPair(null)}
                  className="p-1 rounded-lg text-text/50 hover:text-text"
                  aria-label="Dismiss suggestion"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-muted/60 border border-border rounded-inner px-3 py-2">
              <span className="text-xs font-black text-text/60 uppercase tracking-wider">
                Step 1: Tap the WINNER of a match
              </span>
              <button
                type="button"
                onClick={handleSuggestMatchup}
                disabled={participants.length < 2}
                className="px-3 py-1 rounded-lg bg-surface border border-border text-primary hover:border-primary/40 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all disabled:opacity-40"
              >
                <Sparkles size={13} strokeWidth={2.5} />
                Suggest Matchup
              </button>
            </div>
          )}
        </div>

        {/* Player Cards Grid */}
        <div className="p-3 lg:p-4 flex-1 overflow-y-auto custom-scrollbar min-h-0">
          {currentLeaderboardParticipants.length === 0 ? (
            <div className="h-full min-h-[120px] flex items-center justify-center text-xs font-black text-text/40 uppercase tracking-wider">
              No players match &ldquo;{searchQuery}&rdquo;
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 lg:gap-3">
              {currentLeaderboardParticipants.map((participant) => {
                const isEditWinner = editingMatch?.winner === participant;
                const isEditLoser = editingMatch?.loser === participant;
                const isPendingWinner = editingMatchId === null && selectedWinner === participant;
                const isSuggested =
                  !isPendingWinner &&
                  editingMatchId === null &&
                  suggestedPair?.includes(participant);
                const isHighlighted = isEditWinner || isEditLoser || isPendingWinner;
                const rating = eloRatings[participant] ?? BASE_RATING;
                const rank = rankByParticipant[participant] ?? 1;
                const playerStats = stats[participant] ?? {
                  wins: 0,
                  losses: 0,
                  lastDelta: null,
                };

                return (
                  <button
                    key={participant}
                    type="button"
                    onClick={() => handleStudentClick(participant)}
                    className={`flex flex-col items-center justify-center p-3 lg:p-4 rounded-inner border-2 transition-colors relative ${
                      isEditWinner || isPendingWinner
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : isEditLoser
                          ? 'bg-rose-500 border-rose-500 text-white'
                          : isSuggested
                            ? 'bg-info-bg border-primary text-text'
                            : 'bg-background border-border hover:border-primary/40 hover:bg-surface'
                    }`}
                  >
                    <div
                      className={`absolute top-2 left-2 min-w-[1.6rem] h-6 px-1.5 rounded-full flex items-center justify-center text-[10px] font-black tabular-nums ${getRankBadgeClass(
                        rank,
                        isHighlighted
                      )}`}
                    >
                      #{rank}
                    </div>

                    {playerStats.lastDelta !== null && (
                      <div
                        className={`absolute top-2 right-2 px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                          isHighlighted
                            ? 'bg-white/20 text-white'
                            : playerStats.lastDelta >= 0
                              ? 'bg-success-bg text-success'
                              : 'bg-caution-bg text-caution'
                        }`}
                      >
                        {playerStats.lastDelta >= 0
                          ? `+${playerStats.lastDelta}`
                          : playerStats.lastDelta}
                      </div>
                    )}

                    <span
                      className={`text-2xl lg:text-3xl font-black tabular-nums leading-none mt-4 mb-1 ${
                        isHighlighted ? 'text-white' : 'text-text'
                      }`}
                    >
                      {rating}
                    </span>
                    <span
                      className={`font-black text-sm lg:text-base uppercase tracking-wide truncate w-full text-center ${
                        isHighlighted ? 'text-white' : 'text-text/80'
                      }`}
                    >
                      {participant}
                    </span>
                    <span
                      className={`text-[11px] font-bold tabular-nums mt-0.5 ${
                        isHighlighted ? 'text-white/80' : 'text-text/50'
                      }`}
                    >
                      {playerStats.wins}W - {playerStats.losses}L
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <PaginationBar
          currentPage={safeLeaderboardPage}
          totalPages={totalLeaderboardPages}
          onPageChange={setLeaderboardPage}
          reserveSpace
          label={`${safeLeaderboardPage} / ${totalLeaderboardPages}`}
          className="px-4 py-2 bg-surface-muted/50 border-t-2 border-border justify-between"
        />
      </div>

      {/* Match History Panel */}
      <HistoryPanel
        title="History"
        icon={History}
        items={eloHistory}
        itemsPerPage={isMobile ? 6 : 12}
        badgeValue={`${eloHistory.length} matches`}
        emptyMessage="No matches yet"
        onClear={onResetElo}
        reservePaginationSpace
        className={`${
          isMobile && mobileTab !== 'history' ? 'hidden' : 'flex'
        } w-full lg:w-[380px] lg:flex-none rounded-card shrink-0`}
        listClassName="space-y-1.5"
        renderItem={(match: EloMatch, index: number) => {
          const matchNum = eloHistory.length - index;
          const isEditing = editingMatchId === match.id;
          return (
            <motion.div
              key={match.id}
              layout
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className={`grid grid-cols-[2rem_1fr_auto_1fr_auto] gap-1.5 items-center px-2 py-2 rounded-xl border-2 cursor-pointer transition-colors ${
                isEditing
                  ? 'bg-primary/10 border-primary/40'
                  : 'bg-surface border-border hover:border-primary/30'
              }`}
              onClick={() => {
                if (!isEditing) {
                  setEditingMatchId(match.id);
                  setSelectedWinner('');
                  if (isMobile) setMobileTab('leaderboard');
                }
              }}
            >
              <span className="text-xs font-black text-text/40 text-center tabular-nums">
                #{matchNum}
              </span>
              <div
                className={`text-center px-2 py-1 rounded-lg text-xs font-black uppercase truncate ${
                  match.winner
                    ? 'bg-success-bg text-success'
                    : 'bg-surface-muted text-text/40 animate-pulse'
                }`}
              >
                {match.winner || '?'}
              </div>
              <Zap size={12} className="text-text/30 shrink-0" />
              <div
                className={`text-center px-2 py-1 rounded-lg text-xs font-black uppercase truncate ${
                  match.loser
                    ? 'bg-caution-bg text-caution'
                    : 'bg-surface-muted text-text/40 animate-pulse'
                }`}
              >
                {match.loser || '?'}
              </div>
              {isEditing ? (
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMatch(match.id);
                    }}
                    className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg hover:bg-caution-bg text-caution transition-colors"
                    aria-label="Delete match"
                  >
                    <Trash2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingMatchId(null);
                    }}
                    className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg hover:bg-surface-muted text-text/50 transition-colors"
                    aria-label="Cancel edit"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-end leading-tight tabular-nums min-w-[2.2rem]">
                  {match.winnerNew !== undefined && (
                    <span className="text-[10px] font-black text-success">
                      +{match.winnerNew - match.winnerOld}
                    </span>
                  )}
                  {match.loserNew !== undefined && (
                    <span className="text-[10px] font-black text-caution">
                      {match.loserNew - match.loserOld}
                    </span>
                  )}
                </div>
              )}
            </motion.div>
          );
        }}
      >
        <div className="grid grid-cols-[2rem_1fr_auto_1fr_auto] gap-1.5 px-2 mb-1.5 items-center">
          <span className="text-[10px] font-black text-text/40 uppercase text-center">#</span>
          <span className="text-[10px] font-black text-success uppercase text-center">Winner</span>
          <span className="w-3" />
          <span className="text-[10px] font-black text-caution uppercase text-center">Loser</span>
          <span className="min-w-[2.2rem]" />
        </div>
      </HistoryPanel>
    </div>
  );
};
