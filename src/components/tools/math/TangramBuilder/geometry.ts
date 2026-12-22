import type {
  PaletteTheme,
  PieceId,
  PieceMeta,
  PieceState,
  Point,
  PuzzleEvaluation,
  PuzzleTargetPiece,
  SnapGridMode,
  TangramMode,
  TangramSettings,
} from './types';

export const STAGE_WIDTH = 820;
export const STAGE_HEIGHT = 500;
export const UNIT_PX = 46;
export const BOARD_ORIGIN_X = 410;
export const BOARD_ORIGIN_Y = 235;

export const PIECE_IDS: PieceId[] = ['lt1', 'lt2', 'mt', 'st1', 'st2', 'sq', 'para'];

/**
 * Canonical centroid-centered vertices for the classic 7 tangram pieces.
 * Total area of all 7 pieces = 4 + 4 + 2 + 1 + 1 + 2 + 2 = 16 square units (4x4 square).
 * Using SVG y-down coordinates so positive angles rotate clockwise.
 */
export const PIECE_META: Record<PieceId, PieceMeta> = {
  lt1: {
    kind: 'largeTriangle',
    areaUnits: 4,
    fractionLabel: '1/4',
    vertices: [
      { x: -2, y: 2 / 3 },
      { x: 2, y: 2 / 3 },
      { x: 0, y: -4 / 3 },
    ],
  },
  lt2: {
    kind: 'largeTriangle',
    areaUnits: 4,
    fractionLabel: '1/4',
    vertices: [
      { x: -2, y: 2 / 3 },
      { x: 2, y: 2 / 3 },
      { x: 0, y: -4 / 3 },
    ],
  },
  mt: {
    kind: 'mediumTriangle',
    areaUnits: 2,
    fractionLabel: '1/8',
    vertices: [
      { x: -4 / 3, y: 2 / 3 },
      { x: 2 / 3, y: 2 / 3 },
      { x: 2 / 3, y: -4 / 3 },
    ],
  },
  st1: {
    kind: 'smallTriangle',
    areaUnits: 1,
    fractionLabel: '1/16',
    vertices: [
      { x: -1, y: 1 / 3 },
      { x: 1, y: 1 / 3 },
      { x: 0, y: -2 / 3 },
    ],
  },
  st2: {
    kind: 'smallTriangle',
    areaUnits: 1,
    fractionLabel: '1/16',
    vertices: [
      { x: -1, y: 1 / 3 },
      { x: 1, y: 1 / 3 },
      { x: 0, y: -2 / 3 },
    ],
  },
  sq: {
    kind: 'square',
    areaUnits: 2,
    fractionLabel: '1/8',
    vertices: [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
    ],
  },
  para: {
    kind: 'parallelogram',
    areaUnits: 2,
    fractionLabel: '1/8',
    vertices: [
      { x: -1.5, y: 0.5 },
      { x: 0.5, y: 0.5 },
      { x: 1.5, y: -0.5 },
      { x: -0.5, y: -0.5 },
    ],
  },
};

export const PALETTES: Record<PaletteTheme, Record<PieceId, string>> = {
  bright: {
    lt1: '#ef4444',
    lt2: '#f97316',
    mt: '#eab308',
    st1: '#22c55e',
    st2: '#06b6d4',
    sq: '#3b82f6',
    para: '#a855f7',
  },
  wood: {
    lt1: '#b45309',
    lt2: '#c2783a',
    mt: '#d6a46c',
    st1: '#8c5a2b',
    st2: '#e2c299',
    sq: '#9f6435',
    para: '#734520',
  },
  contrast: {
    lt1: '#dc2626',
    lt2: '#2563eb',
    mt: '#facc15',
    st1: '#16a34a',
    st2: '#ec4899',
    sq: '#0f172a',
    para: '#7c3aed',
  },
};

export const DEFAULT_TANGRAM_SETTINGS: TangramSettings = {
  mode: 'puzzle',
  activePuzzleId: 'square',
  snapEnabled: true,
  guidedLines: false,
  fineRotation: false,
  symmetry: 'none',
  grid: 'off',
  palette: 'bright',
  solvedIds: [],
};

const DEG_TO_RAD = Math.PI / 180;
const SNAP_VERTEX_THRESHOLD = 0.32;
const STAGE_MARGIN_X = 0.6;
const STAGE_MARGIN_Y = 0.6;

export const normalizeAngle = (deg: number): number => {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
};

