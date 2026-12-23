import { EloMatch } from './types';

export const K_FACTOR = 32;
export const BASE_RATING = 1200;

export interface EloDeltaResult {
  winnerOld: number;
  winnerNew: number;
  loserOld: number;
  loserNew: number;
  winnerDelta: number;
  loserDelta: number;
}

export interface EloPlayerStats {
  wins: number;
  losses: number;
  lastDelta: number | null;
}

/**
 * Computes updated ELO ratings and deltas for a completed match.
 */
export const calculateEloDelta = (
  winnerRating: number,
  loserRating: number
): EloDeltaResult => {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserRating - winnerRating) / 400));
  const expectedLoser = 1 / (1 + Math.pow(10, (winnerRating - loserRating) / 400));
  const winnerNew = Math.round(winnerRating + K_FACTOR * (1 - expectedWinner));
  const loserNew = Math.round(loserRating + K_FACTOR * (0 - expectedLoser));

  return {
    winnerOld: winnerRating,
    winnerNew,
    loserOld: loserRating,
    loserNew,
    winnerDelta: winnerNew - winnerRating,
    loserDelta: loserNew - loserRating,
  };
};

/**
 * Replays match history chronologically to rebuild all participant ELO ratings.
 */
export const recalculateEloHistory = (
  participants: string[],
  history: EloMatch[]
): { ratings: Record<string, number>; history: EloMatch[] } => {
  const ratings: Record<string, number> = {};
  participants.forEach((participant) => {
    ratings[participant] = BASE_RATING;
  });

  const chronological = [...history].reverse().map((match) => {
    if (!match.winner || !match.loser) return match;
    const result = calculateEloDelta(
      ratings[match.winner] ?? BASE_RATING,
      ratings[match.loser] ?? BASE_RATING
    );
    ratings[match.winner] = result.winnerNew;
    ratings[match.loser] = result.loserNew;
    return {
      ...match,
      winnerOld: result.winnerOld,
      winnerNew: result.winnerNew,
      loserOld: result.loserOld,
      loserNew: result.loserNew,
    };
  });

  return {
    ratings,
    history: chronological.reverse(),
  };
};

/**
 * Computes win/loss totals and the most recent rating delta for every participant.
 * Expects `history` ordered newest-first.
 */
export const computeEloStats = (
  participants: string[],
  history: EloMatch[]
): Record<string, EloPlayerStats> => {
  const stats: Record<string, EloPlayerStats> = {};
  participants.forEach((p) => {
    stats[p] = { wins: 0, losses: 0, lastDelta: null };
  });

  history.forEach((match) => {
    if (!match.winner || !match.loser) return;

    if (!stats[match.winner]) {
      stats[match.winner] = { wins: 0, losses: 0, lastDelta: null };
    }
    if (!stats[match.loser]) {
      stats[match.loser] = { wins: 0, losses: 0, lastDelta: null };
    }

    stats[match.winner].wins += 1;
    if (stats[match.winner].lastDelta === null) {
      stats[match.winner].lastDelta = match.winnerNew - match.winnerOld;
    }

    stats[match.loser].losses += 1;
    if (stats[match.loser].lastDelta === null) {
      stats[match.loser].lastDelta = match.loserNew - match.loserOld;
    }
  });

  return stats;
};

/**
 * Suggests a balanced matchup between two participants with similar ratings,
 * preferring players with fewer games played and avoiding repeating the latest match.
 */
export const suggestBalancedMatchup = (
  participants: string[],
  ratings: Record<string, number>,
  history: EloMatch[],
  excludePair?: [string, string] | null
): [string, string] | null => {
  if (participants.length < 2) return null;

  const stats = computeEloStats(participants, history);
  const gamesPlayed = (p: string) => (stats[p]?.wins ?? 0) + (stats[p]?.losses ?? 0);

  const sorted = [...participants].sort((a, b) => {
    const ratingDiff = (ratings[b] ?? BASE_RATING) - (ratings[a] ?? BASE_RATING);
    if (ratingDiff !== 0) return ratingDiff;
    return gamesPlayed(a) - gamesPlayed(b);
  });

  const latest = history[0];
  const isSamePair = (a: string, b: string, x?: string | null, y?: string | null) =>
    Boolean(x && y && ((a === x && b === y) || (a === y && b === x)));

  interface Candidate {
    pair: [string, string];
    score: number;
  }

  const candidates: Candidate[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const maxJ = Math.min(sorted.length, i + 4);
    for (let j = i + 1; j < maxJ; j++) {
      const a = sorted[i];
      const b = sorted[j];
      const ratingDiff = Math.abs((ratings[a] ?? BASE_RATING) - (ratings[b] ?? BASE_RATING));
      const gamesPenalty = (gamesPlayed(a) + gamesPlayed(b)) * 8;
      const latestPenalty =
        participants.length > 2 && isSamePair(a, b, latest?.winner, latest?.loser) ? 1000 : 0;
      const excludePenalty =
        participants.length > 2 && excludePair && isSamePair(a, b, excludePair[0], excludePair[1])
          ? 2000
          : 0;
      candidates.push({
        pair: [a, b],
        score: ratingDiff + gamesPenalty + latestPenalty + excludePenalty,
      });
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates[0]?.pair ?? [sorted[0], sorted[1]];
};
