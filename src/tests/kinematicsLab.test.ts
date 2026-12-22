import { describe, expect, it } from 'vitest';
import {
  buildSuvatSeries,
  isTargetHit,
  sampleProjectileAt,
  sampleSuvatAt,
  solveProjectile,
} from '../components/tools/science/KinematicsLab/physics';

describe('KinematicsLab physics', () => {
  it('solves exact projectile range, height, and flight time on Earth', () => {
    const sol = solveProjectile({
      speed: 20,
      angleDeg: 45,
      height: 0,
      gravityId: 'earth',
    });
    // R = v^2 / g = 400 / 9.81
    expect(sol.range).toBeCloseTo(400 / 9.81, 2);
    // H = v^2 sin^2(45) / (2g) = 200 / (2 * 9.81)
    expect(sol.maxHeight).toBeCloseTo(200 / (2 * 9.81), 2);
    expect(sol.flightTime).toBeCloseTo((2 * 20 * Math.SQRT1_2) / 9.81, 2);

    // At peak time, vy = 0
    const apex = sampleProjectileAt(
      { speed: 20, angleDeg: 45, height: 0, gravityId: 'earth' },
      sol.peakTime
    );
    expect(apex.vy).toBeCloseTo(0, 3);
    expect(apex.y).toBeCloseTo(sol.maxHeight, 3);
  });

  it('gives longer range on Moon than Earth for the same launch', () => {
    const earth = solveProjectile({
      speed: 15,
      angleDeg: 40,
      height: 0,
      gravityId: 'earth',
    });
    const moon = solveProjectile({
      speed: 15,
      angleDeg: 40,
      height: 0,
      gravityId: 'moon',
    });
    expect(moon.range).toBeGreaterThan(earth.range * 5);
    expect(moon.maxHeight).toBeGreaterThan(earth.maxHeight * 5);
  });

  it('handles elevated launches and target hit tolerance', () => {
    const elevated = solveProjectile({
      speed: 20,
      angleDeg: 30,
      height: 10,
      gravityId: 'earth',
    });
    const flat = solveProjectile({
      speed: 20,
      angleDeg: 30,
      height: 0,
      gravityId: 'earth',
    });
    expect(elevated.flightTime).toBeGreaterThan(flat.flightTime);
    expect(elevated.range).toBeGreaterThan(flat.range);
    expect(isTargetHit(40, 42, 3.5)).toBe(true);
    expect(isTargetHit(40, 45, 3.5)).toBe(false);
  });

  it('computes exact 1D SUVAT equations', () => {
    const sample = sampleSuvatAt({ u: 4, a: 2, duration: 6 }, 5);
    // s = 4*5 + 0.5*2*25 = 45, v = 4 + 2*5 = 14
    expect(sample.s).toBeCloseTo(45, 5);
    expect(sample.v).toBeCloseTo(14, 5);
    expect(sample.a).toBe(2);

    const series = buildSuvatSeries({ u: 0, a: 3, duration: 4 }, 20);
    expect(series).toHaveLength(21);
    expect(series[20].s).toBeCloseTo(24, 5);
  });
});