export const unitToSvg = (p: Point): Point => ({
  x: BOARD_ORIGIN_X + p.x * UNIT_PX,
  y: BOARD_ORIGIN_Y + p.y * UNIT_PX,
});

export const svgToUnit = (p: Point): Point => ({
  x: (p.x - BOARD_ORIGIN_X) / UNIT_PX,
  y: (p.y - BOARD_ORIGIN_Y) / UNIT_PX,
});

export const getTransformedVertices = (
  id: PieceId,
  x: number,
  y: number,
  rotation: number,
  flipped: boolean
): Point[] => {
  const rad = rotation * DEG_TO_RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const base = PIECE_META[id].vertices;

  return base.map((v) => {
    const lx = flipped ? -v.x : v.x;
    const ly = v.y;
    return {
      x: x + lx * cos - ly * sin,
      y: y + lx * sin + ly * cos,
    };
  });
};

export const polygonToSvgPoints = (verts: Point[]): string =>
  verts
    .map((v) => {
      const sp = unitToSvg(v);
      return `${sp.x.toFixed(2)},${sp.y.toFixed(2)}`;
    })
    .join(' ');

export const polygonArea = (verts: Point[]): number => {
  let sum = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
};

/**
 * Checks if point p lies inside or on the boundary of a convex polygon.
 * Handles both CW and CCW winding orders (essential after flipping the parallelogram).
 */
export const pointInConvexPolygon = (p: Point, verts: Point[], eps = 1e-6): boolean => {
  let hasPositive = false;
  let hasNegative = false;
  const n = verts.length;

  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cross > eps) hasPositive = true;
    else if (cross < -eps) hasNegative = true;
    if (hasPositive && hasNegative) return false;
  }

  return true;
};

/**
 * Checks if point p lies strictly inside a convex polygon (excluding edges within margin).
 */
export const pointStrictlyInConvexPolygon = (p: Point, verts: Point[], margin = 0.025): boolean => {
  let hasPositive = false;
  let hasNegative = false;
  const n = verts.length;

  for (let i = 0; i < n; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % n];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len = Math.hypot(ex, ey) || 1;
    const signedDist = (ex * (p.y - a.y) - ey * (p.x - a.x)) / len;
    if (signedDist > margin) hasPositive = true;
    else if (signedDist < -margin) hasNegative = true;
    else return false;
    if (hasPositive && hasNegative) return false;
  }

  return true;
};

const samplePolygonInterior = (verts: Point[], steps = 6): Point[] => {
  const cx = verts.reduce((s, v) => s + v.x, 0) / verts.length;
  const cy = verts.reduce((s, v) => s + v.y, 0) / verts.length;
  const samples: Point[] = [{ x: cx, y: cy }];

  // Sub-triangle barycentric samples from centroid to each edge
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    for (let u = 1; u <= steps; u++) {
      for (let v = 1; v <= steps - u; v++) {
        const w = steps - u - v;
        if (w <= 0) continue;
        samples.push({
          x: (u * a.x + v * b.x + w * cx) / steps,
          y: (u * a.y + v * b.y + w * cy) / steps,
        });
      }
    }
  }

  return samples;
};

export const polygonsOverlapSampled = (a: Point[], b: Point[]): number => {
  const samplesA = samplePolygonInterior(a, 5);
  const samplesB = samplePolygonInterior(b, 5);

  let hitsA = 0;
  for (const p of samplesA) {
    if (pointStrictlyInConvexPolygon(p, b, 0.02)) hitsA++;
  }
  let hitsB = 0;
  for (const p of samplesB) {
    if (pointStrictlyInConvexPolygon(p, a, 0.02)) hitsB++;
  }

  return Math.max(hitsA / samplesA.length, hitsB / samplesB.length);
};

export const pointToSegmentDistance = (p: Point, a: Point, b: Point): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

export const polygonsTouch = (a: Point[], b: Point[], tolerance = 0.05): boolean => {
  for (const va of a) {
    for (let j = 0; j < b.length; j++) {
      if (pointToSegmentDistance(va, b[j], b[(j + 1) % b.length]) <= tolerance) {
        return true;
      }
    }
  }
  for (const vb of b) {
    for (let i = 0; i < a.length; i++) {
      if (pointToSegmentDistance(vb, a[i], a[(i + 1) % a.length]) <= tolerance) {
        return true;
      }
    }
  }
  return false;
};

