import { describe, it, expect } from 'vitest';
import {
  applyOperation,
  generateTargetPuzzle,
  TargetDifficulty,
} from '../components/tools/games/TargetNumber/solver';

describe('TargetNumber solver', () => {
  describe('applyOperation', () => {
    it('computes addition and multiplication accurately', () => {
      expect(applyOperation(12, '+', 8)).toBe(20);
      expect(applyOperation(25, '×', 4)).toBe(100);
    });

    it('enforces positive whole numbers for subtraction', () => {
      expect(applyOperation(10, '-', 4)).toBe(6);
      expect(applyOperation(4, '-', 4)).toBeNull();
      expect(applyOperation(4, '-', 10)).toBeNull();
    });

    it('enforces exact integer division and rejects division by zero', () => {
      expect(applyOperation(75, '÷', 25)).toBe(3);
      expect(applyOperation(10, '÷', 3)).toBeNull();
      expect(applyOperation(10, '÷', 0)).toBeNull();
    });
  });

  describe('generateTargetPuzzle', () => {
    const cases: Array<{
      difficulty: TargetDifficulty;
      tileCount: number;
      minTarget: number;
      maxTarget: number;
    }> = [
      { difficulty: 'easy', tileCount: 5, minTarget: 12, maxTarget: 50 },
      { difficulty: 'medium', tileCount: 6, minTarget: 50, maxTarget: 250 },
      { difficulty: 'hard', tileCount: 6, minTarget: 150, maxTarget: 999 },
    ];

    cases.forEach(({ difficulty, tileCount, minTarget, maxTarget }) => {
      it(`produces valid, solvable ${difficulty} puzzles`, () => {
        for (let i = 0; i < 20; i++) {
          const puzzle = generateTargetPuzzle(difficulty);
          expect(puzzle.difficulty).toBe(difficulty);
          expect(puzzle.tiles).toHaveLength(tileCount);
          expect(puzzle.target).toBeGreaterThanOrEqual(minTarget);
          expect(puzzle.target).toBeLessThanOrEqual(maxTarget);
          expect(puzzle.tiles).not.toContain(puzzle.target);
          expect(puzzle.solutionSteps.length).toBeGreaterThanOrEqual(2);

          // Replay solutionSteps against initial multiset of tiles
          const pool = [...puzzle.tiles];
          let finalResult = -1;

          for (const step of puzzle.solutionSteps) {
            const leftIdx = pool.indexOf(step.left);
            expect(leftIdx).toBeGreaterThanOrEqual(0);
            pool.splice(leftIdx, 1);

            const rightIdx = pool.indexOf(step.right);
            expect(rightIdx).toBeGreaterThanOrEqual(0);
            pool.splice(rightIdx, 1);

            const computed = applyOperation(step.left, step.op, step.right);
            expect(computed).toBe(step.result);
            pool.push(step.result);
            finalResult = step.result;
          }

          expect(finalResult).toBe(puzzle.target);
        }
      });
    });
  });
});
