export type PegIndex = 0 | 1 | 2;

export type TowersState = [number[], number[], number[]];

export interface HanoiMove {
  from: PegIndex;
  to: PegIndex;
}

/**
 * Creates the initial Towers of Hanoi peg stacks with all discs on the first peg.
 * Largest disc is at index 0 and smallest disc (1) is at the top (end of array).
 */
export const createInitialTowers = (discCount: number): TowersState => {
  const safeCount = Math.max(1, Math.floor(discCount));
  const firstPeg: number[] = [];
  for (let d = safeCount; d >= 1; d -= 1) {
    firstPeg.push(d);
  }
  return [firstPeg, [], []];
};

/**
 * Returns the minimum number of moves (2^n - 1) needed to solve a stack of `discCount` discs.
 */
export const getMinMoves = (discCount: number): number => {
  const safeCount = Math.max(0, Math.floor(discCount));
  return Math.pow(2, safeCount) - 1;
};

/**
 * Checks whether moving the top disc from `from` to `to` follows the rules.
 */
export const canMoveDisc = (
  towers: TowersState,
  from: PegIndex,
  to: PegIndex
): boolean => {
  if (from === to) return false;
  const source = towers[from];
  const destination = towers[to];
  if (source.length === 0) return false;
  if (destination.length === 0) return true;
  const topSource = source[source.length - 1];
  const topDest = destination[destination.length - 1];
  return topSource < topDest;
};

/**
 * Returns a new immutable TowersState with the top disc moved, or null if illegal.
 */
export const moveDisc = (
  towers: TowersState,
  from: PegIndex,
  to: PegIndex
): TowersState | null => {
  if (!canMoveDisc(towers, from, to)) return null;
  const next: TowersState = [[...towers[0]], [...towers[1]], [...towers[2]]];
  const disc = next[from].pop();
  if (disc === undefined) return null;
  next[to].push(disc);
  return next;
};

/**
 * Checks if all discs have been moved to the final peg (index 2).
 */
export const isTowersSolved = (towers: TowersState, discCount: number): boolean =>
  towers[2].length === discCount;

const findDiscPeg = (towers: TowersState, disc: number): PegIndex | null => {
  for (let i = 0; i < 3; i += 1) {
    const peg = i as PegIndex;
    if (towers[peg].includes(disc)) {
      return peg;
    }
  }
  return null;
};

/**
 * Computes the next optimal move from any valid Towers of Hanoi state toward `target` peg.
 */
export const getNextOptimalMove = (
  towers: TowersState,
  discCount: number,
  target: PegIndex = 2
): HanoiMove | null => {
  for (let d = discCount; d >= 1; d -= 1) {
    const curPeg = findDiscPeg(towers, d);
    if (curPeg === null || curPeg === target) continue;

    const auxPeg = (3 - curPeg - target) as PegIndex;
    if (d > 1) {
      const subMove = getNextOptimalMove(towers, d - 1, auxPeg);
      if (subMove) return subMove;
    }

    if (canMoveDisc(towers, curPeg, target)) {
      return { from: curPeg, to: target };
    }
    return null;
  }
  return null;
};
