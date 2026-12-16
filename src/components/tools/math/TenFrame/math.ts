import type {
  CellValue,
  CounterColor,
  FrameCount,
  ManipulativeMode,
  TenFrameState,
} from './types';

export const createEmptyCells = (): CellValue[] =>
  Array.from({ length: 20 }, () => null);

export const createDefaultTenFrameState = (): TenFrameState => {
  const cells = createEmptyCells();
  cells[0] = 'red';
  cells[1] = 'red';
  cells[2] = 'red';
  cells[3] = 'yellow';
  cells[4] = 'yellow';
  return {
    mode: 'tenframe',
    frameCount: 1,
    cells,
    rekenrekRows: [5, 0],
    activeColor: 'red',
    showTotal: true,
    showEquation: true,
  };
};

export const getTenFrameCounts = (
  cells: CellValue[],
  frameCount: FrameCount
): { red: number; yellow: number; total: number; empty: number } => {
  const limit = frameCount * 10;
  let red = 0;
  let yellow = 0;
  for (let i = 0; i < limit; i++) {
    if (cells[i] === 'red') red += 1;
    else if (cells[i] === 'yellow') yellow += 1;
  }
  const total = red + yellow;
  return { red, yellow, total, empty: limit - total };
};

export const getRekenrekCounts = (
  rows: [number, number],
  frameCount: FrameCount
): { top: number; bottom: number; total: number; remaining: number } => {
  const top = Math.max(0, Math.min(10, rows[0]));
  const bottom = frameCount === 2 ? Math.max(0, Math.min(10, rows[1])) : 0;
  const total = top + bottom;
  return { top, bottom, total, remaining: frameCount * 10 - total };
};

export const applyTenFrameQuickDelta = (
  cells: CellValue[],
  frameCount: FrameCount,
  delta: 1 | -1,
  color: CounterColor
): CellValue[] => {
  const limit = frameCount * 10;
  const next = [...cells];
  if (delta === 1) {
    for (let i = 0; i < limit; i++) {
      if (next[i] === null) {
        next[i] = color;
        return next;
      }
    }
    return next;
  }

  for (let i = limit - 1; i >= 0; i--) {
    if (next[i] !== null) {
      next[i] = null;
      return next;
    }
  }
  return next;
};

export const setRekenrekRowFromBeadClick = (
  currentLeftCount: number,
  beadIndex: number
): number => {
  const safeIndex = Math.max(0, Math.min(9, beadIndex));
  if (safeIndex < currentLeftCount) {
    return safeIndex;
  }
  return safeIndex + 1;
};

export const buildRandomNumberState = (
  mode: ManipulativeMode,
  frameCount: FrameCount
): Pick<TenFrameState, 'cells' | 'rekenrekRows'> => {
  const maxVal = frameCount * 10;
  const target = 1 + Math.floor(Math.random() * maxVal);

  if (mode === 'rekenrek') {
    if (frameCount === 1) {
      return { cells: createEmptyCells(), rekenrekRows: [target, 0] };
    }
    const top = Math.min(10, Math.max(0, target - Math.floor(Math.random() * Math.min(10, target) + 1) + 1));
    const clampedTop = Math.min(10, Math.max(target - 10, top));
    return {
      cells: createEmptyCells(),
      rekenrekRows: [clampedTop, target - clampedTop],
    };
  }

  const cells = createEmptyCells();
  const split = Math.floor(Math.random() * (target + 1));
  for (let i = 0; i < target; i++) {
    cells[i] = i < split ? 'red' : 'yellow';
  }
  return { cells, rekenrekRows: [5, 0] };
};
