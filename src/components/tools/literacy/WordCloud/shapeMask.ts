import type { CloudShapeId, OutlineStroke, Point } from './types';

export const CLOUD_WIDTH = 1200;
export const CLOUD_HEIGHT = 900;
export const MASK_W = 240;
export const MASK_H = 180;
export const CELL_SIZE = CLOUD_WIDTH / MASK_W; // 5

export interface ShapeMaskData {
  width: number;
  height: number;
  cells: Uint8Array;
  prefixSum: Int32Array;
  dist: Uint16Array;
  filledCount: number;
  bestCenter: { gx: number; gy: number };
  minGx: number;
  maxGx: number;
  minGy: number;
  maxGy: number;
  outlinePaths: string[];
}

/**
 * Counts filled mask cells in the half-open grid rectangle [gx0, gx1) x [gy0, gy1) in O(1).
 */
export const countMaskCellsInRect = (
  mask: ShapeMaskData,
  gx0: number,
  gy0: number,
  gx1: number,
  gy1: number
): number => {
  const x0 = Math.max(0, Math.min(mask.width, gx0));
  const y0 = Math.max(0, Math.min(mask.height, gy0));
  const x1 = Math.max(x0, Math.min(mask.width, gx1));
  const y1 = Math.max(y0, Math.min(mask.height, gy1));
  const stride = mask.width + 1;
  return (
    mask.prefixSum[y1 * stride + x1] -
    mask.prefixSum[y0 * stride + x1] -
    mask.prefixSum[y1 * stride + x0] +
    mask.prefixSum[y0 * stride + x0]
  );
};

const finalizeMask = (cells: Uint8Array, outlinePaths: string[]): ShapeMaskData => {
  const total = MASK_W * MASK_H;
  const dist = new Uint16Array(total);
  const stride = MASK_W + 1;
  const prefixSum = new Int32Array(stride * (MASK_H + 1));
  const INF = 10000;

  let filledCount = 0;
  let minGx = MASK_W;
  let maxGx = 0;
  let minGy = MASK_H;
  let maxGy = 0;

  for (let y = 0; y < MASK_H; y++) {
    const rowOffset = y * MASK_W;
    const psRow = (y + 1) * stride;
    const psPrevRow = y * stride;
    for (let x = 0; x < MASK_W; x++) {
      const idx = rowOffset + x;
      const val = cells[idx];
      prefixSum[psRow + x + 1] =
        val + prefixSum[psPrevRow + x + 1] + prefixSum[psRow + x] - prefixSum[psPrevRow + x];
      if (val === 1) {
        filledCount += 1;
        dist[idx] = INF;
        if (x < minGx) minGx = x;
        if (x > maxGx) maxGx = x;
        if (y < minGy) minGy = y;
        if (y > maxGy) maxGy = y;
      } else {
        dist[idx] = 0;
      }
    }
  }

  if (filledCount === 0) {
    return {
      width: MASK_W,
      height: MASK_H,
      cells,
      prefixSum,
      dist,
      filledCount: 0,
      bestCenter: { gx: Math.floor(MASK_W / 2), gy: Math.floor(MASK_H / 2) },
      minGx: 0,
      maxGx: MASK_W - 1,
      minGy: 0,
      maxGy: MASK_H - 1,
      outlinePaths,
    };
  }

  // Forward pass (Chamfer 3-4 approximation)
  for (let y = 0; y < MASK_H; y++) {
    for (let x = 0; x < MASK_W; x++) {
      const idx = y * MASK_W + x;
      if (dist[idx] === 0) continue;
      let d = dist[idx];
      if (x > 0) d = Math.min(d, dist[idx - 1] + 3);
      if (y > 0) {
        d = Math.min(d, dist[idx - MASK_W] + 3);
        if (x > 0) d = Math.min(d, dist[idx - MASK_W - 1] + 4);
        if (x < MASK_W - 1) d = Math.min(d, dist[idx - MASK_W + 1] + 4);
      }
      dist[idx] = d;
    }
  }

  // Backward pass + find deepest interior cell
  let bestDist = -1;
  let bestGx = Math.floor((minGx + maxGx) / 2);
  let bestGy = Math.floor((minGy + maxGy) / 2);

  for (let y = MASK_H - 1; y >= 0; y--) {
    for (let x = MASK_W - 1; x >= 0; x--) {
      const idx = y * MASK_W + x;
      if (dist[idx] === 0) continue;
      let d = dist[idx];
      if (x < MASK_W - 1) d = Math.min(d, dist[idx + 1] + 3);
      if (y < MASK_H - 1) {
        d = Math.min(d, dist[idx + MASK_W] + 3);
        if (x < MASK_W - 1) d = Math.min(d, dist[idx + MASK_W + 1] + 4);
        if (x > 0) d = Math.min(d, dist[idx + MASK_W - 1] + 4);
      }
      dist[idx] = d;
      if (d > bestDist) {
        bestDist = d;
        bestGx = x;
        bestGy = y;
      }
    }
  }

  return {
    width: MASK_W,
    height: MASK_H,
    cells,
    prefixSum,
    dist,
    filledCount,
    bestCenter: { gx: bestGx, gy: bestGy },
    minGx,
    maxGx,
    minGy,
    maxGy,
    outlinePaths,
  };
};

