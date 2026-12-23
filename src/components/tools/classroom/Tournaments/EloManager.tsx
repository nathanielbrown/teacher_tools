import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  Trash2,
  X,
  History,
  ChevronLeft,
  Zap,
  FileSpreadsheet,
} from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV } from '@utils';
import { PaginationBar, HistoryPanel, SegmentedControl } from '@shared';
import { BASE_RATING, calculateEloDelta, recalculateEloHistory } from './eloLogic';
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
  isMobile: boolean;
}

/**
 * Interactive ELO leaderboard and match recorder with CSV export and editable match history.
 */
export const EloManager: React.FC<EloManagerProps> = ({
  participants,
  eloRatings,
  setEloRatings,
  eloHistory,
  setEloHistory,
  onBack,
  isMobile,
}) => {
  const [selectedWinner, setSelectedWinner] = useState('');
  const [editingMatchId, setEditingMatchId] = useState<number | null>(null);
  const [leaderboardPage, setLeaderboardPage] = useState(1);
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

  const sortedParticipants = [...participants].sort(
    (a, b) => (eloRatings[b] ?? BASE_RATING) - (eloRatings[a] ?? BASE_RATING)
  );

  const leaderboardItemsPerPage = isMobile ? 6 : 15;
  const totalLeaderboardPages = Math.max(
    1,
    Math.ceil(sortedParticipants.length / leaderboardItemsPerPage)
  );
  const safeLeaderboardPage = Math.min(leaderboardPage, totalLeaderboardPages);
  const currentLeaderboardParticipants = sortedParticipants.slice(
    (safeLeaderboardPage - 1) * leaderboardItemsPerPage,
    safeLeaderboardPage * leaderboardItemsPerPage
  );

  const editingMatch =
    editingMatchId !== null ? eloHistory.find((m) => m.id === editingMatchId) : undefined;

  const handleExportCSV = () => {
    const rows = sortedParticipants.map((participant, index) => ({
      Rank: index + 1,
      Name: participant,
      Rating: eloRatings[participant] ?? BASE_RATING,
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
      <div className={`${isMobile && mobileTab !== 'leaderboard' ? 'hidden' : 'flex'} flex-1 bg-surface rounded-[2rem] border-4 border-white flex-col overflow-hidden min-h-0`}>
        <div className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2 border-b-4 border-border bg-slate-50/50 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={onBack}
              className="min-w-[36px] min-h-[36px] rounded-lg bg-surface-muted flex items-center justify-center text-neutral-400 hover:text-primary hover:bg-surface transition-all active:scale-90 shrink-0"
              aria-label="Back to setup"
            >
              <ChevronLeft size={18} strokeWidth={3} />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-white shrink-0">
                <Trophy size={16} strokeWidth={3} />
              </div>
              <h3 className="text-base sm:text-lg font-black text-text uppercase tracking-tight leading-none truncate">
                Leaderboard
              </h3>
            </div>
          </div>

          <button
            onClick={handleExportCSV}
            className="min-h-[36px] px-3 py-2 rounded-xl bg-primary border-2 border-indigo-600 text-white hover:bg-dark-bg transition-all flex items-center gap-1.5 text-xs font-black uppercase tracking-wider shrink-0"
            title="Export as CSV"
          >
            <FileSpreadsheet size={16} strokeWidth={2.5} />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
        </div>

        <div className="p-2 lg:p-4 grid grid-cols-2 lg:grid-cols-3 gap-2 lg:gap-3 overflow-y-auto no-scrollbar flex-1">
          {currentLeaderboardParticipants.map((participant) => {
            const isEditWinner = editingMatch?.winner === participant;
            const isEditLoser = editingMatch?.loser === participant;
            const isPendingWinner = editingMatchId === null && selectedWinner === participant;
            const isHighlighted = isEditWinner || isEditLoser || isPendingWinner;
            const rating = eloRatings[participant] ?? BASE_RATING;
            const rank = sortedParticipants.indexOf(participant) + 1;

            return (
              <button
                key={participant}
                onClick={() => handleStudentClick(participant)}
                className={`flex flex-col items-center justify-center p-3 lg:p-4 rounded-[1.25rem] lg:rounded-[1.5rem] border-2 transition-all duration-200 relative ${
                  isEditWinner || isPendingWinner
                    ? 'bg-emerald-500 border-emerald-400 text-white'
                    : isEditLoser
                      ? 'bg-rose-500 border-rose-400 text-white'
                      : 'bg-background border-white hover:border-primary/20 hover:bg-surface'
                }`}
              >
                <div
                  className={`absolute top-2 left-2 w-7 h-7 lg:w-6 lg:h-6 rounded-full flex items-center justify-center text-[10px] lg:text-[8px] font-black ${
                    isHighlighted ? 'bg-surface/20 text-white' : 'bg-surface text-neutral-400'
                  }`}
                >
                  #{rank}
                </div>
                <span
                  className={`text-3xl lg:text-2xl font-black tabular-nums leading-none mb-1 ${
                    isHighlighted ? 'text-white' : 'text-text'
                  }`}
                >
                  {rating}
                </span>
                <span
                  className={`font-black text-lg lg:text-base uppercase tracking-widest truncate w-full text-center ${
                    isHighlighted ? 'text-white/80' : 'text-slate-500'
                  }`}
                >
                  {participant}
                </span>
              </button>
            );
          })}
        </div>

        <PaginationBar
          currentPage={safeLeaderboardPage}
          totalPages={totalLeaderboardPages}
          onPageChange={setLeaderboardPage}
          reserveSpace
          label={`${safeLeaderboardPage} / ${totalLeaderboardPages}`}
          className="px-4 py-2 bg-slate-50/50 border-t-2 border-border justify-between"
        />
      </div>

      {/* Match History Panel */}
      <HistoryPanel
        title="History"
        icon={History}
        items={eloHistory}
        itemsPerPage={isMobile ? 6 : 15}
        badgeValue={`${eloHistory.length} matches`}
        emptyMessage="No matches yet"
        reservePaginationSpace
        className={`${isMobile && mobileTab !== 'history' ? 'hidden' : 'flex'} w-full lg:w-[380px] lg:flex-none rounded-[2rem] shrink-0`}
        listClassName="space-y-1"
        renderItem={(match: EloMatch, index: number) => {
          const matchNum = index + 1;
          const isEditing = editingMatchId === match.id;
          return (
            <motion.div
              key={match.id}
              layout
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className={`grid grid-cols-[1.5rem_1fr_auto_1fr_auto] gap-1 items-center px-1 py-1 rounded-xl border-2 cursor-pointer transition-all ${
                isEditing
                  ? 'bg-primary/5 border-primary/30'
                  : 'border-transparent hover:bg-slate-50 hover:border-slate-100'
              }`}
              onClick={() => {
                if (!isEditing) {
                  setEditingMatchId(match.id);
                  setSelectedWinner('');
                }
              }}
            >
              <span className="text-sm lg:text-[7px] font-black text-slate-300 text-center">
                {matchNum}
              </span>
              <div
                className={`text-center px-2 py-1.5 lg:px-1 lg:py-0.5 rounded-lg text-sm lg:text-[7px] font-black uppercase truncate ${
                  match.winner
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-background text-slate-300 animate-pulse'
                }`}
              >
                {match.winner || '?'}
              </div>
              <Zap size={isMobile ? 18 : 8} className="text-slate-200 shrink-0" />
              <div
                className={`text-center px-2 py-1.5 lg:px-1 lg:py-0.5 rounded-lg text-sm lg:text-[7px] font-black uppercase truncate ${
                  match.loser
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-background text-slate-300 animate-pulse'
                }`}
              >
                {match.loser || '?'}
              </div>
              {isEditing ? (
                <div className="flex gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMatch(match.id);
                    }}
                    className="min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 flex items-center justify-center p-1.5 lg:p-0.5 hover:bg-caution-bg rounded text-rose-400 transition-colors"
                    aria-label="Delete match"
                  >
                    <Trash2 size={isMobile ? 18 : 10} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingMatchId(null);
                    }}
                    className="min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 flex items-center justify-center p-1.5 lg:p-0.5 hover:bg-slate-100 rounded text-slate-300 transition-colors"
                    aria-label="Cancel edit"
                  >
                    <X size={isMobile ? 18 : 10} />
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-end gap-0.5">
                  {match.winnerNew !== undefined && (
                    <span className="text-xs lg:text-[6px] font-black text-emerald-500">
                      +{match.winnerNew - match.winnerOld}
                    </span>
                  )}
                  {match.loserNew !== undefined && (
                    <span className="text-xs lg:text-[6px] font-black text-rose-400">
                      {match.loserNew - match.loserOld}
                    </span>
                  )}
                </div>
              )}
            </motion.div>
          );
        }}
      >
        <div className="grid grid-cols-[1.5rem_1fr_auto_1fr_auto] gap-1 px-1 mb-1 items-center">
          <span className="text-[7px] font-black text-slate-300 uppercase text-center">#</span>
          <span className="text-[7px] font-black text-emerald-400 uppercase text-center">
            Winner
          </span>
          <span />
          <span className="text-[7px] font-black text-rose-400 uppercase text-center">Loser</span>
          <span />
        </div>
      </HistoryPanel>
    </div>
  );
};
