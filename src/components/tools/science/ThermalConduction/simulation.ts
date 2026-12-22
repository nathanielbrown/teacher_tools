export type ThermalMaterialId = 'copper' | 'glass' | 'wood';
export type ThermalShapeId = 'square' | 'rod' | 'circle' | 'lshape' | 'ring';

export interface ThermalMaterialPreset {
  id: ThermalMaterialId;
  conductivity: number;
  accent: string;
}

export interface ThermalParticle {
  r: number;
  c: number;
  energy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface ThermalBlock {
  id: number;
  shape: ThermalShapeId;
  material: ThermalMaterialId;
  conductivity: number;
  initialTemp: number;
  rows: number;
  cols: number;
  x: number;
  y: number;
  particles: ThermalParticle[];
}

export interface HeatFlowArrow {
  x: number;
  y: number;
  angleRad: number;
  strength: number;
}

export interface ThermalStepResult {
  isTouching: boolean;
  heatFlux: number;
  arrows: HeatFlowArrow[];
}

export const MATERIAL_PRESETS: Record<ThermalMaterialId, ThermalMaterialPreset> = {
  copper: { id: 'copper', conductivity: 0.22, accent: '#f59e0b' },
  glass: { id: 'glass', conductivity: 0.08, accent: '#38bdf8' },
  wood: { id: 'wood', conductivity: 0.02, accent: '#b45309' },
};

const CANVAS_MARGIN = 16;
const TOP_LABEL_OFFSET = 26;

/** Returns lattice dimensions and occupied (r, c) coordinates for each supported shape. */
export const getShapeCells = (
  shape: ThermalShapeId
): { rows: number; cols: number; cells: Array<{ r: number; c: number }> } => {
  const cells: Array<{ r: number; c: number }> = [];

  if (shape === 'rod') {
    const rows = 3;
    const cols = 10;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cells.push({ r, c });
      }
    }
    return { rows, cols, cells };
  }

  if (shape === 'circle') {
    const rows = 7;
    const cols = 7;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dr = r - 3;
        const dc = c - 3;
        if (dr * dr + dc * dc <= 10.5) {
          cells.push({ r, c });
        }
      }
    }
    return { rows, cols, cells };
  }

  if (shape === 'lshape') {
    const rows = 7;
    const cols = 7;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c < 3 || r >= 4) {
          cells.push({ r, c });
        }
      }
    }
    return { rows, cols, cells };
  }

  if (shape === 'ring') {
    const rows = 7;
    const cols = 7;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r < 2 || r > 4 || c < 2 || c > 4) {
          cells.push({ r, c });
        }
      }
    }
    return { rows, cols, cells };
  }

  // Default: 6x6 solid square
  const rows = 6;
  const cols = 6;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push({ r, c });
    }
  }
  return { rows, cols, cells };
};

/** Computes responsive particle spacing so multiple items fit cleanly on mobile and desktop. */
export const getResponsiveSpacing = (width: number, height: number): number =>
  Math.max(12, Math.min(24, Math.floor(Math.min(width / 22, height / 13))));

/** Creates a single conductive item of any shape, material, and starting temperature. */
export const createThermalItem = (
  id: number,
  shape: ThermalShapeId,
  material: ThermalMaterialId,
  temperature: number,
  x: number,
  y: number
): ThermalBlock => {
  const { rows, cols, cells } = getShapeCells(shape);
  return {
    id,
    shape,
    material,
    conductivity: MATERIAL_PRESETS[material].conductivity,
    initialTemp: temperature,
    rows,
    cols,
    x,
    y,
    particles: cells.map(({ r, c }) => ({
      r,
      c,
      energy: temperature,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    })),
  };
};

/** Creates the default two-block Hot & Cold experiment positioned inside the canvas. */
export const createInitialBlocks = (width: number, height: number): ThermalBlock[] => {
  const spacing = getResponsiveSpacing(width, height);
  const { rows, cols } = getShapeCells('square');
  const blockW = cols * spacing;
  const blockH = rows * spacing;
  const gap = Math.max(28, Math.min(110, width - blockW * 2 - CANVAS_MARGIN * 4));
  const totalW = blockW * 2 + gap;
  const startX = Math.max(CANVAS_MARGIN, Math.floor((width - totalW) / 2));
  const startY = Math.max(CANVAS_MARGIN + TOP_LABEL_OFFSET, Math.floor((height - blockH) / 2));

  return [
    createThermalItem(1, 'square', 'copper', 100, startX, startY),
    createThermalItem(
      2,
      'square',
      'copper',
      5,
      Math.min(width - blockW - CANVAS_MARGIN, startX + blockW + gap),
      startY
    ),
  ];
};