/**
 * Rasterizes a closed polygon onto the mask using the nonzero winding rule.
 */
const fillPolygonNonZero = (cells: Uint8Array, points: Point[]): void => {
  const n = points.length;
  if (n < 3) return;

  const px = points.map((p) => p.x * MASK_W);
  const py = points.map((p) => p.y * MASK_H);

  let minY = MASK_H;
  let maxY = 0;
  for (let i = 0; i < n; i++) {
    if (py[i] < minY) minY = py[i];
    if (py[i] > maxY) maxY = py[i];
  }

  const yStart = Math.max(0, Math.floor(minY));
  const yEnd = Math.min(MASK_H - 1, Math.ceil(maxY));

  for (let gy = yStart; gy <= yEnd; gy++) {
    const sy = gy + 0.5;
    const events: Array<{ x: number; delta: number }> = [];

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const y1 = py[i];
      const y2 = py[j];

      if (y1 <= sy && y2 > sy) {
        const t = (sy - y1) / (y2 - y1);
        events.push({ x: px[i] + t * (px[j] - px[i]), delta: 1 });
      } else if (y2 <= sy && y1 > sy) {
        const t = (sy - y1) / (y2 - y1);
        events.push({ x: px[i] + t * (px[j] - px[i]), delta: -1 });
      }
    }

    if (events.length === 0) continue;
    events.sort((a, b) => a.x - b.x);

    let winding = 0;
    for (let e = 0; e < events.length - 1; e++) {
      winding += events[e].delta;
      if (winding !== 0) {
        const xStart = Math.max(0, Math.ceil(events[e].x - 0.5));
        const xEnd = Math.min(MASK_W - 1, Math.floor(events[e + 1].x - 0.5));
        const rowOffset = gy * MASK_W;
        for (let gx = xStart; gx <= xEnd; gx++) {
          cells[rowOffset + gx] = 1;
        }
      }
    }
  }
};

/**
 * Stamps thick rounded capsules along open stroke segments (fallback for unclosed doodles).
 */
