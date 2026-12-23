import { describe, it, expect } from 'vitest';
import {
  generateDoubleElimination,
  generateSingleElimination,
} from '../components/tools/classroom/Tournaments/bracketLogic';
import {
  buildOrthogonalPath,
  computeBracketConnectors,
  MatchRect,
} from '../components/tools/classroom/Tournaments/connectorGeometry';
import { BracketMatch, TournamentType } from '../components/tools/classroom/Tournaments/types';

const CARD_WIDTH = 320;
const CARD_HEIGHT = 172;
const COL_GAP = 176;
const MATCH_GAP = 56;
const HEADER_HEIGHT = 24;
const SLOT_HEIGHT = 74;

/**
 * Simulates the flexbox `items-stretch` + `justify-around` bracket board layout
 * matching `BracketManager.tsx`.
 */
const simulateStretchLayout = (
  matches: BracketMatch[],
  type: TournamentType
): Record<string, MatchRect> => {
  const grouped: BracketMatch[][] = [];
  const indexMap: Record<string, number> = {};
  let nextRoundIdx = 0;

  matches.forEach((m) => {
    const key = m.tournamentRoundText;
    if (indexMap[key] === undefined) {
      indexMap[key] = nextRoundIdx++;
    }
    const idx = indexMap[key];
    if (!grouped[idx]) grouped[idx] = [];
    grouped[idx].push(m);
  });

  const columns: BracketMatch[][] = [];
  if (type === 'double' && grouped.length > 1) {
    const roundKeys = Object.keys(indexMap);
    const winners = grouped.filter((_, i) => roundKeys[i]?.startsWith('W'));
    const losers = grouped.filter((_, i) => roundKeys[i]?.startsWith('L'));
    const final = grouped.filter((_, i) => roundKeys[i] === 'Final');
    columns.push(...winners, ...final, ...[...losers].reverse());
  } else if (grouped.length >= 2) {
    const finalIdx = grouped.length - 1;
    const leftWing = grouped
      .slice(0, finalIdx)
      .map((rm) => rm.slice(0, Math.ceil(rm.length / 2)));
    const rightWing = grouped
      .slice(0, finalIdx)
      .map((rm) => rm.slice(Math.ceil(rm.length / 2)))
      .reverse();
    columns.push(...leftWing, grouped[finalIdx], ...rightWing);
  } else {
    columns.push(...grouped);
  }

  const maxMatchesInCol = Math.max(...columns.map((c) => c.length));
  const boardHeight = maxMatchesInCol * CARD_HEIGHT + (maxMatchesInCol - 1) * MATCH_GAP;

  const positions: Record<string, MatchRect> = {};
  columns.forEach((col, colIdx) => {
    const left = colIdx * (CARD_WIDTH + COL_GAP);
    const totalCardsHeight = col.length * CARD_HEIGHT;
    const remainingSpace = Math.max(boardHeight - totalCardsHeight, 0);
    const slotSpace = remainingSpace / col.length;

    col.forEach((match, rowIdx) => {
      const top = slotSpace * (rowIdx + 0.5) + rowIdx * CARD_HEIGHT;
      const bottom = top + CARD_HEIGHT;
      positions[match.id] = {
        x: left + CARD_WIDTH / 2,
        y: top + CARD_HEIGHT / 2,
        left,
        right: left + CARD_WIDTH,
        top,
        bottom,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        slotYs: [
          top + HEADER_HEIGHT + SLOT_HEIGHT * 0.5,
          top + HEADER_HEIGHT + SLOT_HEIGHT * 1.5,
        ],
      };
    });
  });

  return positions;
};

const intervalsOverlap = (aMin: number, aMax: number, bMin: number, bMax: number): boolean =>
  Math.min(aMax, bMax) - Math.max(aMin, bMin) > 0.5;

const assertNoOverlaps = (
  matches: BracketMatch[],
  positions: Record<string, MatchRect>
) => {
  const connectors = computeBracketConnectors(matches, positions);
  const expectedCount = matches.filter((m) => m.nextMatchId !== null).length;
  expect(connectors).toHaveLength(expectedCount);

  // Zero vertical segment overlaps for any two connectors sharing a midX within 1px.
  const bent = connectors.filter((c) => Math.abs(c.sy - c.ey) >= 1);
  for (let i = 0; i < bent.length; i++) {
    for (let j = i + 1; j < bent.length; j++) {
      const a = bent[i];
      const b = bent[j];
      if (Math.abs(a.midX - b.midX) < 1) {
        const overlaps = intervalsOverlap(
          Math.min(a.sy, a.ey),
          Math.max(a.sy, a.ey),
          Math.min(b.sy, b.ey),
          Math.max(b.sy, b.ey)
        );
        expect(overlaps, `Vertical overlap between ${a.id} and ${b.id} at midX=${a.midX}`).toBe(
          false
        );
      }
    }
  }

  // Zero horizontal entry overlaps: 2-to-1 feeders into the same side of a target have distinct ey values.
  const entryGroups = new Map<string, typeof connectors>();
  connectors.forEach((c) => {
    const start = positions[c.fromMatchId];
    const end = positions[c.toMatchId];
    const key = `${c.toMatchId}:${start.x < end.x ? 'left' : 'right'}`;
    const list = entryGroups.get(key) ?? [];
    list.push(c);
    entryGroups.set(key, list);
  });

  entryGroups.forEach((group) => {
    if (group.length < 2) return;
    const sorted = [...group].sort((a, b) => positions[a.fromMatchId].y - positions[b.fromMatchId].y);
    const endRect = positions[sorted[0].toMatchId];
    if (sorted.length === 2 && endRect.slotYs) {
      expect(sorted[0].ey).toBeCloseTo(endRect.slotYs[0], 1);
      expect(sorted[1].ey).toBeCloseTo(endRect.slotYs[1], 1);
    }
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        expect(Math.abs(sorted[i].ey - sorted[j].ey)).toBeGreaterThan(10);
      }
    }
  });
};

