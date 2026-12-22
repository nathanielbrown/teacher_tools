export interface Bead {
  id: number;
  row: number;
  col: number;
  nextCol: number;
  progress: number;
  color: string;
  isSettling: boolean;
  settleProgress: number;
}

export interface PegFlash {
  row: number;
  col: number;
  intensity: number;
}

export interface GaltonConfig {
  rows: number;
  probability: number;
  speed: number;
  showCurve: boolean;
  showPascal: boolean;
  isDark: boolean;
}

export interface DistributionStats {
  total: number;
  mean: number;
  stdDev: number;
}

/**
 * Computes the binomial coefficient C(n, k) iteratively without factorial overflow for board sizes.
 */
export const binomialCoefficient = (n: number, k: number): number => {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const effectiveK = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= effectiveK; i += 1) {
    result = (result * (n - effectiveK + i)) / i;
  }
  return Math.round(result);
};

/**
 * Computes P(X = k) for X ~ Binomial(n, p).
 */
export const binomialProbability = (n: number, k: number, p: number): number => {
  if (k < 0 || k > n) return 0;
  const coeff = binomialCoefficient(n, k);
  return coeff * Math.pow(p, k) * Math.pow(1 - p, n - k);
};

/**
 * Returns the full array of binomial probabilities for k = 0..rows.
 */
export const getBinomialDistribution = (rows: number, p: number): number[] => {
  const result: number[] = [];
  for (let k = 0; k <= rows; k += 1) {
    result.push(binomialProbability(rows, k, p));
  }
  return result;
};

/**
 * Builds Pascal's triangle rows from 0 to `rows - 1`.
 */
export const getPascalTriangle = (rows: number): number[][] => {
  const triangle: number[][] = [];
  for (let r = 0; r < rows; r += 1) {
    const rowValues: number[] = [];
    for (let c = 0; c <= r; c += 1) {
      rowValues.push(binomialCoefficient(r, c));
    }
    triangle.push(rowValues);
  }
  return triangle;
};

/**
 * Computes total beads, sample mean, and sample standard deviation from bin counts.
 */
export const calculateDistributionStats = (bins: number[]): DistributionStats => {
  const total = bins.reduce((sum, count) => sum + count, 0);
  if (total === 0) {
    return { total: 0, mean: 0, stdDev: 0 };
  }

  let weightedSum = 0;
  for (let k = 0; k < bins.length; k += 1) {
    weightedSum += k * bins[k];
  }
  const mean = weightedSum / total;

  let squaredDiffSum = 0;
  for (let k = 0; k < bins.length; k += 1) {
    const diff = k - mean;
    squaredDiffSum += bins[k] * diff * diff;
  }
  const stdDev = Math.sqrt(squaredDiffSum / total);

  return { total, mean, stdDev };
};

/**
 * Creates a new bead starting at the top peg (row 0, col 0).
 */
export const createBead = (id: number, probability: number, color: string): Bead => ({
  id,
  row: 0,
  col: 0,
  nextCol: Math.random() < probability ? 1 : 0,
  progress: 0,
  color,
  isSettling: false,
  settleProgress: 0,
});

/**
 * Advances falling beads, peg flashes, and bin totals by `dtSec`.
 */
export const stepGaltonSimulation = (
  beads: Bead[],
  bins: number[],
  flashes: PegFlash[],
  dtSec: number,
  rows: number,
  probability: number,
  speed: number
): { landedCount: number; bounced: boolean } => {
  const clampedDt = Math.min(dtSec, 0.05);
  const rowRate = 1.6 + speed * 0.75;
  const settleRate = 4.5 + speed * 0.6;
  let landedCount = 0;
  let bounced = false;

  for (let i = flashes.length - 1; i >= 0; i -= 1) {
    flashes[i].intensity -= clampedDt * 3.5;
    if (flashes[i].intensity <= 0) {
      flashes.splice(i, 1);
    }
  }

  for (let i = beads.length - 1; i >= 0; i -= 1) {
    const bead = beads[i];
    if (bead.isSettling) {
      bead.settleProgress += clampedDt * settleRate;
      if (bead.settleProgress >= 1) {
        if (bead.col >= 0 && bead.col < bins.length) {
          bins[bead.col] += 1;
        }
        beads.splice(i, 1);
        landedCount += 1;
      }
      continue;
    }

    bead.progress += clampedDt * rowRate;
    while (bead.progress >= 1 && !bead.isSettling) {
      bead.progress -= 1;
      bead.col = bead.nextCol;
      bead.row += 1;
      bounced = true;

      if (bead.row < rows) {
        flashes.push({ row: bead.row, col: bead.col, intensity: 1 });
        bead.nextCol = Math.random() < probability ? bead.col + 1 : bead.col;
      } else {
        bead.isSettling = true;
        bead.settleProgress = 0;
      }
    }
  }

  return { landedCount, bounced };
};