const fillStrokeBand = (cells: Uint8Array, strokes: OutlineStroke[], radius = 14): void => {
  const r2 = radius * radius;
  for (const stroke of strokes) {
    const pts = stroke.points;
    if (pts.length === 0) continue;

    if (pts.length === 1) {
      const cx = pts[0].x * MASK_W;
      const cy = pts[0].y * MASK_H;
      const x0 = Math.max(0, Math.floor(cx - radius));
      const x1 = Math.min(MASK_W - 1, Math.ceil(cx + radius));
      const y0 = Math.max(0, Math.floor(cy - radius));
      const y1 = Math.min(MASK_H - 1, Math.ceil(cy + radius));
      for (let gy = y0; gy <= y1; gy++) {
        for (let gx = x0; gx <= x1; gx++) {
          const dx = gx + 0.5 - cx;
          const dy = gy + 0.5 - cy;
          if (dx * dx + dy * dy <= r2) cells[gy * MASK_W + gx] = 1;
        }
      }
      continue;
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i].x * MASK_W;
      const ay = pts[i].y * MASK_H;
      const bx = pts[i + 1].x * MASK_W;
      const by = pts[i + 1].y * MASK_H;
      const vx = bx - ax;
      const vy = by - ay;
      const lenSq = vx * vx + vy * vy;

      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - radius));
      const x1 = Math.min(MASK_W - 1, Math.ceil(Math.max(ax, bx) + radius));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - radius));
      const y1 = Math.min(MASK_H - 1, Math.ceil(Math.max(ay, by) + radius));

      for (let gy = y0; gy <= y1; gy++) {
        const py = gy + 0.5;
        for (let gx = x0; gx <= x1; gx++) {
          const px = gx + 0.5;
          let t = 0;
          if (lenSq > 0.0001) {
            t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / lenSq));
          }
          const dx = px - (ax + t * vx);
          const dy = py - (ay + t * vy);
          if (dx * dx + dy * dy <= r2) {
            cells[gy * MASK_W + gx] = 1;
          }
        }
      }
    }
  }
};

const pointsToSvgPath = (points: Point[], closed: boolean): string => {
  if (points.length === 0) return '';
  const parts = points.map((p, i) => {
    const cmd = i === 0 ? 'M' : 'L';
    return `${cmd}${(p.x * CLOUD_WIDTH).toFixed(1)},${(p.y * CLOUD_HEIGHT).toFixed(1)}`;
  });
  if (closed && points.length >= 3) parts.push('Z');
  return parts.join(' ');
};

const buildCloudMask = (): ShapeMaskData => {
  const cells = new Uint8Array(MASK_W * MASK_H);
  const puffs = [
    { cx: 0.5, cy: 0.62, rx: 0.4, ry: 0.25 },
    { cx: 0.23, cy: 0.58, rx: 0.19, ry: 0.23 },
    { cx: 0.77, cy: 0.58, rx: 0.19, ry: 0.23 },
    { cx: 0.35, cy: 0.36, rx: 0.21, ry: 0.25 },
    { cx: 0.6, cy: 0.32, rx: 0.24, ry: 0.27 },
  ];

  for (let gy = 0; gy < MASK_H; gy++) {
    const ny = (gy + 0.5) / MASK_H;
    for (let gx = 0; gx < MASK_W; gx++) {
      const nx = (gx + 0.5) / MASK_W;
      for (const puff of puffs) {
        const dx = (nx - puff.cx) / puff.rx;
        const dy = (ny - puff.cy) / puff.ry;
        if (dx * dx + dy * dy <= 1) {
          cells[gy * MASK_W + gx] = 1;
          break;
        }
      }
    }
  }

  const outlinePath =
    'M 260 783 ' +
    'C 108 783 48 662 48 540 ' +
    'C 48 424 114 334 206 320 ' +
    'C 214 196 312 100 426 100 ' +
    'C 476 100 524 118 558 148 ' +
    'C 604 82 678 46 756 46 ' +
    'C 896 46 1008 164 1008 308 ' +
    'C 1008 318 1007 326 1005 334 ' +
    'C 1094 356 1152 438 1152 536 ' +
    'C 1152 664 1068 783 912 783 Z';

  return finalizeMask(cells, [outlinePath]);
};

const buildCircleMask = (): ShapeMaskData => {
  const cells = new Uint8Array(MASK_W * MASK_H);
  const cx = CLOUD_WIDTH * 0.5;
  const cy = CLOUD_HEIGHT * 0.5;
  const radius = CLOUD_HEIGHT * 0.46;
  const r2 = radius * radius;

  for (let gy = 0; gy < MASK_H; gy++) {
    const py = (gy + 0.5) * CELL_SIZE;
    const dy = py - cy;
    for (let gx = 0; gx < MASK_W; gx++) {
      const px = (gx + 0.5) * CELL_SIZE;
      const dx = px - cx;
      if (dx * dx + dy * dy <= r2) {
        cells[gy * MASK_W + gx] = 1;
      }
    }
  }

  const outlinePath = `M ${cx - radius} ${cy} A ${radius} ${radius} 0 1 0 ${cx + radius} ${cy} A ${radius} ${radius} 0 1 0 ${cx - radius} ${cy} Z`;
  return finalizeMask(cells, [outlinePath]);
};

