import type {
  AreaPerimeterSettings,
  BoundarySegment,
  CellValue,
  GridChallenge,
  GridPresetSize,
  ShapeMetrics,
  ShapePreset,
} from './types';

export const GRID_DIMENSIONS: Record<GridPresetSize, { cols: number; rows: number }> = {
  small: { cols: 10, rows: 6 },
  medium: { cols: 12, rows: 8 },
  large: { cols: 16, rows: 10 },
};

export const DEFAULT_AREA_PERIMETER_SETTINGS: AreaPerimeterSettings = {
  mode: 'explore',
  gridSize: 'medium',
  unit: 'units',
  showDimensions: true,
  showCellNumbers: false,
  activeChallengeId: 'area12',
  solvedIds: [],
};

export const createEmptyGrid = (rows: number, cols: number): CellValue[][] =>
  Array.from({ length: rows }, () => Array.from({ length: cols }, () => 0 as CellValue));

export const cloneGrid = (grid: CellValue[][]): CellValue[][] =>
  grid.map((row) => [...row]);

const fillRect = (
  grid: CellValue[][],
  startRow: number,
  startCol: number,
  height: number,
  width: number,
  value: CellValue
) => {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  for (let r = startRow; r < startRow + height; r++) {
    for (let c = startCol; c < startCol + width; c++) {
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        grid[r][c] = value;
      }
    }
  }
};

export const createPresetGrid = (
  preset: ShapePreset,
  rows: number,
  cols: number
): CellValue[][] => {
  const grid = createEmptyGrid(rows, cols);
  if (preset === 'rect4x3') {
    const r0 = Math.max(0, Math.floor((rows - 3) / 2));
    const c0 = Math.max(0, Math.floor((cols - 4) / 2));
    fillRect(grid, r0, c0, 3, 4, 1);
  } else if (preset === 'square5x5') {
    const size = Math.min(5, rows, cols);
    const r0 = Math.max(0, Math.floor((rows - size) / 2));
    const c0 = Math.max(0, Math.floor((cols - size) / 2));
    fillRect(grid, r0, c0, size, size, 1);
  } else {
    // Classic L-shape: area 10, perimeter 14
    const r0 = Math.max(0, Math.floor((rows - 4) / 2));
    const c0 = Math.max(0, Math.floor((cols - 4) / 2));
    fillRect(grid, r0, c0, 4, 2, 1);
    fillRect(grid, r0 + 2, c0 + 2, 2, 1, 1);
  }
  return grid;
};

export const createStarterGrid = (rows: number, cols: number): CellValue[][] =>
  createPresetGrid('rect4x3', rows, cols);

export const createArrayGrid = (
  rows: number,
  cols: number,
  arrayRows: number,
  arrayCols: number,
  splitCol: number
): CellValue[][] => {
  const grid = createEmptyGrid(rows, cols);
  const clampedR = Math.min(rows, Math.max(1, arrayRows));
  const clampedC = Math.min(cols, Math.max(1, arrayCols));
  const r0 = Math.max(0, Math.floor((rows - clampedR) / 2));
  const c0 = Math.max(0, Math.floor((cols - clampedC) / 2));

  for (let r = 0; r < clampedR; r++) {
    for (let c = 0; c < clampedC; c++) {
      grid[r0 + r][c0 + c] = splitCol > 0 && c >= splitCol ? 2 : 1;
    }
  }
  return grid;
};