const clampBounds = (
  x: number,
  y: number,
  cols: number,
  rows: number,
  width: number,
  height: number,
  spacing: number
): { x: number; y: number } => {
  const bw = cols * spacing;
  const bh = rows * spacing;
  const maxX = Math.max(CANVAS_MARGIN, width - bw - CANVAS_MARGIN);
  const maxY = Math.max(CANVAS_MARGIN + TOP_LABEL_OFFSET, height - bh - CANVAS_MARGIN);
  return {
    x: Math.max(CANVAS_MARGIN, Math.min(maxX, x)),
    y: Math.max(CANVAS_MARGIN + TOP_LABEL_OFFSET, Math.min(maxY, y)),
  };
};

/** Checks whether placing `moving` at `(testX, testY)` overlaps any particle of `others`. */
export const hasParticleOverlap = (
  moving: ThermalBlock,
  testX: number,
  testY: number,
  others: ThermalBlock[],
  spacing: number
): boolean => {
  const minDistSq = (spacing * 0.88) * (spacing * 0.88);
  for (const other of others) {
    if (other.id === moving.id) continue;
    const mw = moving.cols * spacing;
    const mh = moving.rows * spacing;
    const ow = other.cols * spacing;
    const oh = other.rows * spacing;

    if (
      testX + mw <= other.x ||
      other.x + ow <= testX ||
      testY + mh <= other.y ||
      other.y + oh <= testY
    ) {
      continue;
    }

    for (const p1 of moving.particles) {
      const p1x = testX + p1.c * spacing + spacing / 2;
      const p1y = testY + p1.r * spacing + spacing / 2;
      for (const p2 of other.particles) {
        const p2x = other.x + p2.c * spacing + spacing / 2;
        const p2y = other.y + p2.r * spacing + spacing / 2;
        const dx = p1x - p2x;
        const dy = p1y - p2y;
        if (dx * dx + dy * dy < minDistSq) {
          return true;
        }
      }
    }
  }
  return false;
};

/** Finds an open canvas position for a newly added shape. */
export const findSpawnPosition = (
  shape: ThermalShapeId,
  existingBlocks: ThermalBlock[],
  width: number,
  height: number,
  spacing: number
): { x: number; y: number } => {
  const { rows, cols } = getShapeCells(shape);
  const probe = createThermalItem(-1, shape, 'copper', 50, 0, 0);
  const bw = cols * spacing;
  const bh = rows * spacing;
  const minX = CANVAS_MARGIN;
  const minY = CANVAS_MARGIN + TOP_LABEL_OFFSET;
  const maxX = Math.max(minX, width - bw - CANVAS_MARGIN);
  const maxY = Math.max(minY, height - bh - CANVAS_MARGIN);

  const centerX = Math.floor((minX + maxX) / 2);
  const centerY = Math.floor((minY + maxY) / 2);
  const candidates: Array<{ x: number; y: number }> = [{ x: centerX, y: centerY }];

  const step = Math.max(20, Math.floor(spacing * 1.5));
  for (let y = minY; y <= maxY; y += step) {
    for (let x = minX; x <= maxX; x += step) {
      candidates.push({ x, y });
    }
  }

  for (const cand of candidates) {
    const clamped = clampBounds(cand.x, cand.y, cols, rows, width, height, spacing);
    if (!hasParticleOverlap(probe, clamped.x, clamped.y, existingBlocks, spacing)) {
      return clamped;
    }
  }

  return clampBounds(centerX, centerY, cols, rows, width, height, spacing);
};

/** Keeps existing items inside the canvas when the viewport resizes. */
export const clampBlocksToCanvas = (
  blocks: ThermalBlock[],
  width: number,
  height: number,
  spacing: number
): ThermalBlock[] =>
  blocks.map((block) => {
    const clamped = clampBounds(block.x, block.y, block.cols, block.rows, width, height, spacing);
    return { ...block, x: clamped.x, y: clamped.y };
  });

