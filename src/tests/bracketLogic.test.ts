import { describe, it, expect } from 'vitest';
import {
  getNextPowerOfTwo,
  generateSingleElimination,
  generateDoubleElimination,
  applyMatchWinner,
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

  it('generates BYE slots for non-power-of-two rosters', () => {
    const matches = generateSingleElimination(['Alice', 'Bob', 'Cara']);
    const byeMatch = matches.find((m) => m.id === 'r1-m1');
    expect(byeMatch?.state).toBe('DONE');
    expect(byeMatch?.participants[0].isWinner).toBe(true);
    expect(byeMatch?.participants[1].id).toBe('bye');
  });

  it('generates double-elimination brackets and routes losers into the losers bracket', () => {
    const matches = generateDoubleElimination(['Alice', 'Bob', 'Cara', 'Dan']);
    const gf = matches.find((m) => m.id === 'GF-1');
    expect(gf).toBeDefined();

    const updated = applyMatchWinner(matches, 'W-r1-m0', 'Alice');
    const losersRound1 = updated.find((m) => m.id === 'L-R1-M0');
    expect(losersRound1?.participants.some((p) => p.id === 'Bob')).toBe(true);
  });
});
