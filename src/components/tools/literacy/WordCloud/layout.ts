import { PLAYFUL_PALETTE, WHEEL_PALETTE } from '@data/palettes';
import {
  CELL_SIZE,
  CLOUD_HEIGHT,
  CLOUD_WIDTH,
  countMaskCellsInRect,
  type ShapeMaskData,
} from './shapeMask';
import type {
  CloudOrientation,
  CloudPaletteId,
  PlacedWord,
  WordFrequency,
} from './types';

export const CLOUD_FONT_FAMILY = 'ui-rounded, "Nunito", "Segoe UI", system-ui, sans-serif';

export const CLOUD_PALETTES: Record<
  CloudPaletteId,
  { light: readonly string[]; dark: readonly string[] }
> = {
  vibrant: {
    light: ['#1d4ed8', '#0284c7', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0d9488'],
    dark: ['#60a5fa', '#38bdf8', '#34d399', '#fbbf24', '#fb7185', '#a78bfa', '#f472b6', '#2dd4bf'],
  },
  playful: {
    light: PLAYFUL_PALETTE,
    dark: WHEEL_PALETTE,
  },
  ocean: {
    light: ['#0c4a6e', '#0369a1', '#0284c7', '#0e7490', '#0d9488', '#155e75', '#2563eb', '#0891b2'],
    dark: ['#38bdf8', '#7dd3fc', '#2dd4bf', '#67e8f9', '#60a5fa', '#22d3ee', '#93c5fd', '#5eead4'],
  },
  warm: {
    light: ['#b91c1c', '#c2410c', '#ea580c', '#d97706', '#be123c', '#9333ea', '#e11d48', '#b45309'],
    dark: ['#fb7185', '#fb923c', '#fdba74', '#fbbf24', '#fda4af', '#c084fc', '#f87171', '#fcd34d'],
  },
  mono: {
    light: ['#0f172a', '#1e293b', '#334155', '#475569', '#0369a1', '#1d4ed8'],
    dark: ['#f8fafc', '#e2e8f0', '#cbd5e1', '#94a3b8', '#7dd3fc', '#93c5fd'],
  },
};

const TILTED_ANGLES = [-30, 30, -60, 60, -15, 15, -45, 45, -75, 75] as const;
const FALLBACK_ANGLES = [0, -90, -30, 30, -60, 60] as const;

export interface WordObb {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  cos: number;
  sin: number;
  aabbX1: number;
  aabbY1: number;
  aabbX2: number;
  aabbY2: number;
}

export interface CloudViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Deterministic PRNG (mulberry32).
 */
export const createSeededRng = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

let measureCtxCache: CanvasRenderingContext2D | null | undefined;

const getMeasureContext = (): CanvasRenderingContext2D | null => {
  if (measureCtxCache !== undefined) return measureCtxCache;
  if (typeof document === 'undefined') {
    measureCtxCache = null;
    return null;
  }
  const canvas = document.createElement('canvas');
  measureCtxCache = canvas.getContext('2d');
  return measureCtxCache;
};

/**
 * Measures rendered text width using canvas when accurate, falling back safely for JSDOM mocks.
 */
export const measureWordWidth = (
  word: string,
  fontSize: number,
  ctx: CanvasRenderingContext2D | null
): number => {
  const approx = word.length * fontSize * 0.58;
  if (!ctx) return approx;

  ctx.font = `900 ${fontSize}px ${CLOUD_FONT_FAMILY}`;
  const measured = ctx.measureText(word).width;
  if (!measured || measured < word.length * fontSize * 0.22) {
    return approx;
  }
  return measured;
};

/**
 * Tight glyph height ratio tailored to descenders and ascenders/capitals.
 */
export const getGlyphHeightRatio = (word: string): number => {
  const hasDescender = /[gjpqy]/.test(word);
  const hasAscenderOrCap = /[A-Zbdfhklt0-9]/.test(word);
  if (hasDescender) {
    return hasAscenderOrCap ? 0.84 : 0.76;
  }
  return hasAscenderOrCap ? 0.73 : 0.64;
};

/**
 * Computes exact frequency-proportional relative weight with a small readability floor.
 */
export const computeRelativeWeight = (count: number, maxCount: number): number => {
  if (maxCount <= 0) return 1;
  return Math.max(0.12, count / maxCount);
};

/**
 * Creates an oriented bounding box (OBB) and its tight outer axis-aligned bounds.
 */
export const createWordObb = (
  cx: number,
  cy: number,
  textW: number,
  textH: number,
  angleDeg: number
): WordObb => {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = textW / 2;
  const hh = textH / 2;
  const ex = Math.abs(cos) * hw + Math.abs(sin) * hh;
  const ey = Math.abs(sin) * hw + Math.abs(cos) * hh;

  return {
    cx,
    cy,
    hw,
    hh,
    cos,
    sin,
    aabbX1: cx - ex,
    aabbY1: cy - ey,
    aabbX2: cx + ex,
    aabbY2: cy + ey,
  };
};

/**
 * Computes the unpadded exact glyph OBB for a placed word.
 */
export const getWordObb = (
  word: string,
  fontSize: number,
  cx: number,
  cy: number,
  angleDeg: number,
  ctx: CanvasRenderingContext2D | null
): WordObb => {
  const textW = measureWordWidth(word, fontSize, ctx);
  const textH = fontSize * getGlyphHeightRatio(word);
  return createWordObb(cx, cy, textW, textH, angleDeg);
};

/**
 * Returns the outer axis-aligned bounding box size of a word accounting for rotation.
 */
export const getWordBoxSize = (
  word: string,
  fontSize: number,
  angleDeg: number,
  ctx: CanvasRenderingContext2D | null
): { w: number; h: number } => {
  const obb = getWordObb(word, fontSize, 0, 0, angleDeg, ctx);
  return { w: obb.aabbX2 - obb.aabbX1, h: obb.aabbY2 - obb.aabbY1 };
};

/**
 * Exact 2D Separating Axis Theorem overlap test between two OBBs with single-applied gap.
 */
export const obbsOverlap = (a: WordObb, b: WordObb, gap = 0): boolean => {
  // Broad-phase outer AABB reject (scaled for tilted axes expanded by gap)
  const broadGap = gap * 1.45;
  if (
    a.aabbX1 >= b.aabbX2 + broadGap ||
    a.aabbX2 + broadGap <= b.aabbX1 ||
    a.aabbY1 >= b.aabbY2 + broadGap ||
    a.aabbY2 + broadGap <= b.aabbY1
  ) {
    return false;
  }

  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;

  // Test the 4 local axes: a.u, a.v, b.u, b.v
  const ax1 = a.cos;
  const ay1 = a.sin;
  const ax2 = -a.sin;
  const ay2 = a.cos;
  const bx1 = b.cos;
  const by1 = b.sin;
  const bx2 = -b.sin;
  const by2 = b.cos;

  const rA1 = a.hw + gap;
  const rA2 = a.hh + gap;

  const dot11 = Math.abs(ax1 * bx1 + ay1 * by1);
  const dot12 = Math.abs(ax1 * bx2 + ay1 * by2);
  if (Math.abs(dx * ax1 + dy * ay1) >= rA1 + b.hw * dot11 + b.hh * dot12) return false;

  const dot21 = Math.abs(ax2 * bx1 + ay2 * by1);
  const dot22 = Math.abs(ax2 * bx2 + ay2 * by2);
  if (Math.abs(dx * ax2 + dy * ay2) >= rA2 + b.hw * dot21 + b.hh * dot22) return false;

  if (Math.abs(dx * bx1 + dy * by1) >= b.hw + rA1 * dot11 + rA2 * dot21) return false;
  if (Math.abs(dx * bx2 + dy * by2) >= b.hh + rA1 * dot12 + rA2 * dot22) return false;

  return true;
};

const pointInObb = (px: number, py: number, b: WordObb): boolean => {
  if (px < b.aabbX1 || px > b.aabbX2 || py < b.aabbY1 || py > b.aabbY2) return false;
  const dx = px - b.cx;
  const dy = py - b.cy;
  const localX = Math.abs(dx * b.cos + dy * b.sin);
  const localY = Math.abs(-dx * b.sin + dy * b.cos);
  return localX <= b.hw && localY <= b.hh;
};

export interface LayoutOptions {
  orientation: CloudOrientation;
  palette: CloudPaletteId;
  isDark: boolean;
  seed: number;
}

interface PreparedWord {
  entry: WordFrequency;
  relWeight: number;
  unitW: number;
  unitH: number;
  candidateAngles: number[];
  color: string;
  angleOffset: number;
  jitterX: number;
  jitterY: number;
  interiorStart: number;
}

const buildCandidateAngles = (
  orientation: CloudOrientation,
  rng: () => number
): number[] => {
  if (orientation === 'horizontal') return [0];

  const roll = rng();
  let preferred: number;
  if (roll < 0.4) {
    preferred = 0;
  } else if (roll < 0.65) {
    preferred = -90;
  } else {
    preferred = TILTED_ANGLES[Math.floor(rng() * TILTED_ANGLES.length)];
  }

  const ordered: number[] = [preferred];
  for (const fallback of FALLBACK_ANGLES) {
    if (!ordered.includes(fallback)) ordered.push(fallback);
  }
  return ordered;
};

const stampCoveredGrid = (
  covered: Uint8Array,
  maskW: number,
  maskH: number,
  obb: WordObb
): void => {
  const gx0 = Math.max(0, Math.floor(obb.aabbX1 / CELL_SIZE) + 1);
  const gx1 = Math.min(maskW - 1, Math.ceil(obb.aabbX2 / CELL_SIZE) - 1);
  const gy0 = Math.max(0, Math.floor(obb.aabbY1 / CELL_SIZE) + 1);
  const gy1 = Math.min(maskH - 1, Math.ceil(obb.aabbY2 / CELL_SIZE) - 1);

  if (gx1 < gx0 || gy1 < gy0) return;

  for (let gy = gy0; gy <= gy1; gy++) {
    const py = (gy + 0.5) * CELL_SIZE;
    const rowOffset = gy * maskW;
    for (let gx = gx0; gx <= gx1; gx++) {
      if (covered[rowOffset + gx] === 1) continue;
      const px = (gx + 0.5) * CELL_SIZE;
      if (pointInObb(px, py, obb)) {
        covered[rowOffset + gx] = 1;
      }
    }
  }
};

/**
 * Tightly packs words into ShapeMaskData with multi-angle OBB SAT collision,
 * constant-arc-length spirals, uncovered-pocket seeking, and global binary-search scaling.
 */
export const generateWordCloudLayout = (
  words: WordFrequency[],
  mask: ShapeMaskData,
  options: LayoutOptions
): PlacedWord[] => {
  if (words.length === 0 || mask.filledCount === 0) return [];

  const rng = createSeededRng(options.seed || 1);
  const ctx = getMeasureContext();
  const paletteSet = CLOUD_PALETTES[options.palette] ?? CLOUD_PALETTES.vibrant;
  const colors = options.isDark ? paletteSet.dark : paletteSet.light;

  const { width: maskW, height: maskH, cells, bestCenter, minGx, maxGx, minGy, maxGy } = mask;

  // Collect interior cells for uncovered-pocket seeking on irregular / narrow shapes
  const interiorCells: number[] = [];
  for (let gy = minGy; gy <= maxGy; gy += 2) {
    const rowOffset = gy * maskW;
    for (let gx = minGx; gx <= maxGx; gx += 2) {
      if (cells[rowOffset + gx] === 1) {
        interiorCells.push(rowOffset + gx);
      }
    }
  }
  for (let i = interiorCells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = interiorCells[i];
    interiorCells[i] = interiorCells[j];
    interiorCells[j] = tmp;
  }

  const maxCount = Math.max(...words.map((w) => w.count), 1);

  const prepared: PreparedWord[] = words.map((entry, i) => {
    const relWeight = computeRelativeWeight(entry.count, maxCount);
    const unitW = measureWordWidth(entry.word, 100, ctx) / 100;
    const unitH = getGlyphHeightRatio(entry.word);
    return {
      entry,
      relWeight,
      unitW,
      unitH,
      candidateAngles: buildCandidateAngles(options.orientation, rng),
      color: colors[i % colors.length],
      angleOffset: rng() * Math.PI * 2,
      jitterX: i === 0 ? 0 : (rng() - 0.5) * 14,
      jitterY: i === 0 ? 0 : (rng() - 0.5) * 14,
      interiorStart: interiorCells.length > 0 ? Math.floor(rng() * interiorCells.length) : 0,
    };
  });

  prepared.sort((a, b) => b.relWeight - a.relWeight);

  const bboxPxW = Math.max(20, (maxGx - minGx + 1) * CELL_SIZE);
  const bboxPxH = Math.max(20, (maxGy - minGy + 1) * CELL_SIZE);
  const centerPxX = (bestCenter.gx + 0.5) * CELL_SIZE;
  const centerPxY = (bestCenter.gy + 0.5) * CELL_SIZE;
  const maxSpiralPx = Math.hypot(bboxPxW, bboxPxH) * 0.65;

  const isObbInsideMask = (obb: WordObb, angleDeg: number, minRatio: number): boolean => {
    if (
      obb.aabbX1 < 4 ||
      obb.aabbY1 < 4 ||
      obb.aabbX2 > CLOUD_WIDTH - 4 ||
      obb.aabbY2 > CLOUD_HEIGHT - 4
    ) {
      return false;
    }

    const cgx = Math.floor(obb.cx / CELL_SIZE);
    const cgy = Math.floor(obb.cy / CELL_SIZE);
    if (cgx < 0 || cgx >= maskW || cgy < 0 || cgy >= maskH) return false;
    if (cells[cgy * maskW + cgx] !== 1) return false;

    // Axis-aligned fast path via O(1) prefix sum
    if (angleDeg === 0 || angleDeg === -90) {
      const gx0 = Math.max(0, Math.floor(obb.aabbX1 / CELL_SIZE));
      const gy0 = Math.max(0, Math.floor(obb.aabbY1 / CELL_SIZE));
      const gx1 = Math.min(maskW, Math.ceil(obb.aabbX2 / CELL_SIZE));
      const gy1 = Math.min(maskH, Math.ceil(obb.aabbY2 / CELL_SIZE));
      const total = (gx1 - gx0) * (gy1 - gy0);
      if (total <= 0) return false;
      return countMaskCellsInRect(mask, gx0, gy0, gx1, gy1) / total >= minRatio;
    }

    // Rotated OBB sampled containment check (corner-first early exit)
    const nx = Math.max(3, Math.min(9, Math.ceil((2 * obb.hw) / 16)));
    const ny = Math.max(2, Math.min(4, Math.ceil((2 * obb.hh) / 14)));
    const total = nx * ny;
    const minRequired = Math.ceil(total * minRatio);
    const maxOutside = total - minRequired;

    let outside = 0;
    const cornerSigns = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const;
    for (let c = 0; c < 4; c++) {
      const u = cornerSigns[c][0] * obb.hw;
      const v = cornerSigns[c][1] * obb.hh;
      const px = obb.cx + u * obb.cos - v * obb.sin;
      const py = obb.cy + u * obb.sin + v * obb.cos;
      const gx = Math.floor(px / CELL_SIZE);
      const gy = Math.floor(py / CELL_SIZE);
      if (gx < 0 || gx >= maskW || gy < 0 || gy >= maskH || cells[gy * maskW + gx] !== 1) {
        outside += 1;
        if (outside > maxOutside) return false;
      }
    }

    for (let iy = 0; iy < ny; iy++) {
      const v = (-1 + (2 * iy) / (ny - 1)) * obb.hh;
      for (let ix = 0; ix < nx; ix++) {
        // Corners already checked
        if ((iy === 0 || iy === ny - 1) && (ix === 0 || ix === nx - 1)) continue;
        const u = (-1 + (2 * ix) / (nx - 1)) * obb.hw;
        const px = obb.cx + u * obb.cos - v * obb.sin;
        const py = obb.cy + u * obb.sin + v * obb.cos;
        const gx = Math.floor(px / CELL_SIZE);
        const gy = Math.floor(py / CELL_SIZE);
        if (gx < 0 || gx >= maskW || gy < 0 || gy >= maskH || cells[gy * maskW + gx] !== 1) {
          outside += 1;
          if (outside > maxOutside) return false;
        }
      }
    }

    return true;
  };

  const overlapsAnyObb = (placedObbs: WordObb[], candidate: WordObb, gap: number): boolean => {
    for (let j = 0; j < placedObbs.length; j++) {
      if (obbsOverlap(candidate, placedObbs[j], gap)) return true;
    }
    return false;
  };

  const requiredTopCount = Math.min(10, prepared.length);
  const minPlacedCount =
    prepared.length <= 25 ? prepared.length : Math.ceil(prepared.length * 0.95);
  const maxAllowedMisses = prepared.length - minPlacedCount;

  const tryLayout = (baseScale: number, abortOnFail: boolean): PlacedWord[] | null => {
    const placed: PlacedWord[] = [];
    const placedObbs: WordObb[] = [];
    const coveredGrid = new Uint8Array(maskW * maskH);
    let missedCount = 0;

    for (let i = 0; i < prepared.length; i++) {
      const item = prepared[i];
      const fontSize = Math.max(8, Math.round(baseScale * item.relWeight));
      const textW = fontSize * item.unitW;
      const textH = fontSize * item.unitH;
      const gap = Math.max(1.5, Math.min(3.5, fontSize * 0.022));

      const trigCache = item.candidateAngles.map((angleDeg) => {
        const rad = (angleDeg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const hw = textW / 2;
        const hh = textH / 2;
        return {
          angleDeg,
          cos,
          sin,
          hw,
          hh,
          ex: Math.abs(cos) * hw + Math.abs(sin) * hh,
          ey: Math.abs(sin) * hw + Math.abs(cos) * hh,
        };
      });

      const radialStep = Math.max(6, Math.min(16, fontSize * 0.4));
      const arcStep = Math.max(7, Math.min(20, fontSize * 0.5));
      const startX = centerPxX + item.jitterX;
      const startY = centerPxY + item.jitterY;
      let placedThisWord = false;

      // Search 1: Constant-arc-length Archimedean spiral from bestCenter
      let theta = 0;
      for (let step = 0; step < 420; step++) {
        const r = (radialStep / (2 * Math.PI)) * theta;
        if (r > maxSpiralPx) break;

        const cx = startX + Math.cos(item.angleOffset + theta) * r;
        const cy = startY + Math.sin(item.angleOffset + theta) * r;
        const cgx = Math.floor(cx / CELL_SIZE);
        const cgy = Math.floor(cy / CELL_SIZE);
        const nextTheta = theta + (r < arcStep ? 0.55 : arcStep / r);

        // Instant 1-byte center pre-checks before testing angles
        if (
          cgx < 0 ||
          cgx >= maskW ||
          cgy < 0 ||
          cgy >= maskH ||
          cells[cgy * maskW + cgx] !== 1 ||
          coveredGrid[cgy * maskW + cgx] === 1
        ) {
          theta = nextTheta;
          continue;
        }

        const angleLimit =
          options.orientation === 'horizontal'
            ? 1
            : i < 12 || step % 4 === 0
              ? trigCache.length
              : Math.min(2, trigCache.length);

        for (let a = 0; a < angleLimit; a++) {
          const t = trigCache[a];
          const obb: WordObb = {
            cx,
            cy,
            hw: t.hw,
            hh: t.hh,
            cos: t.cos,
            sin: t.sin,
            aabbX1: cx - t.ex,
            aabbY1: cy - t.ey,
            aabbX2: cx + t.ex,
            aabbY2: cy + t.ey,
          };
          const minRatio = t.angleDeg === 0 || t.angleDeg === -90 ? 0.91 : 0.9;
          if (!isObbInsideMask(obb, t.angleDeg, minRatio)) continue;
          if (!overlapsAnyObb(placedObbs, obb, gap)) {
            placedObbs.push(obb);
            stampCoveredGrid(coveredGrid, maskW, maskH, obb);
            placed.push({
              word: item.entry.word,
              normalized: item.entry.normalized,
              count: item.entry.count,
              x: cx,
              y: cy,
              fontSize,
              angle: t.angleDeg,
              color: item.color,
            });
            placedThisWord = true;
            break;
          }
        }

        if (placedThisWord) break;
        theta = nextTheta;
      }

      if (placedThisWord) continue;

      // Search 2: Uncovered interior pockets (fills narrow handles, tips & concave lobes)
      const localOffsets = [
        [0, 0],
        [7, 0],
        [0, 7],
      ] as const;

      let testedPockets = 0;
      for (let k = 0; k < interiorCells.length && testedPockets < 32; k++) {
        const cellIdx = interiorCells[(item.interiorStart + k) % interiorCells.length];
        if (coveredGrid[cellIdx] === 1) continue;

        const ogx = cellIdx % maskW;
        const ogy = Math.floor(cellIdx / maskW);
        const opx = (ogx + 0.5) * CELL_SIZE;
        const opy = (ogy + 0.5) * CELL_SIZE;

        let blocked = false;
        for (let j = 0; j < placedObbs.length; j++) {
          if (pointInObb(opx, opy, placedObbs[j])) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        testedPockets += 1;

        for (let o = 0; o < localOffsets.length && !placedThisWord; o++) {
          const cx = opx + localOffsets[o][0];
          const cy = opy + localOffsets[o][1];

          for (let a = 0; a < trigCache.length; a++) {
            const t = trigCache[a];
            const obb: WordObb = {
              cx,
              cy,
              hw: t.hw,
              hh: t.hh,
              cos: t.cos,
              sin: t.sin,
              aabbX1: cx - t.ex,
              aabbY1: cy - t.ey,
              aabbX2: cx + t.ex,
              aabbY2: cy + t.ey,
            };
            const minRatio = t.angleDeg === 0 || t.angleDeg === -90 ? 0.91 : 0.9;
            if (!isObbInsideMask(obb, t.angleDeg, minRatio)) continue;
            if (!overlapsAnyObb(placedObbs, obb, gap)) {
              placedObbs.push(obb);
              stampCoveredGrid(coveredGrid, maskW, maskH, obb);
              placed.push({
                word: item.entry.word,
                normalized: item.entry.normalized,
                count: item.entry.count,
                x: cx,
                y: cy,
                fontSize,
                angle: t.angleDeg,
                color: item.color,
              });
              placedThisWord = true;
              break;
            }
          }
        }
      }

      if (!placedThisWord) {
        missedCount += 1;
        if (abortOnFail && (i < requiredTopCount || missedCount > maxAllowedMisses)) {
          return null;
        }
      }
    }

    return placed;
  };

  // Global binary search for maximum baseScale while strictly preserving relative sizes
  const maskAreaPx = mask.filledCount * CELL_SIZE * CELL_SIZE;
  const totalUnitArea = prepared.reduce(
    (sum, item) => sum + item.unitW * item.unitH * item.relWeight * item.relWeight,
    0
  );
  const topWord = prepared[0];
  const maxSpan = options.orientation === 'mixed' ? Math.max(bboxPxW, bboxPxH) : bboxPxW;
  const minSpan = Math.min(bboxPxW, bboxPxH);
  const dimCap = Math.min(
    300,
    Math.min(maxSpan / Math.max(0.1, topWord.unitW), minSpan / Math.max(0.1, topWord.unitH))
  );
  const areaCap = Math.sqrt((0.96 * maskAreaPx) / Math.max(0.01, totalUnitArea));

  let lo = 8;
  let hi = Math.max(20, Math.min(dimCap, areaCap * 1.45));

  let bestPlaced: PlacedWord[] | null = null;
  for (let iter = 0; iter < 6; iter++) {
    const mid = (lo + hi) / 2;
    const trial = tryLayout(mid, true);
    if (trial !== null) {
      bestPlaced = trial;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return bestPlaced ?? tryLayout(lo, false) ?? [];
};

/**
 * Computes a tightly cropped SVG viewBox around the placed words (and outline if shown).
 */
export const computeCloudViewBox = (
  placedWords: PlacedWord[],
  mask: ShapeMaskData,
  showOutline: boolean
): CloudViewBox => {
  const ctx = getMeasureContext();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const w of placedWords) {
    const obb = getWordObb(w.word, w.fontSize, w.x, w.y, w.angle, ctx);
    if (obb.aabbX1 < minX) minX = obb.aabbX1;
    if (obb.aabbY1 < minY) minY = obb.aabbY1;
    if (obb.aabbX2 > maxX) maxX = obb.aabbX2;
    if (obb.aabbY2 > maxY) maxY = obb.aabbY2;
  }

  if (showOutline && mask.filledCount > 0) {
    minX = Math.min(minX, mask.minGx * CELL_SIZE);
    minY = Math.min(minY, mask.minGy * CELL_SIZE);
    maxX = Math.max(maxX, (mask.maxGx + 1) * CELL_SIZE);
    maxY = Math.max(maxY, (mask.maxGy + 1) * CELL_SIZE);
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX) || maxX <= minX || maxY <= minY) {
    return { x: 0, y: 0, width: CLOUD_WIDTH, height: CLOUD_HEIGHT };
  }

  const pad = 20;
  const x = Math.max(0, minX - pad);
  const y = Math.max(0, minY - pad);
  const right = Math.min(CLOUD_WIDTH, maxX + pad);
  const bottom = Math.min(CLOUD_HEIGHT, maxY + pad);

  return {
    x,
    y,
    width: Math.max(10, right - x),
    height: Math.max(10, bottom - y),
  };
};

/**
 * Renders the tightly cropped word cloud to an offscreen PNG data URL (1600x1200).
 */
export const exportCloudToPng = (
  placedWords: PlacedWord[],
  mask: ShapeMaskData,
  showOutline: boolean,
  isDark: boolean
): string | null => {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = isDark ? '#0f172a' : '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const vb = computeCloudViewBox(placedWords, mask, showOutline);
  const pad = 32;
  const scale = Math.min((canvas.width - pad * 2) / vb.width, (canvas.height - pad * 2) / vb.height);
  const offsetX = (canvas.width - vb.width * scale) / 2 - vb.x * scale;
  const offsetY = (canvas.height - vb.height * scale) / 2 - vb.y * scale;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  if (showOutline && mask.outlinePaths.length > 0 && typeof Path2D !== 'undefined') {
    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(100, 116, 139, 0.35)';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const d of mask.outlinePaths) {
      ctx.stroke(new Path2D(d));
    }
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const w of placedWords) {
    ctx.save();
    ctx.translate(w.x, w.y);
    if (w.angle !== 0) {
      ctx.rotate((w.angle * Math.PI) / 180);
    }
    ctx.font = `900 ${w.fontSize}px ${CLOUD_FONT_FAMILY}`;
    ctx.fillStyle = w.color;
    ctx.fillText(w.word, 0, 0);
    ctx.restore();
  }

  ctx.restore();
  return canvas.toDataURL('image/png');
};