/** Returns the topmost block whose occupied cells contain pointer `(mx, my)`. */
export const hitTestBlock = (
  blocks: ThermalBlock[],
  mx: number,
  my: number,
  spacing: number
): ThermalBlock | null => {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i];
    for (const p of block.particles) {
      const cx = block.x + p.c * spacing;
      const cy = block.y + p.r * spacing;
      if (mx >= cx - 5 && mx <= cx + spacing + 5 && my >= cy - 5 && my <= cy + spacing + 5) {
        return block;
      }
    }
  }
  return null;
};

/** Moves a dragged shape smoothly up to edge contact without overlapping other shapes. */
export const moveBlockWithoutOverlap = (
  movingId: number,
  prevX: number,
  prevY: number,
  rawTargetX: number,
  rawTargetY: number,
  blocks: ThermalBlock[],
  width: number,
  height: number,
  spacing: number
): { x: number; y: number } => {
  const moving = blocks.find((b) => b.id === movingId);
  if (!moving) return { x: rawTargetX, y: rawTargetY };

  const target = clampBounds(
    rawTargetX,
    rawTargetY,
    moving.cols,
    moving.rows,
    width,
    height,
    spacing
  );
  if (!hasParticleOverlap(moving, target.x, target.y, blocks, spacing)) {
    return target;
  }

  // Slide along X or Y independently so shapes glide cleanly along edges
  const slideX = clampBounds(target.x, prevY, moving.cols, moving.rows, width, height, spacing);
  if (!hasParticleOverlap(moving, slideX.x, slideX.y, blocks, spacing)) {
    return slideX;
  }

  const slideY = clampBounds(prevX, target.y, moving.cols, moving.rows, width, height, spacing);
  if (!hasParticleOverlap(moving, slideY.x, slideY.y, blocks, spacing)) {
    return slideY;
  }

  // Binary search along prev -> target to stop flush against contact edge
  let low = 0;
  let high = 1;
  let bestX = prevX;
  let bestY = prevY;
  for (let step = 0; step < 6; step++) {
    const mid = (low + high) / 2;
    const testX = prevX + (target.x - prevX) * mid;
    const testY = prevY + (target.y - prevY) * mid;
    if (!hasParticleOverlap(moving, testX, testY, blocks, spacing)) {
      bestX = testX;
      bestY = testY;
      low = mid;
    } else {
      high = mid;
    }
  }

  return clampBounds(bestX, bestY, moving.cols, moving.rows, width, height, spacing);
};

/** Lines up all items touching edge-to-edge in the center so heat conducts across the chain. */
export const touchBlocksTogether = (
  blocks: ThermalBlock[],
  width: number,
  height: number,
  spacing: number
): ThermalBlock[] => {
  if (blocks.length === 0) return blocks;

  const totalW = blocks.reduce((sum, b) => sum + b.cols * spacing, 0);
  const maxH = Math.max(...blocks.map((b) => b.rows * spacing));
  const maxRowWidth = Math.max(200, width - CANVAS_MARGIN * 2);

  if (totalW <= maxRowWidth) {
    let cursorX = Math.max(CANVAS_MARGIN, Math.floor((width - totalW) / 2));
    const centerY = Math.max(CANVAS_MARGIN + TOP_LABEL_OFFSET, Math.floor((height - maxH) / 2));
    return blocks.map((b) => {
      const y = Math.floor(centerY + (maxH - b.rows * spacing) / 2);
      const placed = { ...b, x: cursorX, y };
      cursorX += b.cols * spacing;
      return placed;
    });
  }

  // Multi-row flush packing for 4+ wide items on narrow screens
  const positioned: ThermalBlock[] = [];
  let cursorX = CANVAS_MARGIN;
  let cursorY = CANVAS_MARGIN + TOP_LABEL_OFFSET;
  let rowH = 0;

  for (const b of blocks) {
    const bw = b.cols * spacing;
    const bh = b.rows * spacing;
    if (cursorX > CANVAS_MARGIN && cursorX + bw > width - CANVAS_MARGIN) {
      cursorX = CANVAS_MARGIN;
      cursorY += rowH;
      rowH = 0;
    }
    const clamped = clampBounds(cursorX, cursorY, b.cols, b.rows, width, height, spacing);
    positioned.push({ ...b, x: clamped.x, y: clamped.y });
    cursorX += bw;
    rowH = Math.max(rowH, bh);
  }
  return positioned;
};

