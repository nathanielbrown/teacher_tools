import React, {
  useState,
  useMemo,
  useRef,
  useCallback,
  useLayoutEffect,
  Dispatch,
  SetStateAction,
} from 'react';
import { motion, useMotionValue, animate } from 'framer-motion';
import { Trophy, Check, Maximize2, ChevronLeft, Download, ZoomIn, ZoomOut } from 'lucide-react';
import * as htmlToImage from 'html-to-image';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadDataUrl } from '@utils';
import { applyMatchWinner } from './bracketLogic';
import { BracketMatch, Tournament } from './types';

interface BracketManagerProps {
  tournament: Tournament;
  setTournaments: Dispatch<SetStateAction<Tournament[]>>;
  activeTournamentId: string | null;
  onBack: () => void;
}

interface NavButton {
  label: string;
  onClick: () => void;
  color: string;
}

/**
 * Interactive zoomable/pannable bracket board supporting single and double elimination with PNG export.
 */
export const BracketManager: React.FC<BracketManagerProps> = ({
  tournament,
  setTournaments,
  activeTournamentId,
  onBack,
}) => {
  const { settings } = useSettings();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const [matchPositions, setMatchPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const containerRef = useRef<HTMLDivElement>(null);
  const roundsRef = useRef<HTMLDivElement>(null);
  const matchRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pinchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const matches = useMemo(() => tournament.matches || [], [tournament.matches]);

  const handleExport = async () => {
    if (!roundsRef.current) return;
    try {
      const dataUrl = await htmlToImage.toPng(roundsRef.current, {
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        style: {
          transform: 'none',
          margin: '0',
          width: 'max-content',
          height: 'max-content',
        },
      });
      const filename = `tournament-${tournament.name.toLowerCase().replace(/\s+/g, '-')}.png`;
      downloadDataUrl(dataUrl, filename);
      audioEngine.playTick(settings.soundTheme);
    } catch (err) {
      console.error('Export failed', err);
    }
  };

  const updatePositions = useCallback(() => {
    const positions: Record<string, { x: number; y: number }> = {};
    const root = roundsRef.current;
    if (!root) return;

    Object.entries(matchRefs.current).forEach(([id, el]) => {
      if (!el) return;
      let curr: HTMLElement | null = el;
      let px = curr.offsetWidth / 2;
      let py = curr.offsetHeight / 2;

      while (curr && curr !== root) {
        px += curr.offsetLeft;
        py += curr.offsetTop;
        curr = curr.offsetParent as HTMLElement | null;
      }
      positions[id] = { x: px, y: py };
    });
    setMatchPositions(positions);
  }, []);

  const zoomToFitAll = useCallback(() => {
    const container = containerRef.current;
    const rounds = roundsRef.current;
    if (!container || !rounds) return;

    setTimeout(() => {
      const rw = rounds.offsetWidth;
      const rh = rounds.offsetHeight;
      const cw = container.offsetWidth;
      const ch = container.offsetHeight;
      if (!rw || !rh) return;

      const targetScale = Math.min(
        Math.max(Math.min((cw * 0.9) / rw, (ch * 0.9) / rh), 0.1),
        1.5
      );

      animate(scale, targetScale, { type: 'spring', damping: 25, stiffness: 200 });
      animate(x, cw / 2 - (rw / 2) * targetScale, {
        type: 'spring',
        damping: 25,
        stiffness: 200,
      });
      animate(y, ch / 2 - (rh / 2) * targetScale, {
        type: 'spring',
        damping: 25,
        stiffness: 200,
      });
    }, 100);
  }, [scale, x, y]);

  useLayoutEffect(() => {
    updatePositions();
    zoomToFitAll();
    const timer = setTimeout(updatePositions, 500);
    window.addEventListener('resize', updatePositions);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePositions);
    };
  }, [updatePositions, tournament.id, matches, zoomToFitAll]);

  const { rounds, roundMap } = useMemo(() => {
    const grouped: BracketMatch[][] = [];
    const indexMap: Record<string, number> = {};
    let nextRoundIdx = 0;

    matches.forEach((m) => {
      const text = m.tournamentRoundText;
      if (indexMap[text] === undefined) {
        indexMap[text] = nextRoundIdx++;
      }
      const idx = indexMap[text];
      if (!grouped[idx]) grouped[idx] = [];
      grouped[idx].push(m);
    });
    return { rounds: grouped, roundMap: indexMap };
  }, [matches]);

  const jumpToRound = useCallback(
    (roundIdx: number, wing?: 'left' | 'right' | 'center') => {
      let roundMatches = rounds[roundIdx];
      if (!roundMatches || roundMatches.length === 0) return;

      if (wing === 'left' && roundIdx < rounds.length - 1) {
        roundMatches = roundMatches.slice(0, Math.ceil(roundMatches.length / 2));
      } else if (wing === 'right' && roundIdx < rounds.length - 1) {
        roundMatches = roundMatches.slice(Math.ceil(roundMatches.length / 2));
      }

      let minY = Infinity;
      let maxY = -Infinity;
      let sumX = 0;
      let count = 0;

      roundMatches.forEach((m) => {
        const pos = matchPositions[m.id];
        if (pos) {
          sumX += pos.x;
          minY = Math.min(minY, pos.y - 150);
          maxY = Math.max(maxY, pos.y + 150);
          count++;
        }
      });

      if (count === 0) return;

      const avgX = sumX / count;
      const roundHeight = maxY - minY;
      const container = containerRef.current;
      if (!container) return;

      const targetScale = Math.min(
        Math.max((container.offsetHeight * 0.8) / roundHeight, 0.15),
        1.5
      );
      const midY = (minY + maxY) / 2;

      animate(scale, targetScale, { type: 'spring', damping: 25, stiffness: 200 });
      animate(x, container.offsetWidth / 2 - avgX * targetScale, {
        type: 'spring',
        damping: 25,
        stiffness: 200,
      });
      animate(y, container.offsetHeight / 2 - midY * targetScale, {
        type: 'spring',
        damping: 25,
        stiffness: 200,
      });

      audioEngine.playTick(settings.soundTheme);
    },
    [rounds, matchPositions, scale, x, y, settings.soundTheme]
  );

  const navigationButtons = useMemo<NavButton[]>(() => {
    const roundKeys = Object.keys(roundMap);

    if (tournament.type === 'double') {
      const winnersRounds = rounds.filter((_, i) => roundKeys[i]?.startsWith('W'));
      const losersRounds = rounds.filter((_, i) => roundKeys[i]?.startsWith('L'));
      const finalRound = rounds.filter((_, i) => roundKeys[i] === 'Final');

      return [
        ...winnersRounds.map((rm) => ({
          label: rm[0].tournamentRoundText,
          onClick: () => jumpToRound(roundMap[rm[0].tournamentRoundText], 'center'),
          color: 'bg-surface text-success hover:text-emerald-700',
        })),
        ...finalRound.map(() => ({
          label: 'Final',
          onClick: () => jumpToRound(roundMap['Final'], 'center'),
          color: 'bg-primary text-white hover:bg-primary/90',
        })),
        ...losersRounds
          .map((rm) => ({
            label: rm[0].tournamentRoundText,
            onClick: () => jumpToRound(roundMap[rm[0].tournamentRoundText], 'center'),
            color: 'bg-surface text-caution hover:text-rose-700',
          }))
          .reverse(),
      ];
    }

    const wingRounds = rounds.slice(0, -1);
    return [
      ...wingRounds.map((_, idx) => ({
        label: `L${idx + 1}`,
        onClick: () => jumpToRound(idx, 'left'),
        color: 'bg-surface text-success hover:text-emerald-700',
      })),
      {
        label: 'Final',
        onClick: () => jumpToRound(rounds.length - 1, 'center'),
        color: 'bg-primary text-white hover:bg-primary/90',
      },
      ...wingRounds
        .map((_, idx) => ({
          label: `R${idx + 1}`,
          onClick: () => jumpToRound(idx, 'right'),
          color: 'bg-surface text-caution hover:text-rose-700',
        }))
        .reverse(),
    ];
  }, [tournament.type, rounds, roundMap, jumpToRound]);

  const updateWinner = (matchId: string, winnerId: string) => {
    audioEngine.playTick(settings.soundTheme);
    setTournaments((prev) =>
      prev.map((t) =>
        t.id === activeTournamentId
          ? { ...t, matches: applyMatchWinner(t.matches || [], matchId, winnerId) }
          : t
      )
    );
  };

  const handleMatchClick = (match: BracketMatch, participantId: string) => {
    if (!participantId || participantId === 'bye' || participantId === 'TBD') return;
    updateWinner(match.id, participantId);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const newScale = Math.min(Math.max(scale.get() * delta, 0.1), 3);
      scale.set(newScale);
    }
  };

  const resetView = () => {
    zoomToFitAll();
    audioEngine.playTick(settings.soundTheme);
  };

  const adjustZoom = (factor: number) => {
    const newScale = Math.min(Math.max(scale.get() * factor, 0.15), 3);
    scale.set(newScale);
  };

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pinchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchPointersRef.current.size === 2) {
      const pts = Array.from(pinchPointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(dist, 1), scale: scale.get() };
    }
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pinchPointersRef.current.has(e.pointerId)) return;
    pinchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchPointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pinchPointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const next = Math.min(Math.max(pinchStartRef.current.scale * (dist / pinchStartRef.current.dist), 0.15), 3);
      scale.set(next);
    }
  };

  const handleContainerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pinchPointersRef.current.delete(e.pointerId);
    if (pinchPointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  const renderRound = (roundMatches: BracketMatch[], keySuffix = '') => (
    <div
      key={`${roundMatches[0]?.tournamentRoundText ?? 'round'}${keySuffix}`}
      className="flex flex-col justify-around gap-16 py-4 relative min-w-[320px]"
    >
      <div className="absolute -top-16 left-1/2 -translate-x-1/2">
        <div className="px-6 py-2 bg-surface rounded-full border-2 border-border min-w-[120px]">
          <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em] italic block text-center">
            {roundMatches[0]?.tournamentRoundText}
          </span>
        </div>
      </div>

      {roundMatches.map((m) => (
        <div key={m.id} className="relative flex items-center">
          <div
            ref={(el) => {
              matchRefs.current[m.id] = el;
            }}
            className="w-80 bg-surface rounded-card border-4 border-border overflow-hidden group/match transition-all z-10"
          >
            {m.participants.map((p, pIdx) => {
              const isTBD = !p.id || p.id === 'TBD';
              const isBye = p.id === 'bye';
              const isSelectedWinner = p.isWinner;

              return (
                <button
                  key={pIdx}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMatchClick(m, p.id);
                  }}
                  disabled={isTBD || isBye}
                  className={`w-full px-6 py-6 flex items-center justify-between border-b-4 border-border last:border-b-0 transition-all relative overflow-hidden text-left ${
                    isSelectedWinner
                      ? 'bg-[#35B995] text-white'
                      : isTBD || isBye
                        ? 'bg-slate-50/50 text-slate-300'
                        : 'bg-surface text-text hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0 relative z-10 flex-1 mr-2">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center text-base font-black transition-colors shrink-0 ${
                        isSelectedWinner
                          ? 'bg-surface/20 text-white'
                          : 'bg-surface-muted text-neutral-400'
                      }`}
                    >
                      {pIdx + 1}
                    </div>
                    <div className="flex flex-col items-start min-w-0 w-full">
                      <span
                        className={`text-[10px] font-black uppercase tracking-[0.15em] leading-none ${
                          isSelectedWinner ? 'text-white/70' : 'text-neutral-400'
                        }`}
                      >
                        Competitor
                      </span>
                      <span
                        className={`text-lg font-black uppercase truncate tracking-tight leading-none mt-1.5 w-full ${
                          isSelectedWinner ? 'text-white' : 'text-text'
                        }`}
                      >
                        {isBye ? 'BYE' : p.name || 'TBD'}
                      </span>
                    </div>
                  </div>
                  {isSelectedWinner && (
                    <div className="flex flex-col items-end relative z-10 shrink-0">
                      <Check size={20} strokeWidth={4} className="text-white mb-0.5" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-white/90">
                        Winner
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  const renderBracketLayout = () => {
    const totalRounds = rounds.length;
    if (totalRounds === 0) return null;

    if (tournament.type === 'double') {
      const roundKeys = Object.keys(roundMap);
      const winners = rounds.filter((_, i) => roundKeys[i]?.startsWith('W'));
      const losers = rounds.filter((_, i) => roundKeys[i]?.startsWith('L'));
      const final = rounds.filter((_, i) => roundKeys[i] === 'Final');

      return (
        <>
          {winners.map((rm) => renderRound(rm, '-w'))}
          {final.map((rm) => renderRound(rm, '-f'))}
          {[...losers].reverse().map((rm) => renderRound(rm, '-l'))}
        </>
      );
    }

    const finalRoundIdx = totalRounds - 1;
    if (totalRounds < 2) {
      return rounds.map((roundMatches) => renderRound(roundMatches));
    }

    const leftWing = rounds
      .slice(0, finalRoundIdx)
      .map((rm) => rm.slice(0, Math.ceil(rm.length / 2)));
    const rightWing = rounds
      .slice(0, finalRoundIdx)
      .map((rm) => rm.slice(Math.ceil(rm.length / 2)))
      .reverse();
    const center = rounds[finalRoundIdx];

    return (
      <>
        {leftWing.map((rm) => renderRound(rm, '-left'))}
        {renderRound(center, '-center')}
        {rightWing.map((rm) => renderRound(rm, '-right'))}
      </>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 italic overflow-hidden">
      <div className="px-3 sm:px-6 py-3 sm:py-5 flex flex-wrap items-center justify-between gap-2 sm:gap-4 border-b-4 border-border bg-surface shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBack}
            className="min-w-[40px] min-h-[40px] rounded-2xl bg-surface-muted flex items-center justify-center text-neutral-400 hover:text-primary hover:bg-surface transition-all active:scale-90 shrink-0"
            aria-label="Back to setup"
          >
            <ChevronLeft size={22} strokeWidth={3} />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-primary flex items-center justify-center text-white shrink-0">
              <Trophy size={20} strokeWidth={3} />
            </div>
            <div className="flex flex-col min-w-0">
              <h3 className="text-base sm:text-xl font-black text-text uppercase tracking-tight leading-none truncate">
                {tournament.name}
              </h3>
              <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mt-1">
                {tournament.type === 'single' ? 'Single' : 'Double'} Elimination
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => adjustZoom(0.8)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-surface border-2 border-border rounded-xl text-neutral-400 hover:text-primary transition-all active:scale-95"
            aria-label="Zoom out"
          >
            <ZoomOut size={16} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={() => adjustZoom(1.25)}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-surface border-2 border-border rounded-xl text-neutral-400 hover:text-primary transition-all active:scale-95"
            aria-label="Zoom in"
          >
            <ZoomIn size={16} strokeWidth={2.5} />
          </button>
          <button
            onClick={resetView}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center p-2 bg-surface border-2 border-border rounded-xl text-neutral-400 hover:text-primary hover:border-primary/20 transition-all active:scale-95"
            title="Reset View"
          >
            <Maximize2 size={16} strokeWidth={3} />
          </button>
          <button
            onClick={handleExport}
            className="min-h-[36px] px-3 sm:px-6 py-2 bg-surface border-2 border-border rounded-xl text-neutral-400 hover:text-primary hover:border-primary/20 transition-all flex items-center gap-2 text-xs font-black uppercase tracking-widest"
            title="Export as PNG"
          >
            <Download size={16} strokeWidth={3} />
            <span className="hidden sm:inline">Export Image</span>
          </button>
        </div>

        <div className="w-full lg:w-auto flex items-center justify-center">
          <div className="flex items-center justify-start sm:justify-center gap-1.5 bg-surface-muted p-1 rounded-2xl overflow-x-auto max-w-full no-scrollbar">
            {navigationButtons.map((btn, idx) => (
              <button
                key={`${btn.label}-${idx}`}
                onClick={btn.onClick}
                className={`min-h-[36px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-black transition-all active:scale-95 uppercase tracking-widest shrink-0 ${btn.color}`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handleContainerPointerDown}
        onPointerMove={handleContainerPointerMove}
        onPointerUp={handleContainerPointerUp}
        onPointerCancel={handleContainerPointerUp}
        className="flex-1 relative overflow-hidden bg-slate-50/10 cursor-grab active:cursor-grabbing touch-none"
      >
        <motion.div
          drag
          dragMomentum={true}
          dragElastic={0}
          style={{ x, y, scale, transformOrigin: '0 0' }}
          className="absolute top-0 left-0"
        >
          <div ref={roundsRef} className="relative rounds-container w-max">
            <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-0">
              {matches.map((m) => {
                if (!m.nextMatchId) return null;
                const start = matchPositions[m.id];
                const nextMatch = matches.find((nm) => nm.id === m.nextMatchId);
                if (!nextMatch) return null;
                const end = matchPositions[nextMatch.id];
                if (!start || !end) return null;

                return (
                  <g key={`link-${m.id}`}>
                    <line
                      x1={start.x}
                      y1={start.y}
                      x2={end.x}
                      y2={end.y}
                      stroke="black"
                      strokeWidth="6"
                      strokeLinecap="round"
                      style={{ opacity: 0.8 }}
                    />
                  </g>
                );
              })}
            </svg>

            <div className="flex gap-60 min-w-max items-center justify-center relative z-10 p-20">
              {renderBracketLayout()}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
