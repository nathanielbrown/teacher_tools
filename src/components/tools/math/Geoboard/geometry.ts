import { TOOL_PALETTE } from '@data/palettes';
import type {
  BandMetrics,
  BoardShape,
  GeoboardState,
  GridSize,
  Peg,
  PolygonKind,
  RubberBand,
} from './types';

export const BOARD_VIEWBOX = 600;
export const BOARD_PADDING = 56;

export const BAND_COLORS = [
  TOOL_PALETTE[0], // Indigo
  TOOL_PALETTE[1], // Emerald
  TOOL_PALETTE[2], // Amber
  TOOL_PALETTE[3], // Pink
  TOOL_PALETTE[5], // Red
  TOOL_PALETTE[6], // Cyan
] as const;

export const getUnitSpacing = (boardShape: BoardShape, gridSize: GridSize): number => {
  const usable = BOARD_VIEWBOX - BOARD_PADDING * 2;
  if (boardShape === 'circle') {
    return usable / 2;
  }
  return usable / (gridSize - 1);
};

export const buildPegs = (boardShape: BoardShape, gridSize: GridSize): Peg[] => {
  const pegs: Peg[] = [];
  if (boardShape === 'circle') {
    const center = BOARD_VIEWBOX / 2;
    const radius = getUnitSpacing('circle', gridSize);
    pegs.push({ index: 0, x: center, y: center, gx: 0, gy: 0, label: 'C' });
    for (let i = 0; i < 12; i++) {
      const angle = ((i * 30 - 90) * Math.PI) / 180;
      const x = center + Math.cos(angle) * radius;
      const y = center + Math.sin(angle) * radius;
      const hourLabel = i === 0 ? '12' : String(i);
      pegs.push({
        index: i + 1,
        x,
        y,
        gx: Math.round(Math.cos(angle) * 100) / 100,
        gy: Math.round(-Math.sin(angle) * 100) / 100,
        label: hourLabel,
      });
    }
    return pegs;
  }

  const spacing = getUnitSpacing('square', gridSize);
  let index = 0;
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize; col++) {
      const gx = col;
      const gy = gridSize - 1 - row;
      pegs.push({
        index,
        x: BOARD_PADDING + col * spacing,
        y: BOARD_PADDING + row * spacing,
        gx,
        gy,
        label: `(${gx},${gy})`,
      });
      index += 1;
    }
  }
  return pegs;
};