/**
 * Places all 7 pieces neatly in left and right trays outside the central puzzle area.
 */
export const createTrayPieces = (mode: TangramMode): PieceState[] => {
  if (mode === 'free') {
    // Classic solved square in the center as a clean starting point in Free Build
    return [
      { id: 'lt1', x: 0, y: -4 / 3, rotation: 180, flipped: false, zIndex: 1 },
      { id: 'lt2', x: -4 / 3, y: 0, rotation: 90, flipped: false, zIndex: 2 },
      { id: 'mt', x: 4 / 3, y: 4 / 3, rotation: 0, flipped: false, zIndex: 3 },
      { id: 'st1', x: 5 / 3, y: -1, rotation: 270, flipped: false, zIndex: 4 },
      { id: 'sq', x: 1, y: 0, rotation: 0, flipped: false, zIndex: 5 },
      { id: 'st2', x: 0, y: 2 / 3, rotation: 0, flipped: false, zIndex: 6 },
      { id: 'para', x: -0.5, y: 1.5, rotation: 0, flipped: false, zIndex: 7 },
    ];
  }

  return [
    { id: 'lt1', x: -6.4, y: -2.2, rotation: 0, flipped: false, zIndex: 1 },
    { id: 'lt2', x: -6.4, y: 1.0, rotation: 180, flipped: false, zIndex: 2 },
    { id: 'st1', x: -6.4, y: 3.4, rotation: 0, flipped: false, zIndex: 3 },
    { id: 'mt', x: 6.4, y: -2.4, rotation: 0, flipped: false, zIndex: 4 },
    { id: 'sq', x: 6.4, y: -0.1, rotation: 0, flipped: false, zIndex: 5 },
    { id: 'para', x: 6.4, y: 1.9, rotation: 0, flipped: false, zIndex: 6 },
    { id: 'st2', x: 6.4, y: 3.6, rotation: 0, flipped: false, zIndex: 7 },
  ];
};

export const clampToStage = (p: Point): Point => {
  const minX = -BOARD_ORIGIN_X / UNIT_PX + STAGE_MARGIN_X;
  const maxX = (STAGE_WIDTH - BOARD_ORIGIN_X) / UNIT_PX - STAGE_MARGIN_X;
  const minY = -BOARD_ORIGIN_Y / UNIT_PX + STAGE_MARGIN_Y;
  const maxY = (STAGE_HEIGHT - BOARD_ORIGIN_Y) / UNIT_PX - STAGE_MARGIN_Y;
  return {
    x: Math.max(minX, Math.min(maxX, p.x)),
    y: Math.max(minY, Math.min(maxY, p.y)),
  };
};

export const snapPiecePosition = (
  piece: PieceState,
  otherPieces: PieceState[],
  targetPolygons: Point[][],
  snapEnabled: boolean,
  gridMode: SnapGridMode
): { x: number; y: number; snapped: boolean } => {
  const clamped = clampToStage({ x: piece.x, y: piece.y });
  const pieceVerts = getTransformedVertices(
    piece.id,
    clamped.x,
    clamped.y,
    piece.rotation,
    piece.flipped
  );

  if (snapEnabled) {
    const anchors: Point[] = [];
    for (const poly of targetPolygons) {
      for (const v of poly) anchors.push(v);
    }
    for (const other of otherPieces) {
      if (other.id === piece.id) continue;
      const ov = getTransformedVertices(
        other.id,
        other.x,
        other.y,
        other.rotation,
        other.flipped
      );
      for (const v of ov) anchors.push(v);
    }

    let bestDist = SNAP_VERTEX_THRESHOLD;
    let bestDx = 0;
    let bestDy = 0;
    let found = false;

    for (const pv of pieceVerts) {
      for (const anchor of anchors) {
        const dx = anchor.x - pv.x;
        const dy = anchor.y - pv.y;
        const dist = Math.hypot(dx, dy);
        if (dist < bestDist) {
          bestDist = dist;
          bestDx = dx;
          bestDy = dy;
          found = true;
        }
      }
    }

    if (found) {
      const snappedPos = clampToStage({ x: clamped.x + bestDx, y: clamped.y + bestDy });
      return { x: snappedPos.x, y: snappedPos.y, snapped: true };
    }
  }

  if (gridMode !== 'off') {
    const step = 0.5;
    const gx = Math.round(clamped.x / step) * step;
    const gy = Math.round(clamped.y / step) * step;
    return { x: gx, y: gy, snapped: true };
  }

  return { x: clamped.x, y: clamped.y, snapped: false };
};

