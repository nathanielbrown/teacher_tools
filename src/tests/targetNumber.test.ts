import { describe, it, expect } from 'vitest';
import {
  applyOperation,
  generateTargetPuzzle,
  isSolvableInOneStep,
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

  describe('isSolvableInOneStep', () => {
    it('detects 1-step solutions across all four operators and operand orders', () => {
      expect(isSolvableInOneStep([3, 7, 10], 10)).toBe(true); // 3 + 7
      expect(isSolvableInOneStep([3, 9, 2], 6)).toBe(true); // 9 - 3
      expect(isSolvableInOneStep([4, 7, 5], 28)).toBe(true); // 4 × 7
      expect(isSolvableInOneStep([3, 24, 5], 8)).toBe(true); // 24 ÷ 3
      expect(isSolvableInOneStep([5, 5, 2], 25)).toBe(true); // duplicate tiles: 5 × 5
    });

    it('rejects reusing the same single tile, non-exact divisions, and multi-step-only targets', () => {
      expect(isSolvableInOneStep([7, 2, 3], 49)).toBe(false); // cannot use single 7 twice
      expect(isSolvableInOneStep([10, 3, 2], 3)).toBe(false); // 10 ÷ 3 is invalid
      expect(isSolvableInOneStep([3, 4, 5, 7, 8], 29)).toBe(false);
      expect(isSolvableInOneStep([3, 4, 5, 7, 8], 28)).toBe(true);
    });
  });

  describe('generateTargetPuzzle', () => {
    const cases: Array<{
      difficulty: TargetDifficulty;
      tileCount: number;
      minTarget: number;
      maxTarget: number;
      minSteps: number;
    }> = [
      { difficulty: 'easy', tileCount: 5, minTarget: 12, maxTarget: 50, minSteps: 2 },
      { difficulty: 'medium', tileCount: 6, minTarget: 50, maxTarget: 250, minSteps: 2 },
      { difficulty: 'hard', tileCount: 6, minTarget: 150, maxTarget: 999, minSteps: 3 },
    ];

    cases.forEach(({ difficulty, tileCount, minTarget, maxTarget, minSteps }) => {
      it(`produces valid, multi-step ${difficulty} puzzles`, () => {
        for (let i = 0; i < 100; i++) {
          const puzzle = generateTargetPuzzle(difficulty);
          expect(puzzle.difficulty).toBe(difficulty);
          expect(puzzle.tiles).toHaveLength(tileCount);
          expect(puzzle.target).toBeGreaterThanOrEqual(minTarget);
          expect(puzzle.target).toBeLessThanOrEqual(maxTarget);
          expect(puzzle.tiles).not.toContain(puzzle.target);
          expect(puzzle.solutionSteps.length).toBeGreaterThanOrEqual(minSteps);
          expect(isSolvableInOneStep(puzzle.tiles, puzzle.target)).toBe(false);

          // Replay solutionSteps against initial multiset of tiles and ensure no unused derived steps
          const pool = puzzle.tiles.map((value) => ({ value, isDerived: false }));
          let finalResult = -1;

          const takeTile = (value: number) => {
            const derivedIdx = pool.findIndex((item) => item.value === value && item.isDerived);
            const idx =
              derivedIdx >= 0 ? derivedIdx : pool.findIndex((item) => item.value === value);
            expect(idx).toBeGreaterThanOrEqual(0);
            pool.splice(idx, 1);
          };

          for (const step of puzzle.solutionSteps) {
            takeTile(step.left);
            takeTile(step.right);

            const computed = applyOperation(step.left, step.op, step.right);
            expect(computed).toBe(step.result);
            pool.push({ value: step.result, isDerived: true });
            finalResult = step.result;
          }

          expect(finalResult).toBe(puzzle.target);
          expect(pool.filter((item) => item.isDerived)).toHaveLength(1);
        }
      });
    });
  });
});
