import { describe, it, expect } from 'vitest';
import {
  GRID_CHALLENGES,
  computeShapeMetrics,
  createArrayGrid,
  createEmptyGrid,
  createPresetGrid,
} from '../components/tools/math/AreaPerimeterGrid/gridLogic';
import type { CellValue } from '../components/tools/math/AreaPerimeterGrid/types';

const makeGrid = (
  rows: number,
  cols: number,
  painter: (g: CellValue[][]) => void
): CellValue[][] => {
  const g = createEmptyGrid(rows, cols);
  painter(g);
  return g;
};

const fill = (
  g: CellValue[][],
  r0: number,
  c0: number,
  h: number,
  w: number,
  val: CellValue = 1
) => {
  for (let r = r0; r < r0 + h; r++) {
    for (let c = c0; c < c0 + w; c++) {
      g[r][c] = val;
    }
  }
};

describe('AreaPerimeterGrid logic', () => {
  it('computes exact area, perimeter, connectedness, rectangle/square flags, and merged segments', () => {
    const rect = createPresetGrid('rect4x3', 8, 12);
    const mRect = computeShapeMetrics(rect, 'all');
    expect(mRect.area).toBe(12);
    expect(mRect.perimeter).toBe(14);
    expect(mRect.isConnected).toBe(true);
    expect(mRect.isRectangle).toBe(true);
    expect(mRect.isSquare).toBe(false);
    expect(mRect.width).toBe(4);
    expect(mRect.height).toBe(3);
    expect(mRect.segments).toHaveLength(4);

    const sq = createPresetGrid('square5x5', 8, 12);
    const mSq = computeShapeMetrics(sq, 'all');
    expect(mSq.area).toBe(25);
    expect(mSq.perimeter).toBe(20);
    expect(mSq.isSquare).toBe(true);

    const lshape = createPresetGrid('lshape', 8, 12);
    const mL = computeShapeMetrics(lshape, 'all');
    expect(mL.area).toBe(10);
    expect(mL.perimeter).toBe(14);
    expect(mL.isConnected).toBe(true);
    expect(mL.isRectangle).toBe(false);

    const split = makeGrid(8, 12, (g) => {
      g[0][0] = 1;
      g[4][4] = 1;
    });
    expect(computeShapeMetrics(split, 'all').isConnected).toBe(false);
  });

  it('builds distributive array splits whose areas sum to rows * cols', () => {
    const g = createArrayGrid(8, 12, 4, 7, 5);
    const all = computeShapeMetrics(g, 'all');
    const a = computeShapeMetrics(g, 1);
    const b = computeShapeMetrics(g, 2);
    expect(all.area).toBe(28);
    expect(all.perimeter).toBe(22);
    expect(a.area).toBe(20);
    expect(b.area).toBe(8);
  });

  it('validates all 10 challenges with real solutions and rejects empty grids', () => {
    const empty = createEmptyGrid(8, 12);
    const mEmpty = computeShapeMetrics(empty, 'all');

    const solutions: Record<string, CellValue[][]> = {
      area12: createPresetGrid('rect4x3', 8, 12),
      perim12: makeGrid(8, 12, (g) => fill(g, 1, 1, 3, 3)),
      square16: makeGrid(8, 12, (g) => fill(g, 1, 1, 4, 4)),
      rect12_16: makeGrid(8, 12, (g) => fill(g, 1, 1, 2, 6)),
      rect12_14: createPresetGrid('rect4x3', 8, 12),
      sameAreaLongPerim: makeGrid(8, 12, (g) => {
        // 2x2 block + 4-cell tail -> Area 8, Perimeter 16
        fill(g, 1, 1, 2, 2);
        fill(g, 1, 3, 1, 4);
      }),
      maxArea20: createPresetGrid('square5x5', 8, 12),
      lshape10: createPresetGrid('lshape', 8, 12),
      split24: makeGrid(8, 12, (g) => {
        fill(g, 1, 1, 4, 4, 1);
        fill(g, 1, 5, 4, 2, 2);
      }),
      areaEqualsPerim: makeGrid(8, 12, (g) => fill(g, 1, 1, 4, 4)),
    };

    expect(GRID_CHALLENGES).toHaveLength(10);
    for (const ch of GRID_CHALLENGES) {
      expect(ch.check(mEmpty, mEmpty, mEmpty), `${ch.id} should reject empty`).toBe(false);
      const sol = solutions[ch.id];
      expect(sol, `Missing solution for ${ch.id}`).toBeDefined();
      expect(
        ch.check(
          computeShapeMetrics(sol, 'all'),
          computeShapeMetrics(sol, 1),
          computeShapeMetrics(sol, 2)
        ),
        `${ch.id} should accept valid solution`
      ).toBe(true);
    }
  });
});
