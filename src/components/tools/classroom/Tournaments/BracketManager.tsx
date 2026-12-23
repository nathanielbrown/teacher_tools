import React, {
  useState,
  useMemo,
  useRef,
  useCallback,
  useLayoutEffect,
  useEffect,
  Dispatch,
  SetStateAction,
} from 'react';
import { motion, useMotionValue, animate } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Trophy,
  Check,
  Maximize2,
  ChevronLeft,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Target,
  GitBranch,
  List,
} from 'lucide-react';
import * as htmlToImage from 'html-to-image';
import { useSettings } from '@contexts/SettingsContext';
import { SegmentedControl } from '@shared';
import { audioEngine, downloadDataUrl } from '@utils';
import {
  applyMatchWinner,
  getBracketProgress,
  getTournamentChampion,
  isByeMatch,
  isMatchReady,
} from './bracketLogic';
import { computeBracketConnectors, MatchRect } from './connectorGeometry';
import { BracketMatch, Tournament, TournamentType } from './types';

interface BracketManagerProps {
  tournament: Tournament;
  setTournaments: Dispatch<SetStateAction<Tournament[]>>;
  activeTournamentId: string | null;
  onBack: () => void;
  onResetBracket: () => void;
}

interface NavButton {
  label: string;
  onClick: () => void;
  color: string;
}

type BracketViewMode = 'bracket' | 'list';

/**
 * Formats a compact bracket round key (e.g. '1', 'W2', 'L3', 'Final') into a clear label.
 */
const formatRoundLabel = (
  roundText: string,
  roundIndex: number,
  totalRounds: number,
  type: TournamentType,
  groupSize?: number
): string => {
  if (roundText === 'Final') {
    return type === 'double' ? 'Grand Final' : 'Final';
  }
  if (roundText.startsWith('W')) {
    const roundNum = parseInt(roundText.slice(1), 10);
    if (groupSize && roundNum === groupSize) return 'Winners Final';
    return `Winners R${roundNum}`;
  }
  if (roundText.startsWith('L')) {
    const roundNum = parseInt(roundText.slice(1), 10);
    if (groupSize && roundNum === groupSize) return 'Losers Final';
    return `Losers R${roundNum}`;
  }
  const remaining = totalRounds - 1 - roundIndex;
  if (remaining === 0) return 'Final';
  if (remaining === 1) return 'Semifinals';
  if (remaining === 2) return 'Quarterfinals';
  return `Round ${roundText}`;
};

/**
 * Interactive zoomable/pannable bracket board (plus mobile-friendly List View)
 * supporting single and double elimination with orthogonal connectors, undo, and PNG export.
 */
