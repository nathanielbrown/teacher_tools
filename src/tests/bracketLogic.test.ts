import { describe, it, expect } from 'vitest';
import {
  getNextPowerOfTwo,
  generateSingleElimination,
  generateDoubleElimination,
  applyMatchWinner,
  getTournamentChampion,
  getBracketProgress,
  isByeMatch,
} from '../components/tools/classroom/Tournaments/bracketLogic';

describe('Tournaments Bracket Logic', () => {
  it('computes the next power of two (minimum 2)', () => {
    expect(getNextPowerOfTwo(1)).toBe(2);
    expect(getNextPowerOfTwo(2)).toBe(2);
    expect(getNextPowerOfTwo(3)).toBe(4);
    expect(getNextPowerOfTwo(5)).toBe(8);
    expect(getNextPowerOfTwo(8)).toBe(8);
  });

  it('generates single-elimination brackets and advances winners cleanly', () => {
    const matches = generateSingleElimination(['Alice', 'Bob', 'Cara', 'Dan']);
    expect(matches).toHaveLength(3); // 2 round-1 matches + 1 final

    const afterM0 = applyMatchWinner(matches, 'r1-m0', 'Alice');
    const afterM1 = applyMatchWinner(afterM0, 'r1-m1', 'Dan');

    const finalMatch = afterM1.find((m) => m.id === 'r2-m0');
    expect(finalMatch).toBeDefined();
    expect(finalMatch?.participants.map((p) => p.id)).toEqual(['Alice', 'Dan']);

    // Changing a round-1 winner updates the existing slot cleanly without duplicating
    const changedM0 = applyMatchWinner(afterM1, 'r1-m0', 'Bob');
    const updatedFinal = changedM0.find((m) => m.id === 'r2-m0');
    expect(updatedFinal?.participants.map((p) => p.id)).toEqual(['Bob', 'Dan']);
  });

  it('generates BYE slots for non-power-of-two rosters and auto-advances them', () => {
    const matches3 = generateSingleElimination(['Alice', 'Bob', 'Cara']);
    const byeMatch = matches3.find((m) => m.id === 'r1-m1');
    expect(byeMatch?.state).toBe('DONE');
    expect(byeMatch?.participants[0].isWinner).toBe(true);
    expect(byeMatch?.participants[1].id).toBe('bye');

    // Cara should already be advanced into the final
    const final3 = matches3.find((m) => m.id === 'r2-m0');
    expect(final3?.participants.some((p) => p.id === 'Cara')).toBe(true);

    // 5 and 6 players: zero BYE-vs-BYE matches and balanced distribution
    [5, 6].forEach((count) => {
      const players = Array.from({ length: count }, (_, i) => `P${i + 1}`);
      const bracket = generateSingleElimination(players);
      const r1 = bracket.filter((m) => m.tournamentRoundText === '1');
      r1.forEach((m) => {
        const byeCount = m.participants.filter((p) => p.id === 'bye').length;
        expect(byeCount).toBeLessThanOrEqual(1);
      });
      const r2 = bracket.filter((m) => m.tournamentRoundText === '2');
      const advancedCount = r2.reduce(
        (sum, m) => sum + m.participants.filter((p) => p.id && p.id !== 'TBD').length,
        0
      );
      expect(advancedCount).toBe(8 - count);
    });
  });

  it('clears and invalidates downstream decisions when undoing or changing a winner', () => {
    let matches = generateSingleElimination(['Alice', 'Bob', 'Cara', 'Dan']);
    matches = applyMatchWinner(matches, 'r1-m0', 'Alice');
    matches = applyMatchWinner(matches, 'r1-m1', 'Dan');
    matches = applyMatchWinner(matches, 'r2-m0', 'Alice');
    expect(getTournamentChampion(matches)).toBe('Alice');

    // Changing r1-m0 from Alice to Bob should clear the final decision
    const changed = applyMatchWinner(matches, 'r1-m0', 'Bob');
    expect(getTournamentChampion(changed)).toBeNull();
    const changedFinal = changed.find((m) => m.id === 'r2-m0');
    expect(changedFinal?.state).toBe('SCHEDULED');
    expect(changedFinal?.participants.map((p) => p.id)).toEqual(['Bob', 'Dan']);

    // Clearing r1-m1 should reset slot in final back to empty/TBD
    const cleared = applyMatchWinner(changed, 'r1-m1', '');
    const clearedM1 = cleared.find((m) => m.id === 'r1-m1');
    expect(clearedM1?.state).toBe('SCHEDULED');
    expect(clearedM1?.participants.every((p) => !p.isWinner)).toBe(true);
    const clearedFinal = cleared.find((m) => m.id === 'r2-m0');
    expect(clearedFinal?.participants.some((p) => p.id === 'Dan')).toBe(false);
    expect(clearedFinal?.participants.some((p) => p.id === 'Bob')).toBe(true);
  });

  it('computes bracket progress ignoring BYE matches', () => {
    let matches = generateSingleElimination(['Alice', 'Bob', 'Cara']);
    const initial = getBracketProgress(matches);
    expect(initial.total).toBe(2); // r1-m0 and r2-m0
    expect(initial.completed).toBe(0);
    expect(initial.readyMatches.map((m) => m.id)).toEqual(['r1-m0']);

    matches = applyMatchWinner(matches, 'r1-m0', 'Alice');
    const mid = getBracketProgress(matches);
    expect(mid.completed).toBe(1);
    expect(mid.readyMatches.map((m) => m.id)).toEqual(['r2-m0']);

    matches = applyMatchWinner(matches, 'r2-m0', 'Cara');
    expect(getTournamentChampion(matches)).toBe('Cara');
    expect(getBracketProgress(matches).completed).toBe(2);
  });

  it('generates standard 2-player, 4-player, 5-player, and 8-player double-elimination brackets', () => {
    // 2-player double elimination renders a single Final match
    const de2 = generateDoubleElimination(['Alice', 'Bob']);
    expect(de2).toHaveLength(1);
    expect(de2[0].tournamentRoundText).toBe('Final');

    // 4-player double elimination routes Winners Final loser into Losers Final (L2)
    let de4 = generateDoubleElimination(['Alice', 'Bob', 'Cara', 'Dan']);
    expect(de4.find((m) => m.id === 'GF-1')).toBeDefined();

    de4 = applyMatchWinner(de4, 'W-r1-m0', 'Alice');
    expect(de4.find((m) => m.id === 'L-R1-M0')?.participants.some((p) => p.id === 'Bob')).toBe(
      true
    );

    de4 = applyMatchWinner(de4, 'W-r1-m1', 'Cara');
    de4 = applyMatchWinner(de4, 'W-r2-m0', 'Alice');
    // Cara (Winners Final loser) drops to L-R2-M0
    expect(de4.find((m) => m.id === 'L-R2-M0')?.participants.some((p) => p.id === 'Cara')).toBe(
      true
    );
    de4 = applyMatchWinner(de4, 'L-R1-M0', 'Bob');
    de4 = applyMatchWinner(de4, 'L-R2-M0', 'Bob');
    expect(de4.find((m) => m.id === 'GF-1')?.participants.map((p) => p.id)).toEqual([
      'Alice',
      'Bob',
    ]);

    // 8-player double elimination has 4 losers rounds (L1..L4) and no slot collisions
    const de8 = generateDoubleElimination(['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
    const losersRounds = new Set(
      de8.filter((m) => m.tournamentRoundText.startsWith('L')).map((m) => m.tournamentRoundText)
    );
    expect(Array.from(losersRounds).sort()).toEqual(['L1', 'L2', 'L3', 'L4']);
    expect(de8.find((m) => m.id === 'W-r3-m0')?.loserNextMatchId).toBe('L-R4-M0');

    // 5-player double elimination propagates BYEs cleanly without stuck matches
    const de5 = generateDoubleElimination(['P1', 'P2', 'P3', 'P4', 'P5']);
    const byeMatches = de5.filter((m) => isByeMatch(m));
    expect(byeMatches.length).toBeGreaterThan(0);
    expect(de5.find((m) => m.id === 'L-R1-M0')?.participants.some((p) => p.id === 'bye')).toBe(
      true
    );
  });

  it('places feeder winners into deterministic slots regardless of completion order', () => {
    const initial = generateSingleElimination(['Alice', 'Bob', 'Cara', 'Dan']);

    // Decide the second feeder (r1-m1) BEFORE the first feeder (r1-m0).
    const afterM1 = applyMatchWinner(initial, 'r1-m1', 'Dan');
    const partialFinal = afterM1.find((m) => m.id === 'r2-m0');
    expect(partialFinal?.participants.map((p) => p.id)).toEqual(['', 'Dan']);

    const afterM0 = applyMatchWinner(afterM1, 'r1-m0', 'Alice');
    const completeFinal = afterM0.find((m) => m.id === 'r2-m0');
    expect(completeFinal?.participants.map((p) => p.id)).toEqual(['Alice', 'Dan']);
  });
});
