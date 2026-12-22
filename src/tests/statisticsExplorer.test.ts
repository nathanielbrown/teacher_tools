import { describe, expect, it } from 'vitest';
import {
  computeHistogramBins,
  computeLinearRegression,
  computeStemAndLeaf,
  computeSummaryStats,
  parseNumberInput,
} from '../components/tools/math/StatisticsExplorer/statsLogic';

describe('StatisticsExplorer logic', () => {
  it('parses flexible comma, space, and newline number lists', () => {
    expect(parseNumberInput('12, 15  18\n20; abc -3.5')).toEqual([
      12, 15, 18, 20, -3.5,
    ]);
    expect(parseNumberInput('   ')).toEqual([]);
  });

  it('computes mean, median, modes, quartiles, IQR, and Tukey outliers accurately', () => {
    const data = [10, 12, 12, 13, 14, 15, 15, 16, 17, 18, 45];
    const stats = computeSummaryStats(data, 'sample');
    expect(stats).not.toBeNull();
    if (!stats) return;

    expect(stats.count).toBe(11);
    expect(stats.min).toBe(10);
    expect(stats.max).toBe(45);
    expect(stats.range).toBe(35);
    expect(stats.median).toBe(15);
    expect(stats.modes).toEqual([12, 15]);
    expect(stats.q1).toBe(12);
    expect(stats.q3).toBe(17);
    expect(stats.iqr).toBe(5);
    expect(stats.lowerFence).toBe(4.5);
    expect(stats.upperFence).toBe(24.5);
    expect(stats.outliers).toEqual([45]);
    expect(stats.whiskerMin).toBe(10);
    expect(stats.whiskerMax).toBe(18);
    expect(stats.shape).toBe('rightSkewed');

    // Sample std dev > population std dev
    const pop = computeSummaryStats(data, 'population');
    expect(pop).not.toBeNull();
    expect(stats.stdDev).toBeGreaterThan(pop?.stdDev ?? 0);
  });

  it('builds histogram bins covering all data points', () => {
    const data = [2, 4, 6, 8, 10, 12, 14];
    const bins = computeHistogramBins(data, 4);
    expect(bins).toHaveLength(4);
    const total = bins.reduce((sum, b) => sum + b.count, 0);
    expect(total).toBe(data.length);
  });

  it('generates ordered stem-and-leaf rows', () => {
    const { rows } = computeStemAndLeaf([62, 68, 74, 74, 85, 92]);
    expect(rows.map((r) => r.stem)).toEqual([6, 7, 8, 9]);
    expect(rows[0].leaves).toEqual([2, 8]);
    expect(rows[1].leaves).toEqual([4, 4]);
    expect(rows[2].leaves).toEqual([5]);
    expect(rows[3].leaves).toEqual([2]);
  });

  it('computes exact linear regression slope, intercept, r, and R²', () => {
    const reg = computeLinearRegression([1, 2, 3, 4], [3, 5, 7, 9]);
    expect(reg).not.toBeNull();
    if (!reg) return;
    expect(reg.slope).toBeCloseTo(2, 5);
    expect(reg.intercept).toBeCloseTo(1, 5);
    expect(reg.r).toBeCloseTo(1, 5);
    expect(reg.rSquared).toBeCloseTo(1, 5);
  });
});
