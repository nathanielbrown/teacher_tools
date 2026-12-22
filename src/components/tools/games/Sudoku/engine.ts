import { shuffle } from '@utils';

export type SudokuMode = 'kid4' | 'junior6' | 'easy9' | 'medium9' | 'hard9';

export interface SudokuConfig {
  mode: SudokuMode;
  size: 4 | 6 | 9;
  boxRows: 2 | 3;
  boxCols: 2 | 3;
  targetClues: number;
}

export interface SudokuPuzzle {
  puzzle: number[][];
  solution: number[][];
}

export interface SudokuHint {
  row: number;
  col: number;
  value: number;
}

const SUDOKU_CONFIGS: Record<SudokuMode, SudokuConfig> = {
  kid4: { mode: 'kid4', size: 4, boxRows: 2, boxCols: 2, targetClues: 8 },
  junior6: { mode: 'junior6', size: 6, boxRows: 2, boxCols: 3, targetClues: 18 },
  easy9: { mode: 'easy9', size: 9, boxRows: 3, boxCols: 3, targetClues: 40 },
  medium9: { mode: 'medium9', size: 9, boxRows: 3, boxCols: 3, targetClues: 33 },
  hard9: { mode: 'hard9', size: 9, boxRows: 3, boxCols: 3, targetClues: 27 },
};

/** Returns board dimensions and clue target for a Sudoku difficulty mode. */
export const getSudokuConfig = (mode: SudokuMode): SudokuConfig =>
  SUDOKU_CONFIGS[mode] ?? SUDOKU_CONFIGS.easy9;

/** Creates a square size×size grid filled with 0 (empty). */
export const createEmptyGrid = (size: number): number[][] =>
  Array.from({ length: size }, () => Array.from({ length: size }, () => 0));

/** Checks whether placing `val` at `(row, col)` conflicts with its row, column, or subgrid box. */
export const hasConflict = (
  grid: number[][],
  row: number,
  col: number,
  val: number,
  boxRows: number,
  boxCols: number,
  ignoreSelf = false
): boolean => {
  if (val === 0) return false;
  const size = grid.length;

  for (let i = 0; i < size; i++) {
    if ((!ignoreSelf || i !== col) && grid[row][i] === val) return true;
    if ((!ignoreSelf || i !== row) && grid[i][col] === val) return true;
  }

  const startRow = row - (row % boxRows);
  const startCol = col - (col % boxCols);
  for (let rOffset = 0; rOffset < boxRows; rOffset++) {
    for (let cOffset = 0; cOffset < boxCols; cOffset++) {
      const r = startRow + rOffset;
      const c = startCol + cOffset;
      if ((!ignoreSelf || r !== row || c !== col) && grid[r][c] === val) {
        return true;
      }
    }
  }

  return false;
};

const getCandidates = (
  grid: number[][],
  row: number,
  col: number,
  boxRows: number,
  boxCols: number
): number[] => {
  const size = grid.length;
  const candidates: number[] = [];
  for (let num = 1; num <= size; num++) {
    if (!hasConflict(grid, row, col, num, boxRows, boxCols, false)) {
      candidates.push(num);
    }
  }
  return candidates;
};

const findBestEmptyCell = (
  grid: number[][],
  boxRows: number,
  boxCols: number
): { row: number; col: number; candidates: number[] } | null => {
  const size = grid.length;
  let best: { row: number; col: number; candidates: number[] } | null = null;

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (grid[row][col] !== 0) continue;
      const candidates = getCandidates(grid, row, col, boxRows, boxCols);
      if (candidates.length === 0) {
        return { row, col, candidates };
      }
      if (!best || candidates.length < best.candidates.length) {
        best = { row, col, candidates };
        if (candidates.length === 1) return best;
      }
    }
  }

  return best;
};

/**
 * Counts valid solutions up to `limit` using Minimum Remaining Values (MRV) backtracking.
 */