export const createStarterBand = (
  boardShape: BoardShape,
  gridSize: GridSize,
  color: string = BAND_COLORS[0]
): RubberBand => {
  if (boardShape === 'circle') {
    return {
      id: `band-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pegs: [1, 5, 9],
      color,
    };
  }

  const topRow = 1;
  const bottomRow = gridSize - 2;
  const leftCol = 1;
  const rightCol = gridSize - 2;
  const midCol = Math.floor(gridSize / 2);

  const p1 = topRow * gridSize + leftCol;
  const p2 = topRow * gridSize + rightCol;
  const p3 = bottomRow * gridSize + midCol;

  return {
    id: `band-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pegs: [p1, p2, p3],
    color,
  };
};

export const createAddedBand = (
  boardShape: BoardShape,
  gridSize: GridSize,
  color: string,
  offsetIndex: number = 0
): RubberBand => {
  if (boardShape === 'circle') {
    const start = 1 + (offsetIndex % 12);
    const end = 1 + ((offsetIndex + 6) % 12);
    return {
      id: `band-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      pegs: [start, end],
      color,
    };
  }

  const usableRows = Math.max(1, gridSize - 2);
  const row = 1 + (offsetIndex % usableRows);
  const left = row * gridSize + 1;
  const right = row * gridSize + (gridSize - 2);

  return {
    id: `band-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pegs: [left, right],
    color,
  };
};

export const createDefaultGeoboardState = (): GeoboardState => ({
  boardShape: 'square',
  gridSize: 5,
  bands: [createStarterBand('square', 5, BAND_COLORS[0])],
  showGrid: true,
  showCoordinates: false,
  showMeasurements: true,
  fillBands: true,
  symmetryAxis: 'none',
});

export const normalizeBandPegs = (pegs: number[]): number[] => {
  const cleaned: number[] = [];
  for (const peg of pegs) {
    if (cleaned.length === 0 || cleaned[cleaned.length - 1] !== peg) {
      cleaned.push(peg);
    }
  }
  while (cleaned.length > 2 && cleaned[0] === cleaned[cleaned.length - 1]) {
    cleaned.pop();
  }
  return cleaned;
};

export const insertPegOnEdge = (
  pegs: number[],
  edgeIndex: number,
  pegIndex: number
): number[] => {
  if (pegs.length === 0) return [pegIndex];
  if (edgeIndex < 0 || edgeIndex >= pegs.length) return normalizeBandPegs([...pegs, pegIndex]);
  const next = [...pegs];
  next.splice(edgeIndex + 1, 0, pegIndex);
  return normalizeBandPegs(next);
};

export const moveVertex = (
  pegs: number[],
  vertexIndex: number,
  pegIndex: number
): number[] => {
  if (vertexIndex < 0 || vertexIndex >= pegs.length) return pegs;
  const next = [...pegs];
  next[vertexIndex] = pegIndex;
  return normalizeBandPegs(next);
};

export const removeVertex = (pegs: number[], vertexIndex: number): number[] => {
  if (pegs.length <= 2 || vertexIndex < 0 || vertexIndex >= pegs.length) return pegs;
  const next = pegs.filter((_, idx) => idx !== vertexIndex);
  return normalizeBandPegs(next);
};

export const findNearestPeg = (
  x: number,
  y: number,
  pegs: Peg[],
  maxDistance: number
): Peg | null => {
  let best: Peg | null = null;
  let bestDistSq = maxDistance * maxDistance;
  for (const peg of pegs) {
    const dx = peg.x - x;
    const dy = peg.y - y;
    const distSq = dx * dx + dy * dy;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      best = peg;
    }
  }
  return best;
};

export const pointToSegmentDistance = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number => {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) {
    return Math.hypot(px - ax, py - ay);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const projX = ax + t * abx;
  const projY = ay + t * aby;
  return Math.hypot(px - projX, py - projY);
};

const crossProduct = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number =>
  (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

const onSegment = (ax: number, ay: number, bx: number, by: number, px: number, py: number): boolean =>
  px >= Math.min(ax, bx) - 1e-6 &&
  px <= Math.max(ax, bx) + 1e-6 &&
  py >= Math.min(ay, by) - 1e-6 &&
  py <= Math.max(ay, by) + 1e-6;

export const segmentsProperlyIntersect = (a: Peg, b: Peg, c: Peg, d: Peg): boolean => {
  const d1 = crossProduct(c.x, c.y, d.x, d.y, a.x, a.y);
  const d2 = crossProduct(c.x, c.y, d.x, d.y, b.x, b.y);
  const d3 = crossProduct(a.x, a.y, b.x, b.y, c.x, c.y);
  const d4 = crossProduct(a.x, a.y, b.x, b.y, d.x, d.y);

  const eps = 1e-6;
  if (((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) &&
      ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))) {
    return true;
  }

  if (Math.abs(d1) <= eps && onSegment(c.x, c.y, d.x, d.y, a.x, a.y)) return true;
  if (Math.abs(d2) <= eps && onSegment(c.x, c.y, d.x, d.y, b.x, b.y)) return true;
  if (Math.abs(d3) <= eps && onSegment(a.x, a.y, b.x, b.y, c.x, c.y)) return true;
  if (Math.abs(d4) <= eps && onSegment(a.x, a.y, b.x, b.y, d.x, d.y)) return true;

  return false;
};

export const isSelfIntersecting = (points: Peg[]): boolean => {
  const n = points.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    for (let j = i + 1; j < n; j++) {
      // Skip adjacent edges (including wrap-around first & last)
      if (j === i || j === i + 1 || (i === 0 && j === n - 1)) continue;
      const c = points[j];
      const d = points[(j + 1) % n];
      if (segmentsProperlyIntersect(a, b, c, d)) {
        return true;
      }
    }
  }
  return false;
};

