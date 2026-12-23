import { describe, it, expect } from 'vitest';
import {
  BASE_RATING,
  K_FACTOR,
  calculateEloDelta,
  computeEloStats,
  recalculateEloHistory,
  suggestBalancedMatchup,
} from '../components/tools/classroom/Tournaments/eloLogic';
import type { EloMatch } from '../components/tools/classroom/Tournaments/types';

describe('Tournaments ELO Logic', () => {
  it('computes equal opposite deltas for equal starting ratings', () => {
    const res = calculateEloDelta(BASE_RATING, BASE_RATING);
    expect(res.winnerDelta).toBe(Math.round(K_FACTOR * 0.5));
    expect(res.loserDelta).toBe(-Math.round(K_FACTOR * 0.5));
    expect(res.winnerNew).toBe(BASE_RATING + 16);
    expect(res.loserNew).toBe(BASE_RATING - 16);
  });

  it('awards a larger delta for an upset win than an expected win', () => {
    const upset = calculateEloDelta(1000, 1400);
    const favorite = calculateEloDelta(1400, 1000);
    expect(upset.winnerDelta).toBeGreaterThan(favorite.winnerDelta);
    expect(upset.winnerDelta).toBeGreaterThan(20);
    expect(favorite.winnerDelta).toBeLessThan(8);
  });

  it('replays match history chronologically (newest-first input)', () => {
    // History is stored newest-first
    const history: EloMatch[] = [
      { id: 2, winner: 'Bob', loser: 'Alice', winnerOld: 0, winnerNew: 0, loserOld: 0, loserNew: 0, date: '2026-01-02' },
      { id: 1, winner: 'Alice', loser: 'Bob', winnerOld: 0, winnerNew: 0, loserOld: 0, loserNew: 0, date: '2026-01-01' },
    ];
    const result = recalculateEloHistory(['Alice', 'Bob', 'Cara'], history);

    expect(result.ratings.Cara).toBe(BASE_RATING);
    // Match 1: Alice 1200->1216, Bob 1200->1184; Match 2: Bob beats Alice (upset > 16)
    expect(result.ratings.Bob).toBeGreaterThan(BASE_RATING);
    expect(result.ratings.Alice).toBeLessThan(BASE_RATING);
    expect(result.history[1].winnerOld).toBe(1200);
    expect(result.history[1].winnerNew).toBe(1216);
    expect(result.history[0].winnerOld).toBe(1184);
  });

  it('computes wins, losses, and most recent rating deltas per participant', () => {
    const rawHistory: EloMatch[] = [
      { id: 2, winner: 'Bob', loser: 'Alice', winnerOld: 0, winnerNew: 0, loserOld: 0, loserNew: 0, date: '2026-01-02' },
      { id: 1, winner: 'Alice', loser: 'Bob', winnerOld: 0, winnerNew: 0, loserOld: 0, loserNew: 0, date: '2026-01-01' },
    ];
    const { history } = recalculateEloHistory(['Alice', 'Bob', 'Cara'], rawHistory);
    const stats = computeEloStats(['Alice', 'Bob', 'Cara'], history);

    expect(stats.Alice.wins).toBe(1);
    expect(stats.Alice.losses).toBe(1);
    expect(stats.Alice.lastDelta).toBeLessThan(0);

    expect(stats.Bob.wins).toBe(1);
    expect(stats.Bob.losses).toBe(1);
    expect(stats.Bob.lastDelta).toBeGreaterThan(0);

    expect(stats.Cara).toEqual({ wins: 0, losses: 0, lastDelta: null });
  });

  it('suggests balanced matchups avoiding the latest match and prioritizing fewer games', () => {
    expect(suggestBalancedMatchup(['Alice'], {}, [])).toBeNull();

    const history: EloMatch[] = [
      { id: 1, winner: 'Alice', loser: 'Bob', winnerOld: 1200, winnerNew: 1216, loserOld: 1200, loserNew: 1184, date: '2026-01-01' },
    ];
    const pair = suggestBalancedMatchup(
      ['Alice', 'Bob', 'Cara', 'Dan'],
      { Alice: 1216, Bob: 1184, Cara: 1200, Dan: 1200 },
      history
    );
    expect(pair).toEqual(['Cara', 'Dan']);

    const altPair = suggestBalancedMatchup(
      ['Alice', 'Bob', 'Cara', 'Dan'],
      { Alice: 1216, Bob: 1184, Cara: 1200, Dan: 1200 },
      history,
      pair
    );
    expect(altPair).not.toEqual(['Cara', 'Dan']);
  });
});
