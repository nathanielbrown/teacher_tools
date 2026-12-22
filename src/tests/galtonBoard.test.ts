import { describe, it, expect } from 'vitest';
import {
  PegFlash,
  binomialCoefficient,
  binomialProbability,
  getBinomialDistribution,
  getPascalTriangle,
  calculateDistributionStats,
  createBead,
  stepGaltonSimulation,
} from '../components/tools/math/GaltonBoard/simulation';

describe('GaltonBoard math & simulation', () => {
  it('computes binomial coefficients and Pascal triangle rows accurately', () => {
    expect(binomialCoefficient(5, 2)).toBe(10);
    expect(binomialCoefficient(8, 4)).toBe(70);
    expect(getPascalTriangle(4)).toEqual([[1], [1, 1], [1, 2, 1], [1, 3, 3, 1]]);
  });

  it('computes normalized binomial distribution with symmetry at p=0.5 and skew at p=0.7', () => {
    const sym = getBinomialDistribution(6, 0.5);
    const sumSym = sym.reduce((a, b) => a + b, 0);
    expect(sumSym).toBeCloseTo(1, 6);
    expect(sym[0]).toBeCloseTo(sym[6], 6);
    expect(sym[3]).toBeGreaterThan(sym[1]);

    const skewed = getBinomialDistribution(6, 0.7);
    expect(skewed.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(skewed[5]).toBeGreaterThan(skewed[1]);
    expect(binomialProbability(4, 2, 0.5)).toBeCloseTo(0.375, 6);
  });

  it('computes sample mean and standard deviation from bins', () => {
    expect(calculateDistributionStats([0, 0, 0])).toEqual({ total: 0, mean: 0, stdDev: 0 });
    const stats = calculateDistributionStats([1, 2, 1]);
    expect(stats.total).toBe(4);
    expect(stats.mean).toBeCloseTo(1, 6);
    expect(stats.stdDev).toBeCloseTo(Math.SQRT1_2, 6);
  });

  it('advances a bead through all rows into a valid bin', () => {
    const rows = 4;
    const bins = Array.from({ length: rows + 1 }, () => 0);
    const beads = [createBead(1, 0.5, '#0ea5e9')];
    const flashes: PegFlash[] = [];

    let steps = 0;
    while (beads.length > 0 && steps < 200) {
      stepGaltonSimulation(beads, bins, flashes, 0.04, rows, 0.5, 5);
      steps += 1;
    }

    expect(beads.length).toBe(0);
    expect(bins.reduce((a, b) => a + b, 0)).toBe(1);
  });
});