/**
 * Simulates `count` independent Bernoulli trials directly into `bins`.
 */
export const dropInstantBatch = (
  bins: number[],
  count: number,
  rows: number,
  probability: number
): void => {
  for (let i = 0; i < count; i += 1) {
    let rightSteps = 0;
    for (let r = 0; r < rows; r += 1) {
      if (Math.random() < probability) {
        rightSteps += 1;
      }
    }
    if (rightSteps >= 0 && rightSteps < bins.length) {
      bins[rightSteps] += 1;
    }
  }
};

/**
 * Renders pegs, falling beads, histogram bars, and binomial curve onto the 2D canvas.
 * Uses only standard 2D primitives supported by JSDOM test mocks.
 */
export const drawGaltonBoard = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  beads: Bead[],
  bins: number[],
  flashes: PegFlash[],
  config: GaltonConfig
): void => {
  const { rows, probability, showCurve, showPascal, isDark } = config;
  ctx.clearRect(0, 0, width, height);

  const centerX = width / 2;
  const padX = Math.max(24, width * 0.06);
  const padTop = Math.max(22, height * 0.05);
  const padBottom = Math.max(28, height * 0.08);

  const usableW = Math.max(120, width - padX * 2);
  const usableH = Math.max(180, height - padTop - padBottom);

  const funnelHeight = Math.max(20, usableH * 0.07);
  const pegAreaTop = padTop + funnelHeight + 10;
  const pegAreaHeight = usableH * 0.48;
  const binAreaTop = pegAreaTop + pegAreaHeight + 10;
  const binAreaBottom = height - padBottom;
  const binAreaHeight = Math.max(40, binAreaBottom - binAreaTop);

  const colSpacing = usableW / (rows + 1);
  const rowSpacing = pegAreaHeight / Math.max(1, rows);
  const pegRadius = Math.max(3, Math.min(7, colSpacing * 0.14));
  const beadRadius = Math.max(3.5, Math.min(7.5, colSpacing * 0.18));

  const pegColor = isDark ? '#94a3b8' : '#64748b';
  const dividerColor = isDark ? '#334155' : '#cbd5e1';
  const textColor = isDark ? '#f8fafc' : '#0f172a';
  const mutedTextColor = isDark ? '#94a3b8' : '#64748b';
  const barColor = isDark ? '#38bdf8' : '#0ea5e9';
  const barStrokeColor = isDark ? '#7dd3fc' : '#0284c7';
  const curveColor = isDark ? '#fbbf24' : '#f59e0b';
  const flashColor = isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(14, 165, 233, 0.28)';

  // Draw top funnel
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(centerX - Math.min(44, colSpacing * 1.1), padTop);
  ctx.lineTo(centerX - Math.max(10, colSpacing * 0.24), padTop + funnelHeight);
  ctx.moveTo(centerX + Math.min(44, colSpacing * 1.1), padTop);
  ctx.lineTo(centerX + Math.max(10, colSpacing * 0.24), padTop + funnelHeight);
  ctx.stroke();

  const getPegPos = (r: number, c: number) => ({
    x: centerX + (c - r / 2) * colSpacing,
    y: pegAreaTop + r * rowSpacing,
  });

  // Draw peg hit rings
  for (const flash of flashes) {
    const pos = getPegPos(flash.row, flash.col);
    ctx.fillStyle = flashColor;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, pegRadius + 4 * flash.intensity, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw pegs and optional Pascal numbers
  const pascal = showPascal ? getPascalTriangle(rows) : null;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pascalFontSize = Math.max(8, Math.min(11, Math.floor(colSpacing * 0.24)));

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c <= r; c += 1) {
      const pos = getPegPos(r, c);
      ctx.fillStyle = pegColor;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pegRadius, 0, Math.PI * 2);
      ctx.fill();

      if (pascal) {
        ctx.fillStyle = mutedTextColor;
        ctx.font = `700 ${pascalFontSize}px system-ui, sans-serif`;
        ctx.fillText(String(pascal[r][c]), pos.x, pos.y - pegRadius - 7);
      }
    }
  }

  // Draw bin dividers and baseline
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const leftEdge = centerX - ((rows + 1) * colSpacing) / 2;
  const rightEdge = centerX + ((rows + 1) * colSpacing) / 2;
  ctx.moveTo(leftEdge, binAreaBottom);
  ctx.lineTo(rightEdge, binAreaBottom);
  for (let b = 0; b <= rows + 1; b += 1) {
    const divX = leftEdge + b * colSpacing;
    ctx.moveTo(divX, binAreaTop);
    ctx.lineTo(divX, binAreaBottom);
  }
  ctx.stroke();

  // Compute histogram scaling
  const totalBeads = bins.reduce((sum, count) => sum + count, 0);
  const distribution = getBinomialDistribution(rows, probability);
  const maxBinCount = Math.max(1, ...bins);
  const maxExpectedCount = totalBeads > 0 ? totalBeads * Math.max(...distribution) : 0;
  const scaleReference = Math.max(maxBinCount, maxExpectedCount, 1);
  const maxBarHeight = binAreaHeight - 18;

  // Draw histogram bars & bin counts
  const barWidth = Math.max(6, colSpacing * 0.72);
  const countFontSize = Math.max(9, Math.min(12, Math.floor(colSpacing * 0.28)));

  for (let k = 0; k <= rows; k += 1) {
    const count = bins[k] ?? 0;
    const binCenterX = centerX + (k - rows / 2) * colSpacing;
    const barHeight = totalBeads > 0 ? (count / scaleReference) * maxBarHeight : 0;

    if (barHeight > 0) {
      ctx.fillStyle = barColor;
      ctx.fillRect(binCenterX - barWidth / 2, binAreaBottom - barHeight, barWidth, barHeight);
      ctx.strokeStyle = barStrokeColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(binCenterX - barWidth / 2, binAreaBottom - barHeight, barWidth, barHeight);
    }

    // Bin index label below baseline
    ctx.fillStyle = mutedTextColor;
    ctx.font = `700 ${countFontSize}px system-ui, sans-serif`;
    ctx.fillText(String(k), binCenterX, binAreaBottom + 13);

    if (count > 0 && colSpacing >= 18) {
      ctx.fillStyle = textColor;
      ctx.font = `800 ${countFontSize}px system-ui, sans-serif`;
      ctx.fillText(String(count), binCenterX, binAreaBottom - barHeight - 9);
    }
  }

  // Draw theoretical Binomial Distribution curve
  if (showCurve) {
    const maxProb = Math.max(...distribution, 0.001);
    const curvePoints: Array<{ x: number; y: number }> = [];

    for (let k = 0; k <= rows; k += 1) {
      const binCenterX = centerX + (k - rows / 2) * colSpacing;
      const heightRatio =
        totalBeads > 0
          ? (totalBeads * distribution[k]) / scaleReference
          : (distribution[k] / maxProb) * 0.75;
      const y = binAreaBottom - heightRatio * maxBarHeight;
      curvePoints.push({ x: binCenterX, y });
    }

    if (curvePoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = curveColor;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(curvePoints[0].x, curvePoints[0].y);
      for (let i = 1; i < curvePoints.length; i += 1) {
        ctx.lineTo(curvePoints[i].x, curvePoints[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = curveColor;
      for (const pt of curvePoints) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Draw active falling / settling beads
  for (const bead of beads) {
    let bx = centerX;
    let by = pegAreaTop;

    if (bead.isSettling) {
      const binCenterX = centerX + (bead.col - rows / 2) * colSpacing;
      const startY = pegAreaTop + rows * rowSpacing;
      const currentCount = bins[bead.col] ?? 0;
      const targetBarH = totalBeads > 0 ? (currentCount / scaleReference) * maxBarHeight : 0;
      const endY = Math.max(binAreaTop, binAreaBottom - targetBarH);
      bx = binCenterX;
      by = startY + (endY - startY) * bead.settleProgress;
    } else {
      const p0 = getPegPos(bead.row, bead.col);
      const p1 = getPegPos(bead.row + 1, bead.nextCol);
      const t = bead.progress;
      bx = p0.x + (p1.x - p0.x) * t;
      const arcLift = Math.sin(t * Math.PI) * (rowSpacing * 0.28);
      by = p0.y + (p1.y - p0.y) * t - arcLift;
    }

    ctx.fillStyle = bead.color;
    ctx.beginPath();
    ctx.arc(bx, by, beadRadius, 0, Math.PI * 2);
    ctx.fill();
  }
};