/** Spreads all items out across the canvas with space between them. */
export const separateBlocks = (
  blocks: ThermalBlock[],
  width: number,
  height: number,
  spacing: number
): ThermalBlock[] => {
  if (blocks.length === 0) return blocks;
  const colsCount = blocks.length <= 2 ? blocks.length : Math.ceil(Math.sqrt(blocks.length));
  const rowsCount = Math.ceil(blocks.length / colsCount);
  const availW = Math.max(120, width - CANVAS_MARGIN * 2);
  const availH = Math.max(120, height - CANVAS_MARGIN * 2 - TOP_LABEL_OFFSET);
  const cellW = availW / colsCount;
  const cellH = availH / rowsCount;

  return blocks.map((b, idx) => {
    const r = Math.floor(idx / colsCount);
    const c = idx % colsCount;
    const rawX = CANVAS_MARGIN + c * cellW + (cellW - b.cols * spacing) / 2;
    const rawY = CANVAS_MARGIN + TOP_LABEL_OFFSET + r * cellH + (cellH - b.rows * spacing) / 2;
    const clamped = clampBounds(rawX, rawY, b.cols, b.rows, width, height, spacing);
    return { ...b, x: clamped.x, y: clamped.y };
  });
};

/** Returns true if any pair of blocks has particles within contact conduction range. */
export const areBlocksTouching = (blocks: ThermalBlock[], spacing: number): boolean => {
  if (blocks.length < 2) return false;
  const contactDistSq = (spacing * 1.55) * (spacing * 1.55);

  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const b1 = blocks[i];
      const b2 = blocks[j];
      const gapX = Math.max(
        0,
        Math.max(b1.x - (b2.x + b2.cols * spacing), b2.x - (b1.x + b1.cols * spacing))
      );
      const gapY = Math.max(
        0,
        Math.max(b1.y - (b2.y + b2.rows * spacing), b2.y - (b1.y + b1.rows * spacing))
      );
      if (gapX > spacing * 0.7 || gapY > spacing * 0.7) continue;

      for (const p1 of b1.particles) {
        const p1x = b1.x + p1.c * spacing + spacing / 2;
        const p1y = b1.y + p1.r * spacing + spacing / 2;
        for (const p2 of b2.particles) {
          const p2x = b2.x + p2.c * spacing + spacing / 2;
          const p2y = b2.y + p2.r * spacing + spacing / 2;
          const dx = p1x - p2x;
          const dy = p1y - p2y;
          if (dx * dx + dy * dy <= contactDistSq) {
            return true;
          }
        }
      }
    }
  }
  return false;
};

/** Computes average temperature (°C) of all particles in an item. */
export const getAvgEnergy = (block: ThermalBlock): number => {
  if (block.particles.length === 0) return 0;
  return block.particles.reduce((acc, p) => acc + p.energy, 0) / block.particles.length;
};

/** Maps 0–100 °C to a blue -> cyan -> amber -> red thermal gradient. */
export const getHeatColor = (energy: number): string => {
  const t = Math.max(0, Math.min(1, energy / 100));
  if (t < 0.35) {
    const k = t / 0.35;
    const r = Math.round(59 + (34 - 59) * k);
    const g = Math.round(130 + (211 - 130) * k);
    const b = Math.round(246 + (238 - 246) * k);
    return `rgb(${r}, ${g}, ${b})`;
  }
  if (t < 0.68) {
    const k = (t - 0.35) / 0.33;
    const r = Math.round(34 + (245 - 34) * k);
    const g = Math.round(211 + (158 - 211) * k);
    const b = Math.round(238 + (11 - 238) * k);
    return `rgb(${r}, ${g}, ${b})`;
  }
  const k = (t - 0.68) / 0.32;
  const r = Math.round(245 + (239 - 245) * k);
  const g = Math.round(158 + (68 - 158) * k);
  const b = Math.round(11 + (68 - 11) * k);
  return `rgb(${r}, ${g}, ${b})`;
};

/**
 * Advances shape-aware 4-neighbor internal conduction, multi-item contact conduction, and thermal wiggle.
 */
