import type {
  DatasetPreset,
  DistributionShape,
  HistogramBin,
  RegressionResult,
  StdDevMode,
  StemLeafRow,
  SummaryStats,
} from './types';

export const DATASET_PRESETS: DatasetPreset[] = [
  {
    id: 'studyHours',
    labelKey: 'statsexplorer.preset.studyHours',
    labelDefault: 'Study Hours vs Score',
    valuesA: [1, 2, 2.5, 3, 4, 4.5, 5, 6, 7, 8],
    valuesB: [52, 58, 63, 66, 74, 77, 82, 86, 91, 96],
  },
  {
    id: 'testScores',
    labelKey: 'statsexplorer.preset.testScores',
    labelDefault: 'Test Scores',
    valuesA: [62, 68, 71, 74, 74, 78, 80, 82, 85, 86, 88, 92, 95],
    valuesB: [58, 64, 65, 70, 72, 72, 75, 77, 79, 84, 90, 91, 96],
  },
  {
    id: 'heights',
    labelKey: 'statsexplorer.preset.heights',
    labelDefault: 'Heights (cm)',
    valuesA: [142, 145, 147, 148, 150, 150, 151, 152, 153, 154, 156, 158, 161],
    valuesB: [138, 141, 143, 146, 147, 149, 150, 151, 152, 155, 157, 160, 164],
  },
  {
    id: 'skewedIncome',
    labelKey: 'statsexplorer.preset.skewedIncome',
    labelDefault: 'Skewed Income ($k)',
    valuesA: [32, 35, 38, 40, 42, 42, 45, 48, 52, 55, 65, 85, 145],
    valuesB: [45, 48, 50, 52, 53, 55, 56, 58, 60, 62, 64, 66, 68],
  },
  {
    id: 'withOutlier',
    labelKey: 'statsexplorer.preset.withOutlier',
    labelDefault: 'With Outlier',
    valuesA: [10, 12, 12, 13, 14, 15, 15, 16, 17, 18, 45],
    valuesB: [10, 12, 12, 13, 14, 15, 15, 16, 17, 18, 19],
  },
  {
    id: 'diceSums',
    labelKey: 'statsexplorer.preset.diceSums',
    labelDefault: 'Dice Sums',
    valuesA: [2, 3, 4, 5, 5, 6, 6, 7, 7, 7, 8, 8, 9, 9, 10, 11, 12],
    valuesB: [3, 4, 4, 5, 6, 6, 7, 7, 8, 8, 8, 9, 9, 10, 10, 11],
  },
];