export const countSolutions = (
  grid: number[][],
  boxRows: number,
  boxCols: number,
  limit = 2
): number => {
  const working = grid.map((row) => [...row]);
  let total = 0;

  const search = (): void => {
    if (total >= limit) return;
    const next = findBestEmptyCell(working, boxRows, boxCols);
    if (!next) {
      total += 1;
      return;
    }
    if (next.candidates.length === 0) return;

    for (const num of next.candidates) {
      working[next.row][next.col] = num;
      search();
      working[next.row][next.col] = 0;
      if (total >= limit) return;
    }
  };

  search();
  return total;
};

const generateFullGrid = (size: number, boxRows: number, boxCols: number): number[][] => {
  const grid = createEmptyGrid(size);

  const fill = (): boolean => {
    const next = findBestEmptyCell(grid, boxRows, boxCols);
    if (!next) return true;
    if (next.candidates.length === 0) return false;

    for (const num of shuffle(next.candidates)) {
      grid[next.row][next.col] = num;
      if (fill()) return true;
      grid[next.row][next.col] = 0;
    }
    return false;
  };

  fill();
  return grid;
};

/**
 * Generates a Sudoku puzzle with a guaranteed unique solution and clue count matching the mode.
 */
export const generatePuzzle = (mode: SudokuMode): SudokuPuzzle => {
  const { size, boxRows, boxCols, targetClues } = getSudokuConfig(mode);
  const solution = generateFullGrid(size, boxRows, boxCols);
  const puzzle = solution.map((row) => [...row]);

  const totalCells = size * size;
  let remainingClues = totalCells;
  const indices = shuffle(Array.from({ length: totalCells }, (_, i) => i));

  for (const idx of indices) {
    if (remainingClues <= targetClues) break;
    const row = Math.floor(idx / size);
    const col = idx % size;
    const backup = puzzle[row][col];
    puzzle[row][col] = 0;

    if (countSolutions(puzzle, boxRows, boxCols, 2) !== 1) {
      puzzle[row][col] = backup;
    } else {
      remainingClues -= 1;
    }
  }

  return { puzzle, solution };
};

/** Validates that a persisted grid matches the expected square dimensions. */
export const isGridValid = (grid: unknown, size: number): grid is number[][] => {
  if (!Array.isArray(grid) || grid.length !== size) return false;
  return grid.every(
    (row) =>
      Array.isArray(row) &&
      row.length === size &&
      row.every((cell) => typeof cell === 'number' && cell >= 0 && cell <= size)
  );
};

/** Checks whether the board is completely filled without conflicts (and matches solution if supplied). */
export const isPuzzleSolved = (
  grid: number[][],
  solution: number[][] | null,
  boxRows: number,
  boxCols: number
): boolean => {
  const size = grid.length;
  if (size === 0) return false;

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const val = grid[row][col];
      if (val <= 0 || val > size) return false;
      if (hasConflict(grid, row, col, val, boxRows, boxCols, true)) return false;
      if (solution && solution[row]?.[col] !== val) return false;
    }
  }

  return true;
};

/** Finds a helpful cell to fill from the solution, preferring the currently selected editable cell. */
export const findHintCell = (
  grid: number[][],
  initialGrid: number[][],
  solution: number[][],
  selected: { row: number; col: number } | null
): SudokuHint | null => {
  const size = grid.length;
  if (!isGridValid(solution, size) || !isGridValid(initialGrid, size)) return null;

  if (selected) {
    const { row, col } = selected;
    if (
      row >= 0 &&
      row < size &&
      col >= 0 &&
      col < size &&
      initialGrid[row][col] === 0 &&
      grid[row][col] !== solution[row][col]
    ) {
      return { row, col, value: solution[row][col] };
    }
  }

  const wrongCells: SudokuHint[] = [];
  const emptyCells: SudokuHint[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (initialGrid[row][col] !== 0) continue;
      if (grid[row][col] === 0) {
        emptyCells.push({ row, col, value: solution[row][col] });
      } else if (grid[row][col] !== solution[row][col]) {
        wrongCells.push({ row, col, value: solution[row][col] });
      }
    }
  }

  if (wrongCells.length > 0) return wrongCells[0];
  if (emptyCells.length > 0) return emptyCells[0];
  return null;
};