describe('Bracket connector geometry', () => {
  it('buildOrthogonalPath returns straight H path when aligned and rounded Q path when bent', () => {
    expect(buildOrthogonalPath(100, 200, 200, 300, 200)).toBe('M 100 200 H 300');
    expect(buildOrthogonalPath(100, 200, 200, 300, 200.4)).toBe('M 100 200 H 300');

    const bent = buildOrthogonalPath(100, 100, 200, 300, 260);
    expect(bent).toContain('Q');
    expect(bent).toContain('M 100 100');
    expect(bent).toContain('H 300');
  });

  it('produces zero vertical or entry overlaps for 4, 8, 16, and 32 player single-elimination brackets', () => {
    [4, 8, 16, 32].forEach((count) => {
      const players = Array.from({ length: count }, (_, i) => `P${i + 1}`);
      const matches = generateSingleElimination(players);
      const positions = simulateStretchLayout(matches, 'single');
      assertNoOverlaps(matches, positions);
    });
  });

  it('produces zero vertical or entry overlaps for 4, 8, 16, and 32 player double-elimination brackets', () => {
    [4, 8, 16, 32].forEach((count) => {
      const players = Array.from({ length: count }, (_, i) => `P${i + 1}`);
      const matches = generateDoubleElimination(players);
      const positions = simulateStretchLayout(matches, 'double');
      assertNoOverlaps(matches, positions);
    });
  });

  it('staggers vertical midX lanes defensively when vertical spans overlap in a compressed layout', () => {
    // Simulates the old items-center compression where adjacent round pairs share the same vertical span.
    const matches: BracketMatch[] = [
      {
        id: 'm1',
        nextMatchId: 't1',
        tournamentRoundText: '1',
        state: 'DONE',
        participants: [
          { id: 'A', name: 'A', isWinner: true },
          { id: 'B', name: 'B' },
        ],
      },
      {
        id: 'm2',
        nextMatchId: 't1',
        tournamentRoundText: '1',
        state: 'SCHEDULED',
        participants: [
          { id: 'C', name: 'C' },
          { id: 'D', name: 'D' },
        ],
      },
      {
        id: 'm3',
        nextMatchId: 't2',
        tournamentRoundText: '1',
        state: 'SCHEDULED',
        participants: [
          { id: 'E', name: 'E' },
          { id: 'F', name: 'F' },
        ],
      },
      {
        id: 'm4',
        nextMatchId: 't2',
        tournamentRoundText: '1',
        state: 'SCHEDULED',
        participants: [
          { id: 'G', name: 'G' },
          { id: 'H', name: 'H' },
        ],
      },
      {
        id: 't1',
        nextMatchId: null,
        tournamentRoundText: '2',
        state: 'SCHEDULED',
        participants: [
          { id: 'A', name: 'A' },
          { id: '', name: 'TBD' },
        ],
      },
      {
        id: 't2',
        nextMatchId: null,
        tournamentRoundText: '2',
        state: 'SCHEDULED',
        participants: [
          { id: '', name: 'TBD' },
          { id: '', name: 'TBD' },
        ],
      },
    ];

    const makeRect = (left: number, top: number): MatchRect => ({
      x: left + 160,
      y: top + 86,
      left,
      right: left + 320,
      top,
      bottom: top + 172,
      width: 320,
      height: 172,
      slotYs: [top + 61, top + 135],
    });

    // t1 and t2 are tightly packed near the vertical center so m1->t1 overlaps m2->t1 and m3->t2.
    const compressedPositions: Record<string, MatchRect> = {
      m1: makeRect(0, 0),
      m2: makeRect(0, 220),
      m3: makeRect(0, 440),
      m4: makeRect(0, 660),
      t1: makeRect(496, 240),
      t2: makeRect(496, 420),
    };

    const connectors = computeBracketConnectors(matches, compressedPositions);
    const byId = Object.fromEntries(connectors.map((c) => [c.fromMatchId, c]));

    // Ensure no two vertically overlapping connectors share the same midX.
    for (let i = 0; i < connectors.length; i++) {
      for (let j = i + 1; j < connectors.length; j++) {
        const a = connectors[i];
        const b = connectors[j];
        const overlaps = intervalsOverlap(
          Math.min(a.sy, a.ey),
          Math.max(a.sy, a.ey),
          Math.min(b.sy, b.ey),
          Math.max(b.sy, b.ey)
        );
        if (overlaps) {
          expect(Math.abs(a.midX - b.midX)).toBeGreaterThan(5);
        }
      }
    }

    // Completed connector renders after incomplete ones so active lines stay on top.
    expect(connectors[connectors.length - 1].fromMatchId).toBe('m1');
    expect(byId.m1.ey).toBe(compressedPositions.t1.slotYs?.[0]);
    expect(byId.m2.ey).toBe(compressedPositions.t1.slotYs?.[1]);
  });
});