const buildHeartMask = (): ShapeMaskData => {
  const cells = new Uint8Array(MASK_W * MASK_H);
  const cx = CLOUD_WIDTH * 0.5;
  const cy = CLOUD_HEIGHT * 0.49;
  const scale = CLOUD_HEIGHT * 0.37;

  for (let gy = 0; gy < MASK_H; gy++) {
    const y = (cy - (gy + 0.5) * CELL_SIZE) / scale;
    for (let gx = 0; gx < MASK_W; gx++) {
      const x = ((gx + 0.5) * CELL_SIZE - cx) / scale;
      const a = x * x + y * y - 1;
      if (a * a * a - x * x * y * y * y <= 0) {
        cells[gy * MASK_W + gx] = 1;
      }
    }
  }

  const outlinePts: Point[] = [];
  const samples = 72;
  for (let i = 0; i < samples; i++) {
    const t = (i / samples) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    outlinePts.push({
      x: (cx + (hx / 14.5) * scale) / CLOUD_WIDTH,
      y: (cy - ((hy + 1.8) / 14.5) * scale) / CLOUD_HEIGHT,
    });
  }

  return finalizeMask(cells, [pointsToSvgPath(outlinePts, true)]);
};

const buildStarMask = (): ShapeMaskData => {
  const cells = new Uint8Array(MASK_W * MASK_H);
  const cx = 0.5;
  const cy = 0.53;
  const aspect = CLOUD_WIDTH / CLOUD_HEIGHT;
  const outerR = 0.47;
  const innerR = 0.22;

  const vertices: Point[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    vertices.push({
      x: cx + (Math.cos(angle) * r) / aspect,
      y: cy + Math.sin(angle) * r,
    });
  }

  fillPolygonNonZero(cells, vertices);
  return finalizeMask(cells, [pointsToSvgPath(vertices, true)]);
};

/**
 * Builds a rasterized mask from teacher-drawn normalized outline strokes.
 */
export const buildCustomOutlineMask = (strokes: OutlineStroke[]): ShapeMaskData => {
  const validStrokes = strokes.filter((s) => s.points.length >= 2);
  const cells = new Uint8Array(MASK_W * MASK_H);

  let closedAttempted = false;
  for (const stroke of validStrokes) {
    if (stroke.points.length >= 3) {
      closedAttempted = true;
      fillPolygonNonZero(cells, stroke.points);
    }
  }

  let filled = 0;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === 1) filled += 1;
  }

  const minFillThreshold = MASK_W * MASK_H * 0.015;
  let usedStrokeFallback = false;

  if (!closedAttempted || filled < minFillThreshold) {
    usedStrokeFallback = true;
    fillStrokeBand(cells, validStrokes, 14);
  }

  const outlinePaths = validStrokes
    .map((stroke) => pointsToSvgPath(stroke.points, !usedStrokeFallback && stroke.points.length >= 3))
    .filter(Boolean);

  return finalizeMask(cells, outlinePaths);
};

/**
 * Returns the active ShapeMaskData for a given preset or custom outline.
 */
export const buildShapeMask = (
  shape: CloudShapeId,
  customOutline: OutlineStroke[]
): ShapeMaskData => {
  switch (shape) {
    case 'circle':
      return buildCircleMask();
    case 'heart':
      return buildHeartMask();
    case 'star':
      return buildStarMask();
    case 'custom': {
      const hasPoints = customOutline.some((s) => s.points.length >= 2);
      return hasPoints ? buildCustomOutlineMask(customOutline) : buildCloudMask();
    }
    case 'cloud':
    default:
      return buildCloudMask();
  }
};
