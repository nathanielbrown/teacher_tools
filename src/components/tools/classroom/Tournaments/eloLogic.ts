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