const removeCollinearVertices = (points: Peg[]): Peg[] => {
  if (points.length < 3) return points;
  let current = [...points];
  let changed = true;

  while (changed && current.length >= 3) {
    changed = false;
    for (let i = 0; i < current.length; i++) {
      const prev = current[(i - 1 + current.length) % current.length];
      const curr = current[i];
      const next = current[(i + 1) % current.length];
      const area2 = Math.abs(crossProduct(prev.x, prev.y, curr.x, curr.y, next.x, next.y));
      const baseLen = Math.hypot(next.x - prev.x, next.y - prev.y);
      if (baseLen < 1e-6 || area2 / baseLen < 1e-4) {
        current = current.filter((_, idx) => idx !== i);
        changed = true;
        break;
      }
    }
  }
  return current;
};

const classifyPolygon = (corners: Peg[]): PolygonKind => {
  const n = corners.length;
  if (n < 2) return 'point';
  if (n === 2) return 'line';
  if (n === 3) return 'triangle';
  if (n === 4) {
    const lengths: number[] = [];
    let allRightAngles = true;
    for (let i = 0; i < 4; i++) {
      const prev = corners[(i + 3) % 4];
      const curr = corners[i];
      const next = corners[(i + 1) % 4];
      const v1x = prev.x - curr.x;
      const v1y = prev.y - curr.y;
      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;
      const len1 = Math.hypot(v1x, v1y);
      const len2 = Math.hypot(v2x, v2y);
      lengths.push(len2);
      if (len1 < 1e-6 || len2 < 1e-6) {
        allRightAngles = false;
      } else {
        const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
        if (Math.abs(dot) > 1e-3) {
          allRightAngles = false;
        }
      }
    }
    if (allRightAngles) {
      const allEqual = lengths.every((len) => Math.abs(len - lengths[0]) < 1e-3);
      return allEqual ? 'square' : 'rectangle';
    }
    return 'quad';
  }
  if (n === 5) return 'pentagon';
  if (n === 6) return 'hexagon';
  return 'polygon';
};

export const formatMetricValue = (val: number): string => {
  const rounded = Math.round(val * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-6) {
    return String(Math.round(rounded));
  }
  return Number(rounded.toFixed(2)).toString();
};

export const computeBandMetrics = (
  band: RubberBand,
  pegs: Peg[],
  boardShape: BoardShape,
  gridSize: GridSize
): BandMetrics => {
  const pts = band.pegs
    .map((idx) => pegs[idx])
    .filter((p): p is Peg => Boolean(p));

  if (pts.length < 2) {
    return { kind: 'point', area: 0, perimeter: 0, sides: 0, isCrossed: false };
  }

  const unit = getUnitSpacing(boardShape, gridSize);
  if (pts.length === 2) {
    const segLen = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) / unit;
    return {
      kind: 'line',
      area: 0,
      perimeter: Math.round(segLen * 100) / 100,
      sides: 1,
      isCrossed: false,
    };
  }

  let perimeterPx = 0;
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    perimeterPx += Math.hypot(next.x - curr.x, next.y - curr.y);
  }
  const perimeter = Math.round((perimeterPx / unit) * 100) / 100;

  if (isSelfIntersecting(pts)) {
    return {
      kind: 'crossed',
      area: null,
      perimeter,
      sides: pts.length,
      isCrossed: true,
    };
  }

  let twiceAreaPx = 0;
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    twiceAreaPx += curr.x * next.y - next.x * curr.y;
  }
  const areaUnits = Math.abs(twiceAreaPx) / (2 * unit * unit);
  const area = Math.round(areaUnits * 100) / 100;

  const corners = removeCollinearVertices(pts);
  const kind = classifyPolygon(corners);

  return {
    kind,
    area,
    perimeter,
    sides: corners.length,
    isCrossed: false,
  };
};