export const stepThermalSimulation = (
  blocks: ThermalBlock[],
  deltaMs: number,
  spacing: number,
  isPlaying: boolean
): ThermalStepResult => {
  const clampedMs = Math.min(Math.max(deltaMs, 0), 50);
  const dt = clampedMs / 16.667;
  const arrows: HeatFlowArrow[] = [];
  let heatFlux = 0;
  let anyContact = false;

  if (isPlaying) {
    const deltas = blocks.map((b) => new Float64Array(b.particles.length));

    // 1. Shape-aware internal 4-neighbor lattice conduction
    blocks.forEach((block, bIdx) => {
      const { rows, cols, particles, conductivity } = block;
      const kInternal = conductivity * 0.45 * dt;
      const dArr = deltas[bIdx];
      const cellIndex = new Int16Array(rows * cols).fill(-1);
      particles.forEach((p, idx) => {
        cellIndex[p.r * cols + p.c] = idx;
      });

      for (let idx = 0; idx < particles.length; idx++) {
        const p = particles[idx];
        if (p.c + 1 < cols) {
          const rightIdx = cellIndex[p.r * cols + (p.c + 1)];
          if (rightIdx !== -1) {
            const flow = (p.energy - particles[rightIdx].energy) * kInternal;
            dArr[idx] -= flow;
            dArr[rightIdx] += flow;
          }
        }
        if (p.r + 1 < rows) {
          const downIdx = cellIndex[(p.r + 1) * cols + p.c];
          if (downIdx !== -1) {
            const flow = (p.energy - particles[downIdx].energy) * kInternal;
            dArr[idx] -= flow;
            dArr[downIdx] += flow;
          }
        }
      }
    });

    // 2. Multi-item cross-block contact conduction
    const maxContactDistSq = (spacing * 1.55) * (spacing * 1.55);
    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        const b1 = blocks[i];
        const b2 = blocks[j];
        const b1w = b1.cols * spacing;
        const b1h = b1.rows * spacing;
        const b2w = b2.cols * spacing;
        const b2h = b2.rows * spacing;

        const gapX = Math.max(0, Math.max(b1.x - (b2.x + b2w), b2.x - (b1.x + b1w)));
        const gapY = Math.max(0, Math.max(b1.y - (b2.y + b2h), b2.y - (b1.y + b1h)));
        if (gapX > spacing * 0.7 || gapY > spacing * 0.7) continue;

        const kContact = Math.min(b1.conductivity, b2.conductivity) * 0.55 * dt;
        let pairNetFlow = 0;
        let pairAbsFlow = 0;
        let contactCount = 0;
        let contactXSum = 0;
        let contactYSum = 0;

        for (let idx1 = 0; idx1 < b1.particles.length; idx1++) {
          const p1 = b1.particles[idx1];
          const p1x = b1.x + p1.c * spacing + spacing / 2;
          const p1y = b1.y + p1.r * spacing + spacing / 2;

          for (let idx2 = 0; idx2 < b2.particles.length; idx2++) {
            const p2 = b2.particles[idx2];
            const p2x = b2.x + p2.c * spacing + spacing / 2;
            const p2y = b2.y + p2.r * spacing + spacing / 2;
            const dx = p1x - p2x;
            const dy = p1y - p2y;

            if (dx * dx + dy * dy <= maxContactDistSq) {
              anyContact = true;
              const flow = (p1.energy - p2.energy) * kContact;
              deltas[i][idx1] -= flow;
              deltas[j][idx2] += flow;
              pairNetFlow += flow;
              pairAbsFlow += Math.abs(flow);
              contactCount += 1;
              contactXSum += (p1x + p2x) / 2;
              contactYSum += (p1y + p2y) / 2;
            }
          }
        }

        if (contactCount > 0 && pairAbsFlow > 0.015) {
          heatFlux += pairAbsFlow;
          const c1x = b1.x + b1w / 2;
          const c1y = b1.y + b1h / 2;
          const c2x = b2.x + b2w / 2;
          const c2y = b2.y + b2h / 2;
          const angleRad =
            pairNetFlow >= 0
              ? Math.atan2(c2y - c1y, c2x - c1x)
              : Math.atan2(c1y - c2y, c1x - c2x);
          arrows.push({
            x: contactXSum / contactCount,
            y: contactYSum / contactCount,
            angleRad,
            strength: pairAbsFlow,
          });
        }
      }
    }

    // Apply conserved thermal energy deltas
    blocks.forEach((block, bIdx) => {
      const dArr = deltas[bIdx];
      block.particles.forEach((p, idx) => {
        p.energy = Math.max(0, Math.min(120, p.energy + dArr[idx]));
      });
    });

    // 3. Spring thermal vibration
    const kSpring = 0.22;
    const damp = Math.pow(0.84, dt);
    for (const block of blocks) {
      for (const p of block.particles) {
        const ax = -kSpring * p.x;
        const ay = -kSpring * p.y;
        const wiggle = (p.energy / 100) * 3.1;
        p.vx = (p.vx + ax * dt + (Math.random() - 0.5) * wiggle) * damp;
        p.vy = (p.vy + ay * dt + (Math.random() - 0.5) * wiggle) * damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  } else {
    anyContact = areBlocksTouching(blocks, spacing);
  }

  return {
    isTouching: anyContact,
    heatFlux,
    arrows,
  };
};