export const getBoundingBox = (
  polygons: Point[][]
): { minX: number; minY: number; maxX: number; maxY: number } => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const poly of polygons) {
    for (const v of poly) {
      if (v.x < minX) minX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.x > maxX) maxX = v.x;
      if (v.y > maxY) maxY = v.y;
    }
  }

  return { minX, minY, maxX, maxY };
};

export const evaluatePuzzle = (
  pieces: PieceState[] | PuzzleTargetPiece[],
  solution: PuzzleTargetPiece[]
): PuzzleEvaluation => {
  const targetPolygons = solution.map((t) =>
    getTransformedVertices(t.id, t.x, t.y, t.rotation, t.flipped)
  );
  const userPolygons = pieces.map((p) =>
    getTransformedVertices(p.id, p.x, p.y, p.rotation, p.flipped)
  );

  const bbox = getBoundingBox(targetPolygons);
  const step = 0.16;

  let totalTarget = 0;
  let coveredCount = 0;
  let overlapCount = 0;

  for (let y = bbox.minY + step / 2; y <= bbox.maxY; y += step) {
    for (let x = bbox.minX + step / 2; x <= bbox.maxX; x += step) {
      const pt = { x, y };
      const inTarget = targetPolygons.some((poly) =>
        pointStrictlyInConvexPolygon(pt, poly, 0.015)
      );
      if (!inTarget) continue;

      totalTarget++;
      let userHits = 0;
      for (const upoly of userPolygons) {
        if (pointInConvexPolygon(pt, upoly, 0.04)) userHits++;
      }
      if (userHits >= 1) coveredCount++;
      if (userHits >= 2) {
        let strictHits = 0;
        for (const upoly of userPolygons) {
          if (pointStrictlyInConvexPolygon(pt, upoly, 0.06)) strictHits++;
        }
        if (strictHits >= 2) overlapCount++;
      }
    }
  }

  // Spillover check: ensure user pieces stay inside the target silhouette
  let totalUserSamples = 0;
  let outsideSamples = 0;
  for (const upoly of userPolygons) {
    const samples = samplePolygonInterior(upoly, 4);
    for (const pt of samples) {
      totalUserSamples++;
      const insideAnyTarget = targetPolygons.some((tpoly) =>
        pointInConvexPolygon(pt, tpoly, 0.08)
      );
      if (!insideAnyTarget) outsideSamples++;
    }
  }

  // Per-target coverage for 1-piece hint selection
  let worstIdx: number | null = null;
  let worstCov = 1;
  targetPolygons.forEach((tpoly, idx) => {
    const samples = samplePolygonInterior(tpoly, 4);
    let hits = 0;
    for (const pt of samples) {
      if (userPolygons.some((upoly) => pointInConvexPolygon(pt, upoly, 0.06))) {
        hits++;
      }
    }
    const pieceCov = hits / samples.length;
    if (pieceCov < 0.85 && pieceCov < worstCov) {
      worstCov = pieceCov;
      worstIdx = idx;
    }
  });

  const coverage = totalTarget > 0 ? coveredCount / totalTarget : 0;
  const overlap = totalTarget > 0 ? overlapCount / totalTarget : 0;
  const spillover = totalUserSamples > 0 ? outsideSamples / totalUserSamples : 0;
  const isSolved = coverage >= 0.93 && overlap <= 0.06 && spillover <= 0.07;

  return {
    isSolved,
    coverage,
    spillover,
    overlap,
    unplacedTargetIndex: worstIdx,
  };
};

export const getRotateHandleSvgPoint = (piece: PieceState): Point => {
  const verts = getTransformedVertices(
    piece.id,
    piece.x,
    piece.y,
    piece.rotation,
    piece.flipped
  );
  const centerSvg = unitToSvg({ x: piece.x, y: piece.y });
  let maxDist = 0;
  for (const v of verts) {
    const sv = unitToSvg(v);
    const d = Math.hypot(sv.x - centerSvg.x, sv.y - centerSvg.y);
    if (d > maxDist) maxDist = d;
  }
  const rad = (piece.rotation - 90) * DEG_TO_RAD;
  const radius = Math.max(46, maxDist * 0.72 + 28);
  return {
    x: centerSvg.x + Math.cos(rad) * radius,
    y: centerSvg.y + Math.sin(rad) * radius,
  };
};
