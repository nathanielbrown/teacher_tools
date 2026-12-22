import { shuffle } from '@utils';

export type TargetDifficulty = 'easy' | 'medium' | 'hard';
export type MathOp = '+' | '-' | '×' | '÷';

export interface EquationStep {
  left: number;
  op: MathOp;
  right: number;
  result: number;
}

export interface TargetPuzzle {
  target: number;
  tiles: number[];
  solutionSteps: EquationStep[];
  difficulty: TargetDifficulty;
}

interface DifficultySpec {
  largeCount: number;
  largePool: readonly number[];
  smallCount: number;
  minTarget: number;
  maxTarget: number;
  minSteps: number;
  maxSteps: number;
  maxIntermediate: number;
  ops: readonly MathOp[];
}

const ALL_OPS: readonly MathOp[] = ['+', '-', '×', '÷'];

const SMALL_POOL: readonly number[] = [
  1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10,
];

const DIFFICULTY_SPECS: Record<TargetDifficulty, DifficultySpec> = {
  easy: {
    largeCount: 0,
    largePool: [],
    smallCount: 5,
    minTarget: 12,
    maxTarget: 50,
    minSteps: 2,
    maxSteps: 3,
    maxIntermediate: 100,
    ops: ['+', '-', '×'],
  },
  medium: {
    largeCount: 1,
    largePool: [25, 50],
    smallCount: 5,
    minTarget: 50,
    maxTarget: 250,
    minSteps: 2,
    maxSteps: 4,
    maxIntermediate: 1000,
    ops: ['+', '-', '×', '÷'],
  },
  hard: {
    largeCount: 2,
    largePool: [25, 50, 75, 100],
    smallCount: 4,
    minTarget: 150,
    maxTarget: 999,
    minSteps: 3,
    maxSteps: 5,
    maxIntermediate: 2500,
    ops: ['+', '-', '×', '÷'],
  },
};

const FALLBACK_PUZZLES: Record<TargetDifficulty, TargetPuzzle> = {
  easy: {
    target: 29,
    tiles: [3, 4, 5, 7, 8],
    solutionSteps: [
      { left: 3, op: '×', right: 7, result: 21 },
      { left: 21, op: '+', right: 8, result: 29 },
    ],
    difficulty: 'easy',
  },
  medium: {
    target: 146,
    tiles: [25, 2, 3, 5, 7, 9],
    solutionSteps: [
      { left: 25, op: '×', right: 5, result: 125 },
      { left: 3, op: '×', right: 7, result: 21 },
      { left: 125, op: '+', right: 21, result: 146 },
    ],
    difficulty: 'medium',
  },
  hard: {
    target: 370,
    tiles: [75, 50, 2, 4, 6, 8],
    solutionSteps: [
      { left: 75, op: '×', right: 4, result: 300 },
      { left: 50, op: '+', right: 8, result: 58 },
      { left: 6, op: '×', right: 2, result: 12 },
      { left: 300, op: '+', right: 58, result: 358 },
      { left: 358, op: '+', right: 12, result: 370 },
    ],
    difficulty: 'hard',
  },
};

/**
 * Applies a binary arithmetic operation for Target Number, returning null for
 * non-positive subtraction or non-exact/zero division.
 */
export const applyOperation = (
  left: number,
  op: MathOp,
  right: number
): number | null => {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right > 0 ? left - right : null;
    case '×':
      return left * right;
    case '÷':
      return right !== 0 && left % right === 0 ? left / right : null;
  }
};

interface PoolItem {
  value: number;
  usedStepIndices: number[];
}

/**
 * Checks whether the target can be reached with a single arithmetic operation
 * between two distinct starting tiles.
 */
export const isSolvableInOneStep = (
  tiles: readonly number[],
  target: number
): boolean => {
  for (let i = 0; i < tiles.length; i++) {
    for (let j = 0; j < tiles.length; j++) {
      if (i === j) continue;
      for (const op of ALL_OPS) {
        if (applyOperation(tiles[i], op, tiles[j]) === target) {
          return true;
        }
      }
    }
  }
  return false;
};

const drawTiles = (spec: DifficultySpec): number[] => {
  const large = shuffle([...spec.largePool]).slice(0, spec.largeCount);
  const small = shuffle([...SMALL_POOL]).slice(0, spec.smallCount);
  return [...large, ...small];
};

/**
 * Generates a guaranteed-solvable Target Number puzzle with step-by-step solution.
 */
export const generateTargetPuzzle = (difficulty: TargetDifficulty): TargetPuzzle => {
  const spec = DIFFICULTY_SPECS[difficulty];

  for (let attempt = 0; attempt < 200; attempt++) {
    const tiles = drawTiles(spec);
    const pool: PoolItem[] = tiles.map((value) => ({
      value,
      usedStepIndices: [],
    }));
    const steps: EquationStep[] = [];
    const targetSteps =
      spec.minSteps + Math.floor(Math.random() * (spec.maxSteps - spec.minSteps + 1));

    for (let s = 0; s < targetSteps && pool.length >= 2; s++) {
      const candidates: Array<{ i: number; j: number; step: EquationStep }> = [];

      for (let i = 0; i < pool.length; i++) {
        for (let j = 0; j < pool.length; j++) {
          if (i === j) continue;
          const a = pool[i].value;
          const b = pool[j].value;

          for (const op of spec.ops) {
            if ((op === '×' || op === '÷') && b === 1) continue;
            if (op === '×' && a === 1) continue;
            if ((op === '+' || op === '×') && i > j) continue;

            const result = applyOperation(a, op, b);
            if (result === null || result > spec.maxIntermediate) continue;

            candidates.push({
              i,
              j,
              step: { left: a, op, right: b, result },
            });
          }
        }
      }

      if (candidates.length === 0) break;

      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      const leftItem = pool[picked.i];
      const rightItem = pool[picked.j];
      const stepIdx = steps.length;
      const highIdx = Math.max(picked.i, picked.j);
      const lowIdx = Math.min(picked.i, picked.j);

      pool.splice(highIdx, 1);
      pool.splice(lowIdx, 1);
      steps.push(picked.step);

      const createdItem: PoolItem = {
        value: picked.step.result,
        usedStepIndices: [...leftItem.usedStepIndices, ...rightItem.usedStepIndices, stepIdx],
      };
      pool.push(createdItem);

      const essentialSteps = [...createdItem.usedStepIndices]
        .sort((a, b) => a - b)
        .map((idx) => steps[idx]);

      if (
        essentialSteps.length >= spec.minSteps &&
        picked.step.result >= spec.minTarget &&
        picked.step.result <= spec.maxTarget &&
        !tiles.includes(picked.step.result) &&
        !isSolvableInOneStep(tiles, picked.step.result)
      ) {
        return {
          target: picked.step.result,
          tiles,
          solutionSteps: essentialSteps,
          difficulty,
        };
      }
    }
  }

  return {
    ...FALLBACK_PUZZLES[difficulty],
    tiles: [...FALLBACK_PUZZLES[difficulty].tiles],
    solutionSteps: FALLBACK_PUZZLES[difficulty].solutionSteps.map((s) => ({ ...s })),
  };
};