export const BracketManager: React.FC<BracketManagerProps> = ({
  tournament,
  setTournaments,
  activeTournamentId,
  onBack,
  onResetBracket,
}) => {
  const { settings } = useSettings();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const scale = useMotionValue(1);
  const [viewMode, setViewMode] = useState<BracketViewMode>('bracket');
  const [matchPositions, setMatchPositions] = useState<Record<string, MatchRect>>({});
  const [hoveredMatchId, setHoveredMatchId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const roundsRef = useRef<HTMLDivElement>(null);
  const matchRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const listMatchRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const pinchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const matches = useMemo(() => tournament.matches || [], [tournament.matches]);

  const champion = useMemo(() => getTournamentChampion(matches), [matches]);
  const progress = useMemo(() => getBracketProgress(matches), [matches]);
  const connectors = useMemo(
    () => computeBracketConnectors(matches, matchPositions),
    [matches, matchPositions]
  );
  const prevChampionRef = useRef<string | null>(champion);

  useEffect(() => {
    if (prevChampionRef.current === null && champion !== null) {
      try {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      } catch {
        // Ignore confetti failures in headless environments.
      }
      audioEngine.playSuccess(settings.soundTheme);
    }
    prevChampionRef.current = champion;
  }, [champion, settings.soundTheme]);

  const handleExport = async () => {
    if (!roundsRef.current) return;
    try {
      const computedBg =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--color-background')
          .trim() || '#ffffff';
      const dataUrl = await htmlToImage.toPng(roundsRef.current, {
        backgroundColor: computedBg,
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
    const positions: Record<string, MatchRect> = {};
    const root = roundsRef.current;
    if (!root) return;

    Object.entries(matchRefs.current).forEach(([id, el]) => {
      if (!el) return;
      let curr: HTMLElement | null = el;
      let left = 0;
      let top = 0;

      while (curr && curr !== root) {
        left += curr.offsetLeft;
        top += curr.offsetTop;
        curr = curr.offsetParent as HTMLElement | null;
      }
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      const buttons = el.querySelectorAll('button');
      const slotYs: [number, number] | undefined =
        buttons.length >= 2 && buttons[0].offsetHeight > 0 && buttons[1].offsetHeight > 0
          ? [
              top + buttons[0].offsetTop + buttons[0].offsetHeight / 2,
              top + buttons[1].offsetTop + buttons[1].offsetHeight / 2,
            ]
          : undefined;
      positions[id] = {
        x: left + width / 2,
        y: top + height / 2,
        left,
        right: left + width,
        top,
        bottom: top + height,
        width,
        height,
        slotYs,
      };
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
      if (!rw || !rh || !cw || !ch) return;

      const targetScale = Math.min(
        Math.max(Math.min((cw * 0.9) / rw, (ch * 0.88) / rh), 0.12),
        1.25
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
    }, 60);
  }, [scale, x, y]);

  // Effect 1: Recalculate connector coordinates whenever matches or view mode change (never resets camera).
  useLayoutEffect(() => {
    if (viewMode !== 'bracket') return;
    updatePositions();
    const timer = setTimeout(updatePositions, 300);
    window.addEventListener('resize', updatePositions);

    const root = roundsRef.current;
    let observer: ResizeObserver | null = null;
    if (root && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        updatePositions();
      });
      observer.observe(root);
    }

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePositions);
      observer?.disconnect();
    };
  }, [updatePositions, matches, viewMode]);

  // Effect 2: Auto-fit camera only when opening a tournament, changing bracket structure, or switching to bracket view.
  useLayoutEffect(() => {
    if (viewMode !== 'bracket') return;
    zoomToFitAll();
  }, [tournament.id, tournament.type, matches.length, viewMode, zoomToFitAll]);

  const { rounds, roundMap, winnersCount, losersCount } = useMemo(() => {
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

    const keys = Object.keys(indexMap);
    return {
      rounds: grouped,
      roundMap: indexMap,
      winnersCount: keys.filter((k) => k.startsWith('W')).length,
      losersCount: keys.filter((k) => k.startsWith('L')).length,
    };
  }, [matches]);

  const getRoundDisplayLabel = useCallback(
    (roundText: string, idx: number) => {
      const groupSize = roundText.startsWith('W')
        ? winnersCount
        : roundText.startsWith('L')
          ? losersCount
          : undefined;
      return formatRoundLabel(roundText, idx, rounds.length, tournament.type, groupSize);
    },
    [rounds.length, tournament.type, winnersCount, losersCount]
  );

  const jumpToRound = useCallback(
    (roundIdx: number, wing?: 'left' | 'right' | 'center') => {
      if (viewMode !== 'bracket') setViewMode('bracket');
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
          minY = Math.min(minY, pos.y - 120);
          maxY = Math.max(maxY, pos.y + 120);
          count++;
        }
      });

      if (count === 0) return;

      const avgX = sumX / count;
      const roundHeight = maxY - minY;
      const container = containerRef.current;
      if (!container) return;

      const targetScale = Math.min(
        Math.max((container.offsetHeight * 0.8) / roundHeight, 0.2),
        1.25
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
    [rounds, matchPositions, scale, x, y, settings.soundTheme, viewMode]
  );

  const jumpToNextMatch = useCallback(() => {
    const nextMatch = progress.readyMatches[0];
    if (!nextMatch) return;
    audioEngine.playTick(settings.soundTheme);

    if (viewMode === 'list') {
      listMatchRefs.current[nextMatch.id]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    const pos = matchPositions[nextMatch.id];
    const container = containerRef.current;
    if (!pos || !container) return;

    const targetScale = Math.min(Math.max(scale.get(), 0.75), 1.15);
    animate(scale, targetScale, { type: 'spring', damping: 25, stiffness: 200 });
    animate(x, container.offsetWidth / 2 - pos.x * targetScale, {
      type: 'spring',
      damping: 25,
      stiffness: 200,
    });
    animate(y, container.offsetHeight / 2 - pos.y * targetScale, {
      type: 'spring',
      damping: 25,
      stiffness: 200,
    });
  }, [progress.readyMatches, viewMode, matchPositions, scale, x, y, settings.soundTheme]);

  const navigationButtons = useMemo<NavButton[]>(() => {
    const roundKeys = Object.keys(roundMap);

    if (tournament.type === 'double' && rounds.length > 1) {
      const winnersRounds = rounds.filter((_, i) => roundKeys[i]?.startsWith('W'));
      const losersRounds = rounds.filter((_, i) => roundKeys[i]?.startsWith('L'));
      const finalRound = rounds.filter((_, i) => roundKeys[i] === 'Final');

      return [
        ...winnersRounds.map((rm) => ({
          label: rm[0].tournamentRoundText,
          onClick: () => jumpToRound(roundMap[rm[0].tournamentRoundText], 'center'),
          color: 'bg-surface text-success hover:bg-success-bg',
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
            color: 'bg-surface text-caution hover:bg-caution-bg',
          }))
          .reverse(),
      ];
    }

    if (rounds.length <= 1) {
      return rounds.length === 1
        ? [
            {
              label: 'Final',
              onClick: () => jumpToRound(0, 'center'),
              color: 'bg-primary text-white hover:bg-primary/90',
            },
          ]
        : [];
    }

    const wingRounds = rounds.slice(0, -1);
    return [
      ...wingRounds.map((_, idx) => ({
        label: `L${idx + 1}`,
        onClick: () => jumpToRound(idx, 'left'),
        color: 'bg-surface text-success hover:bg-success-bg',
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
          color: 'bg-surface text-caution hover:bg-caution-bg',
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
    if (isByeMatch(match)) return;

    const clickedParticipant = match.participants.find((p) => p.id === participantId);
    if (clickedParticipant?.isWinner && match.state === 'DONE') {
      updateWinner(match.id, '');
      return;
    }
    updateWinner(match.id, participantId);
  };

  const zoomAtPoint = useCallback(
    (factor: number, clientX: number, clientY: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;

      const oldScale = scale.get();
      const newScale = Math.min(Math.max(oldScale * factor, 0.12), 2.5);
      const ratio = newScale / oldScale;

      x.set(px - (px - x.get()) * ratio);
      y.set(py - (py - y.get()) * ratio);
      scale.set(newScale);
    },
    [scale, x, y]
  );

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    zoomAtPoint(factor, e.clientX, e.clientY);
  };

  const resetView = () => {
    zoomToFitAll();
    audioEngine.playTick(settings.soundTheme);
  };

  const adjustZoom = (factor: number) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    zoomAtPoint(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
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
      const next = Math.min(
        Math.max(pinchStartRef.current.scale * (dist / pinchStartRef.current.dist), 0.12),
        2.5
      );
      scale.set(next);
    }
  };

  const handleContainerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pinchPointersRef.current.delete(e.pointerId);
    if (pinchPointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  const renderMatchCard = (m: BracketMatch, options?: { registerRef?: boolean; compact?: boolean }) => {
    const ready = isMatchReady(m);
    const bye = isByeMatch(m);

    return (
      <div
        ref={(el) => {
          if (options?.registerRef) {
            matchRefs.current[m.id] = el;
          } else {
            listMatchRefs.current[m.id] = el;
          }
        }}
        onMouseEnter={() => {
          if (options?.registerRef) setHoveredMatchId(m.id);
        }}
        onMouseLeave={() => {
          if (options?.registerRef) {
            setHoveredMatchId((prev) => (prev === m.id ? null : prev));
          }
        }}
        className={`${
          options?.compact ? 'w-full' : 'w-80'
        } bg-surface rounded-card border-4 overflow-hidden transition-colors z-10 relative ${
          ready
            ? 'border-primary'
            : m.state === 'DONE' && !bye
              ? 'border-success-border'
              : 'border-border'
        }`}
      >
        <div
          className={`h-6 text-[10px] font-black uppercase tracking-widest px-3 flex items-center justify-between ${
            ready
              ? 'bg-primary text-white'
              : bye
                ? 'bg-surface-muted text-text/40'
                : m.state === 'DONE'
                  ? 'bg-success-bg text-success'
                  : 'bg-surface-muted text-text/40'
          }`}
        >
          <span>{ready ? 'Up Next' : bye ? 'Bye' : m.state === 'DONE' ? 'Complete' : 'Waiting'}</span>
          {ready && <span>Tap winner</span>}
        </div>
        {m.participants.map((p, pIdx) => {
          const isBye = p.id === 'bye';
          const isTBD = !p.id || p.id === 'TBD';
          const isSelectedWinner = Boolean(p.isWinner);
          const displayName = isBye ? 'BYE' : isTBD ? p.sourceLabel || 'TBD' : p.name;

          return (
            <button
              key={pIdx}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                handleMatchClick(m, p.id);
              }}
              disabled={isTBD || isBye}
              title={
                isSelectedWinner && !bye
                  ? 'Click again to undo winner'
                  : isTBD || isBye
                    ? undefined
                    : `Select ${displayName} as winner`
              }
              className={`w-full px-4 py-4 flex items-center justify-between border-b-2 border-border last:border-b-0 transition-colors text-left ${
                isSelectedWinner
                  ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                  : isTBD || isBye
                    ? 'bg-surface-muted/60 text-text/40 cursor-default'
                    : 'bg-surface text-text hover:bg-primary/10 cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black shrink-0 tabular-nums ${
                    isSelectedWinner
                      ? 'bg-white/20 text-white'
                      : 'bg-surface-muted text-text/50'
                  }`}
                >
                  {pIdx + 1}
                </div>
                <span
                  className={`text-base font-black truncate tracking-tight leading-tight w-full ${
                    isTBD || isBye ? 'text-text/40 text-xs uppercase tracking-wider' : 'uppercase'
                  } ${isSelectedWinner ? 'text-white' : ''}`}
                >
                  {displayName}
                </span>
              </div>
              {isSelectedWinner && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] font-black uppercase tracking-wider text-white/90">
                    {p.resultText === 'ADVANCED' ? 'BYE' : 'Won'}
                  </span>
                  <Check size={18} strokeWidth={3.5} className="text-white" />
                </div>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderRound = (roundMatches: BracketMatch[], keySuffix = '') => {
    const roundText = roundMatches[0]?.tournamentRoundText ?? '';
    const rIdx = roundMap[roundText] ?? 0;
    const label = getRoundDisplayLabel(roundText, rIdx);

    return (
      <div
        key={`${roundText}${keySuffix}`}
        className="flex flex-col justify-around gap-14 py-4 relative min-w-[320px]"
      >
        <div className="absolute -top-14 left-1/2 -translate-x-1/2">
          <div className="px-5 py-1.5 bg-surface rounded-full border-2 border-border whitespace-nowrap">
            <span className="text-xs font-black text-primary uppercase tracking-widest block text-center">
              {label}
            </span>
          </div>
        </div>

        {roundMatches.map((m) => (
          <div key={m.id} className="relative flex items-center">
            {renderMatchCard(m, { registerRef: true })}
          </div>
        ))}
      </div>
    );
  };

  const renderBracketLayout = () => {
    const totalRounds = rounds.length;
    if (totalRounds === 0) return null;

    if (tournament.type === 'double' && totalRounds > 1) {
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

  const renderListView = () => {
    const readyMatches = progress.readyMatches;
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
        {readyMatches.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Target size={16} className="text-primary" strokeWidth={2.5} />
              <h4 className="text-xs font-black uppercase tracking-widest text-primary">
                Up Next ({readyMatches.length})
              </h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {readyMatches.map((m) => (
                <div key={`ready-${m.id}`}>{renderMatchCard(m, { compact: true })}</div>
              ))}
            </div>
          </section>
        )}

        {rounds.map((rm, idx) => {
          const roundText = rm[0]?.tournamentRoundText ?? '';
          const visibleMatches = rm.filter((m) => !isByeMatch(m));
          if (visibleMatches.length === 0) return null;

          return (
            <section key={`list-round-${roundText}-${idx}`} className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-text/60 border-b border-border pb-1.5">
                {getRoundDisplayLabel(roundText, idx)}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {visibleMatches.map((m) => (
                  <div key={m.id}>{renderMatchCard(m, { compact: true })}</div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 italic overflow-hidden bg-surface rounded-card border-2 border-border">
      {/* Toolbar */}
      <div className="px-3 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b-2 border-border bg-surface shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[38px] min-h-[38px] rounded-xl bg-surface-muted flex items-center justify-center text-text/60 hover:text-primary border border-border transition-all active:scale-95 shrink-0"
            aria-label="Back to setup"
          >
            <ChevronLeft size={20} strokeWidth={2.5} />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white shrink-0">
              <Trophy size={18} strokeWidth={2.5} />
            </div>
            <div className="flex flex-col min-w-0">
              <h3 className="text-sm sm:text-lg font-black text-text uppercase tracking-tight leading-none truncate">
                {tournament.name}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[10px] font-black text-text/50 uppercase tracking-widest">
                  {tournament.type === 'single' ? 'Single' : 'Double'} Elim
                </span>
                <span className="px-2 py-0.5 rounded-full bg-surface-muted border border-border text-[10px] font-black text-primary tabular-nums">
                  {progress.completed} / {progress.total}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={jumpToNextMatch}
            disabled={progress.readyMatches.length === 0}
            className="min-h-[36px] px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-40 flex items-center gap-1.5"
          >
            <Target size={14} strokeWidth={2.5} />
            <span>Next Match</span>
          </button>

          <SegmentedControl<BracketViewMode>
            value={viewMode}
            onChange={(next) => {
              setViewMode(next);
              audioEngine.playTick(settings.soundTheme);
            }}
            size="sm"
            options={[
              {
                value: 'bracket',
                label: <span className="hidden sm:inline">Bracket</span>,
                icon: <GitBranch size={14} strokeWidth={2.5} />,
                ariaLabel: 'Bracket view',
              },
              {
                value: 'list',
                label: <span className="hidden sm:inline">List</span>,
                icon: <List size={14} strokeWidth={2.5} />,
                ariaLabel: 'List view',
              },
            ]}
          />

          {viewMode === 'bracket' && (
            <>
              <button
                type="button"
                onClick={() => adjustZoom(0.8)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-surface border border-border rounded-xl text-text/60 hover:text-primary transition-all active:scale-95"
                aria-label="Zoom out"
              >
                <ZoomOut size={15} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(1.25)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-surface border border-border rounded-xl text-text/60 hover:text-primary transition-all active:scale-95"
                aria-label="Zoom in"
              >
                <ZoomIn size={15} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={resetView}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-surface border border-border rounded-xl text-text/60 hover:text-primary transition-all active:scale-95"
                title="Fit bracket to screen"
                aria-label="Fit bracket to screen"
              >
                <Maximize2 size={15} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="min-w-[36px] min-h-[36px] px-2.5 flex items-center justify-center gap-1.5 bg-surface border border-border rounded-xl text-text/60 hover:text-primary transition-all text-xs font-black uppercase tracking-wider"
                title="Export as PNG"
                aria-label="Export PNG"
              >
                <Download size={15} strokeWidth={2.5} />
                <span className="hidden md:inline">PNG</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onResetBracket}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-surface border border-border rounded-xl text-text/60 hover:text-caution hover:border-caution-border transition-all active:scale-95"
            title="Reset bracket"
            aria-label="Reset bracket"
          >
            <RotateCcw size={15} strokeWidth={2.5} />
          </button>
        </div>

        {viewMode === 'bracket' && navigationButtons.length > 1 && (
          <div className="w-full flex items-center justify-center">
            <div className="flex items-center gap-1.5 bg-surface-muted p-1 rounded-xl overflow-x-auto max-w-full no-scrollbar border border-border">
              {navigationButtons.map((btn, idx) => (
                <button
                  key={`${btn.label}-${idx}`}
                  type="button"
                  onClick={btn.onClick}
                  className={`min-h-[30px] px-3 py-1 rounded-lg text-xs font-black transition-all active:scale-95 uppercase tracking-wider shrink-0 ${btn.color}`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Champion Banner */}
      {champion && (
        <div className="px-4 py-3 bg-success-bg border-b-2 border-success-border flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Trophy size={22} className="text-success shrink-0" strokeWidth={2.5} />
            <div className="text-sm sm:text-base font-black text-success uppercase tracking-wide truncate">
              Champion: {champion}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {viewMode === 'bracket' && (
              <button
                type="button"
                onClick={handleExport}
                className="px-3 py-1.5 rounded-xl bg-surface border border-success-border text-success font-black text-xs uppercase tracking-wider hover:bg-success-bg transition-all flex items-center gap-1.5"
              >
                <Download size={14} strokeWidth={2.5} />
                Export PNG
              </button>
            )}
            <button
              type="button"
              onClick={onResetBracket}
              className="px-3 py-1.5 rounded-xl bg-surface border border-border text-text/70 font-black text-xs uppercase tracking-wider hover:text-caution hover:border-caution-border transition-all flex items-center gap-1.5"
            >
              <RotateCcw size={14} strokeWidth={2.5} />
              Reset Bracket
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      {viewMode === 'list' ? (
        renderListView()
      ) : (
        <div
          ref={containerRef}
          onWheel={handleWheel}
          onPointerDown={handleContainerPointerDown}
          onPointerMove={handleContainerPointerMove}
          onPointerUp={handleContainerPointerUp}
          onPointerCancel={handleContainerPointerUp}
          className="flex-1 relative overflow-hidden bg-background/40 cursor-grab active:cursor-grabbing touch-none"
        >
          <motion.div
            drag
            dragMomentum={false}
            dragElastic={0}
            style={{ x, y, scale, transformOrigin: '0 0' }}
            className="absolute top-0 left-0"
          >
            <div ref={roundsRef} className="relative rounds-container w-max">
              <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible z-0">
                {connectors.map((connector) => {
                  const isHighlighted =
                    hoveredMatchId !== null &&
                    (connector.fromMatchId === hoveredMatchId ||
                      connector.toMatchId === hoveredMatchId);
                  const stroke = isHighlighted
                    ? 'var(--color-primary)'
                    : connector.isCompleted
                      ? 'var(--color-primary)'
                      : 'var(--color-neutral-300)';
                  const opacity = hoveredMatchId === null ? 1 : isHighlighted ? 1 : 0.3;
                  const strokeWidth = isHighlighted ? 5 : 4;

                  return (
                    <g key={connector.id}>
                      <path
                        d={connector.path}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={strokeWidth}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={opacity}
                      />
                      <circle cx={connector.sx} cy={connector.sy} r={4} fill={stroke} opacity={opacity} />
                      <circle cx={connector.ex} cy={connector.ey} r={4} fill={stroke} opacity={opacity} />
                    </g>
                  );
                })}
              </svg>

              <div className="flex gap-44 min-w-max items-stretch justify-center relative z-10 pt-24 pb-20 px-20">
                {renderBracketLayout()}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
