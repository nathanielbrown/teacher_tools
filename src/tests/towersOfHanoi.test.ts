import { describe, it, expect } from 'vitest';
import {
  createInitialTowers,
  getMinMoves,
  canMoveDisc,
  moveDisc,
  isTowersSolved,
  getNextOptimalMove,
  TowersState,
} from '../components/tools/games/TowersOfHanoi/logic';

describe('TowersOfHanoi logic', () => {
  it('initializes all discs in descending order on peg 0', () => {
    expect(createInitialTowers(4)).toEqual([[4, 3, 2, 1], [], []]);
    expect(getMinMoves(3)).toBe(7);
    expect(getMinMoves(4)).toBe(15);
    expect(getMinMoves(5)).toBe(31);
  });

  it('enforces legal disc placement rules', () => {
    const start = createInitialTowers(3);
    expect(canMoveDisc(start, 0, 0)).toBe(false);
    expect(canMoveDisc(start, 1, 2)).toBe(false);
    expect(canMoveDisc(start, 0, 1)).toBe(true);

    const afterOne = moveDisc(start, 0, 1);
    expect(afterOne).toEqual([[3, 2], [1], []]);
    // Cannot place disc 2 on top of smaller disc 1
    expect(canMoveDisc(afterOne!, 0, 1)).toBe(false);
    expect(moveDisc(afterOne!, 0, 1)).toBeNull();
  });

  it('solves 3, 4, and 5 discs in exactly 2^n - 1 optimal moves', () => {
    for (const count of [3, 4, 5]) {
      let state = createInitialTowers(count);
      let steps = 0;
      const expected = getMinMoves(count);

      while (!isTowersSolved(state, count)) {
        const move = getNextOptimalMove(state, count, 2);
        expect(move).not.toBeNull();
        const next = moveDisc(state, move!.from, move!.to);
        expect(next).not.toBeNull();
        state = next!;
        steps += 1;
        if (steps > expected + 5) break;
      }

      expect(isTowersSolved(state, count)).toBe(true);
      expect(steps).toBe(expected);
      expect(state).toEqual([[], [], createInitialTowers(count)[0]]);
    }
  });

  it('solves arbitrary valid mid-game states', () => {
    const midState: TowersState = [[4], [3, 2], [1]];
    let state: TowersState = midState;
    let guard = 0;
    while (!isTowersSolved(state, 4) && guard < 30) {
      const move = getNextOptimalMove(state, 4, 2);
      expect(move).not.toBeNull();
      const next = moveDisc(state, move!.from, move!.to);
      expect(next).not.toBeNull();
      state = next!;
      guard += 1;
    }
    expect(isTowersSolved(state, 4)).toBe(true);
  });
});