export const parseNumberInput = (raw: string): number[] => {
  const tokens = raw
    .split(/[\s,;\n\t]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const parsed: number[] = [];
  for (const token of tokens) {
    const val = Number(token);
    if (Number.isFinite(val)) {
      parsed.push(Math.round(val * 1000) / 1000);
    }
  }
  return parsed;
};

export const formatStat = (value: number, decimals = 2): string => {
  if (!Number.isFinite(value)) return '—';
  const rounded = Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(decimals).replace(/\.?0+$/, '');
};

const getMedianOfSorted = (arr: readonly number[]): number => {
  const n = arr.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
};

export const computeSummaryStats = (
  values: readonly number[],
  stdDevMode: StdDevMode = 'sample'
): SummaryStats | null => {
  const valid = values.filter((v) => Number.isFinite(v));
  if (valid.length === 0) return null;

  const sorted = [...valid].sort((a, b) => a - b);
  const count = sorted.length;
  const min = sorted[0];
  const max = sorted[count - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  const median = getMedianOfSorted(sorted);

  // Modes (only report if at least one value repeats when count > 1)
  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const f = (freq.get(v) ?? 0) + 1;
    freq.set(v, f);
    if (f > maxFreq) maxFreq = f;
  }
  const modes =
    maxFreq <= 1 && count > 1
      ? []
      : Array.from(freq.entries())
          .filter(([, f]) => f === maxFreq)
          .map(([v]) => v);

  // Tukey hinges / exclusive median split for Q1 & Q3
  let q1 = sorted[0];
  let q3 = sorted[count - 1];
  if (count >= 2) {
    const mid = Math.floor(count / 2);
    const lowerHalf = sorted.slice(0, mid);
    const upperHalf = count % 2 === 0 ? sorted.slice(mid) : sorted.slice(mid + 1);
    q1 = getMedianOfSorted(lowerHalf);
    q3 = getMedianOfSorted(upperHalf);
  }
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outliers = sorted.filter((v) => v < lowerFence || v > upperFence);
  const inliers = sorted.filter((v) => v >= lowerFence && v <= upperFence);
  const whiskerMin = inliers.length > 0 ? inliers[0] : min;
  const whiskerMax = inliers.length > 0 ? inliers[inliers.length - 1] : max;

  const denom = stdDevMode === 'sample' ? Math.max(1, count - 1) : count;
  const sqSum = sorted.reduce((acc, v) => acc + (v - mean) * (v - mean), 0);
  const variance = count === 1 && stdDevMode === 'sample' ? 0 : sqSum / denom;
  const stdDev = Math.sqrt(variance);

  let shape: DistributionShape = 'symmetric';
  if (stdDev > 0 && count >= 3) {
    // Pearson's second skewness coefficient: 3 * (mean - median) / stdDev
    const pearsonSkew = (3 * (mean - median)) / stdDev;
    if (pearsonSkew > 0.45) shape = 'rightSkewed';
    else if (pearsonSkew < -0.45) shape = 'leftSkewed';
  }

  return {
    count,
    sorted,
    min,
    max,
    sum,
    mean,
    median,
    modes,
    range: max - min,
    q1,
    q3,
    iqr,
    lowerFence,
    upperFence,
    outliers,
    whiskerMin,
    whiskerMax,
    variance,
    stdDev,
    shape,
  };
};

export const computeHistogramBins = (
  values: readonly number[],
  binCount: number,
  overrideMin?: number,
  overrideMax?: number
): HistogramBin[] => {
  const valid = values.filter((v) => Number.isFinite(v));
  if (valid.length === 0) return [];
  const count = Math.max(2, Math.min(16, Math.round(binCount)));
  const minVal = overrideMin ?? Math.min(...valid);
  const maxVal = overrideMax ?? Math.max(...valid);

  if (maxVal === minVal) {
    return [
      {
        start: minVal,
        end: maxVal,
        count: valid.length,
        label: formatStat(minVal, 1),
      },
    ];
  }

  const width = (maxVal - minVal) / count;
  const bins: HistogramBin[] = Array.from({ length: count }, (_, i) => {
    const start = minVal + i * width;
    const end = i === count - 1 ? maxVal : minVal + (i + 1) * width;
    return {
      start,
      end,
      count: 0,
      label: `${formatStat(start, 1)}–${formatStat(end, 1)}`,
    };
  });

  for (const v of valid) {
    let idx = Math.floor((v - minVal) / width);
    if (idx >= count) idx = count - 1;
    if (idx < 0) idx = 0;
    bins[idx].count += 1;
  }
  return bins;
};

export const computeStemAndLeaf = (
  values: readonly number[]
): { rows: StemLeafRow[]; leafUnitLabel: string; stemMultiplier: number } => {
  const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (valid.length === 0) {
    return { rows: [], leafUnitLabel: '1', stemMultiplier: 10 };
  }
  const hasDecimals = valid.some((v) => !Number.isInteger(v));
  const span = valid[valid.length - 1] - valid[0];

  let scale = 1; // leaf = ones digit, stem = tens
  let stemMultiplier = 10;
  let leafUnitLabel = '1';

  if (hasDecimals || span <= 10) {
    scale = 10;
    stemMultiplier = 1;
    leafUnitLabel = '0.1';
  } else if (span >= 300) {
    scale = 0.1;
    stemMultiplier = 100;
    leafUnitLabel = '10';
  }

  const grouped = new Map<number, number[]>();
  for (const raw of valid) {
    const scaled = Math.round(raw * scale);
    const stem = scaled < 0 ? Math.ceil(scaled / 10) : Math.floor(scaled / 10);
    const leaf = Math.abs(scaled % 10);
    const list = grouped.get(stem) ?? [];
    list.push(leaf);
    grouped.set(stem, list);
  }

  const stems = Array.from(grouped.keys()).sort((a, b) => a - b);
  const minStem = stems[0];
  const maxStem = stems[stems.length - 1];

  // Fill empty intermediate stems when reasonable (<= 24 rows)
  const rows: StemLeafRow[] = [];
  if (maxStem - minStem <= 24) {
    for (let s = minStem; s <= maxStem; s++) {
      rows.push({
        stem: s,
        leaves: (grouped.get(s) ?? []).sort((a, b) => a - b),
      });
    }
  } else {
    for (const s of stems) {
      rows.push({
        stem: s,
        leaves: (grouped.get(s) ?? []).sort((a, b) => a - b),
      });
    }
  }

  return { rows, leafUnitLabel, stemMultiplier };
};

export const getNiceAxisDomain = (
  a: readonly number[],
  b: readonly number[] = []
): [number, number] => {
  const all = [...a, ...b].filter((v) => Number.isFinite(v));
  if (all.length === 0) return [0, 10];
  const min = Math.min(...all);
  const max = Math.max(...all);
  if (min === max) return [min - 5, max + 5];
  const pad = Math.max(1, (max - min) * 0.08);
  return [Math.floor(min - pad), Math.ceil(max + pad)];
};

/**
 * Computes exact OLS linear regression (y = slope * x + intercept),
 * Pearson correlation r, and coefficient of determination R² on paired (xs[i], ys[i]).
 */
export const computeLinearRegression = (
  xs: readonly number[],
  ys: readonly number[]
): RegressionResult | null => {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return null;

  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    sumX += x;
    sumY += y;
    count++;
  }
  if (count < 2) return null;

  const meanX = sumX / count;
  const meanY = sumY / count;
  let sXX = 0;
  let sYY = 0;
  let sXY = 0;
  for (let i = 0; i < n; i++) {
    const x = xs[i];
    const y = ys[i];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const dx = x - meanX;
    const dy = y - meanY;
    sXX += dx * dx;
    sYY += dy * dy;
    sXY += dx * dy;
  }

  if (sXX === 0) return null;
  const slope = sXY / sXX;
  const intercept = meanY - slope * meanX;
  const r = sYY === 0 ? 0 : sXY / Math.sqrt(sXX * sYY);
  return {
    n: count,
    slope,
    intercept,
    r,
    rSquared: r * r,
  };
};