/** Draws all thermal items with shape silhouettes, vibrating atoms, selection highlight, and heat arrows. */
export const drawThermalCanvas = (
  ctx: CanvasRenderingContext2D,
  blocks: ThermalBlock[],
  width: number,
  height: number,
  spacing: number,
  selectedId: number | null,
  showHeatArrows: boolean,
  stepResult: ThermalStepResult,
  timeSec: number,
  materialLabels: Record<ThermalMaterialId, string>
): void => {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  const particleRadius = Math.max(4, spacing * 0.32);

  for (const block of blocks) {
    const isSelected = block.id === selectedId;
    const occupied = new Set(block.particles.map((p) => `${p.r},${p.c}`));

    // Per-cell silhouette backing
    ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255, 255, 255, 0.05)';
    for (const p of block.particles) {
      ctx.fillRect(block.x + p.c * spacing, block.y + p.r * spacing, spacing, spacing);
    }

    // Exposed outer perimeter outline matching the exact shape
    ctx.strokeStyle = isSelected ? '#38bdf8' : 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.beginPath();
    for (const p of block.particles) {
      const cx = block.x + p.c * spacing;
      const cy = block.y + p.r * spacing;
      if (!occupied.has(`${p.r - 1},${p.c}`)) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + spacing, cy);
      }
      if (!occupied.has(`${p.r + 1},${p.c}`)) {
        ctx.moveTo(cx, cy + spacing);
        ctx.lineTo(cx + spacing, cy + spacing);
      }
      if (!occupied.has(`${p.r},${p.c - 1}`)) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + spacing);
      }
      if (!occupied.has(`${p.r},${p.c + 1}`)) {
        ctx.moveTo(cx + spacing, cy);
        ctx.lineTo(cx + spacing, cy + spacing);
      }
    }
    ctx.stroke();

    // Vibrating particles
    for (const p of block.particles) {
      const px = block.x + p.c * spacing + spacing / 2 + p.x;
      const py = block.y + p.r * spacing + spacing / 2 + p.y;

      ctx.beginPath();
      ctx.arc(px, py, particleRadius, 0, Math.PI * 2);
      ctx.fillStyle = getHeatColor(p.energy);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(
        px - particleRadius * 0.28,
        py - particleRadius * 0.28,
        particleRadius * 0.28,
        0,
        Math.PI * 2
      );
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.fill();
    }

    // Label above block
    const avg = Math.round(getAvgEnergy(block));
    const matLabel = materialLabels[block.material] ?? block.material;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isSelected ? '#7dd3fc' : '#e2e8f0';
    ctx.fillText(
      `${matLabel} • ${avg}°C`,
      block.x + (block.cols * spacing) / 2,
      Math.max(14, block.y - 8)
    );
  }

  // Animated heat-flow chevrons at every active contact boundary
  if (showHeatArrows && stepResult.arrows.length > 0) {
    const pulse = (timeSec * 2.2) % 1;
    for (const arrow of stepResult.arrows) {
      ctx.save();
      ctx.translate(arrow.x, arrow.y);
      ctx.rotate(arrow.angleRad);
      for (let k = -1; k <= 1; k++) {
        const xOffset = (k + pulse - 0.5) * 14;
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(xOffset - 6, -8);
        ctx.lineTo(xOffset + 4, 0);
        ctx.lineTo(xOffset - 6, 8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
};