export const computeShapeMetrics = (
  grid: CellValue[][],
  filter: 'all' | 1 | 2
): ShapeMetrics => {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;

  const matches = (r: number, c: number): boolean => {
    if (r < 0 || r >= rows || c < 0 || c >= cols) return false;
    const val = grid[r][c];
    return filter === 'all' ? val !== 0 : val === filter;
  };

  const cells: Array<{ r: number; c: number }> = [];
  let minR = Infinity;
  let maxR = -Infinity;
  let minC = Infinity;
  let maxC = -Infinity;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!matches(r, c)) continue;
      cells.push({ r, c });
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }
  }

  const area = cells.length;
  if (area === 0) {
    return {
      area: 0,
      perimeter: 0,
      isConnected: false,
      isRectangle: false,
      isSquare: false,
      width: 0,
      height: 0,
      segments: [],
    };
  }

  // BFS 4-neighbor connectedness
  const cellSet = new Set(cells.map((cell) => `${cell.r},${cell.c}`));
  const visited = new Set<string>([`${cells[0].r},${cells[0].c}`]);
  const queue = [cells[0]];
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dr, dc] of dirs) {
      const key = `${cur.r + dr},${cur.c + dc}`;
      if (cellSet.has(key) && !visited.has(key)) {
        visited.add(key);
        queue.push({ r: cur.r + dr, c: cur.c + dc });
      }
    }
  }

  const isConnected = visited.size === area;
  const width = maxC - minC + 1;
  const height = maxR - minR + 1;
  const isRectangle = isConnected && area === width * height;
  const isSquare = isRectangle && width === height;

  // Collect exposed unit boundary edges and merge contiguous straight runs
  const segments: BoundarySegment[] = [];
  let perimeter = 0;

  // Horizontal runs (top & bottom edges)
  for (let r = 0; r < rows; r++) {
    for (const side of ['top', 'bottom'] as const) {
      const dr = side === 'top' ? -1 : 1;
      const y = side === 'top' ? r : r + 1;
      let runStart: number | null = null;

      for (let c = 0; c <= cols; c++) {
        const exposed = c < cols && matches(r, c) && !matches(r + dr, c);
        if (exposed) {
          perimeter++;
          if (runStart === null) runStart = c;
        } else if (runStart !== null) {
          const length = c - runStart;
          segments.push({
            x1: runStart,
            y1: y,
            x2: c,
            y2: y,
            side,
            length,
            midX: (runStart + c) / 2,
            midY: y,
          });
          runStart = null;
        }
      }
    }
  }

  // Vertical runs (left & right edges)
  for (let c = 0; c < cols; c++) {
    for (const side of ['left', 'right'] as const) {
      const dc = side === 'left' ? -1 : 1;
      const x = side === 'left' ? c : c + 1;
      let runStart: number | null = null;

      for (let r = 0; r <= rows; r++) {
        const exposed = r < rows && matches(r, c) && !matches(r, c + dc);
        if (exposed) {
          perimeter++;
          if (runStart === null) runStart = r;
        } else if (runStart !== null) {
          const length = r - runStart;
          segments.push({
            x1: x,
            y1: runStart,
            x2: x,
            y2: r,
            side,
            length,
            midX: x,
            midY: (runStart + r) / 2,
          });
          runStart = null;
        }
      }
    }
  }

  return {
    area,
    perimeter,
    isConnected,
    isRectangle,
    isSquare,
    width,
    height,
    segments,
  };
};

export const GRID_CHALLENGES: GridChallenge[] = [
  {
    id: 'area12',
    check: (c) => c.isConnected && c.area === 12,
  },
  {
    id: 'perim12',
    check: (c) => c.isConnected && c.perimeter === 12,
  },
  {
    id: 'square16',
    check: (c) => c.isSquare && c.area === 16,
  },
  {
    id: 'rect12_16',
    check: (c) => c.isRectangle && c.area === 12 && c.perimeter === 16,
  },
  {
    id: 'rect12_14',
    check: (c) => c.isRectangle && c.area === 12 && c.perimeter === 14,
  },
  {
    id: 'sameAreaLongPerim',
    check: (c) => c.isConnected && c.area === 8 && c.perimeter === 16,
  },
  {
    id: 'maxArea20',
    check: (c) => c.isConnected && c.perimeter === 20 && c.area === 25,
  },
  {
    id: 'lshape10',
    check: (c) => c.isConnected && !c.isRectangle && c.area === 10 && c.perimeter === 14,
  },
  {
    id: 'split24',
    allowTwoColors: true,
    check: (c, a, b) =>
      c.isRectangle &&
      c.area === 24 &&
      c.width === 6 &&
      c.height === 4 &&
      a.area === 16 &&
      b.area === 8,
  },
  {
    id: 'areaEqualsPerim',
    check: (c) => c.isRectangle && c.area === c.perimeter && c.area > 0,
  },
];

export const getChallengeById = (id: string): GridChallenge =>
  GRID_CHALLENGES.find((ch) => ch.id === id) ?? GRID_CHALLENGES[0];
