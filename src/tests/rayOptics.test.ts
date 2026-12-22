import { describe, expect, it } from 'vitest';
import {
  solveOpticalBench,
  solveSnell,
} from '../components/tools/science/RayOptics/opticsLogic';

describe('RayOptics physics', () => {
  it('solves convex lens real inverted, virtual upright, and infinity cases', () => {
    // Beyond 2F: real, inverted, diminished
    const real = solveOpticalBench({
      element: 'convexLens',
      objectDistance: 30,
      objectHeight: 8,
      focalMagnitude: 10,
    });
    expect(real.imageDistance).toBeCloseTo(15, 3);
    expect(real.magnification).toBeCloseTo(-0.5, 3);
    expect(real.nature).toBe('real');
    expect(real.orientation).toBe('inverted');
    expect(real.sizeKind).toBe('diminished');

    // Inside F: virtual, upright, magnified
    const virt = solveOpticalBench({
      element: 'convexLens',
      objectDistance: 5,
      objectHeight: 8,
      focalMagnitude: 10,
    });
    expect(virt.imageDistance).toBeCloseTo(-10, 3);
    expect(virt.magnification).toBeCloseTo(2, 3);
    expect(virt.nature).toBe('virtual');
    expect(virt.orientation).toBe('upright');
    expect(virt.sizeKind).toBe('magnified');

    // At F: image at infinity
    const inf = solveOpticalBench({
      element: 'convexLens',
      objectDistance: 10,
      objectHeight: 8,
      focalMagnitude: 10,
    });
    expect(inf.nature).toBe('atInfinity');
  });

  it('solves concave lens, mirrors, and plane mirror accurately', () => {
    const concaveLens = solveOpticalBench({
      element: 'concaveLens',
      objectDistance: 20,
      objectHeight: 6,
      focalMagnitude: 10,
    });
    expect(concaveLens.nature).toBe('virtual');
    expect(concaveLens.orientation).toBe('upright');
    expect(concaveLens.sizeKind).toBe('diminished');
    expect(concaveLens.imageDistance).toBeCloseTo(-20 / 3, 2);

    const concaveMirror = solveOpticalBench({
      element: 'concaveMirror',
      objectDistance: 20,
      objectHeight: 6,
      focalMagnitude: 10,
    });
    // At 2F -> real, inverted, same size, imageX = -20 (left of mirror)
    expect(concaveMirror.nature).toBe('real');
    expect(concaveMirror.sizeKind).toBe('sameSize');
    expect(concaveMirror.imageX).toBeCloseTo(-20, 2);

    const plane = solveOpticalBench({
      element: 'planeMirror',
      objectDistance: 18,
      objectHeight: 7,
      focalMagnitude: 10,
    });
    expect(plane.nature).toBe('virtual');
    expect(plane.imageX).toBe(18);
    expect(plane.magnification).toBe(1);
  });

  it('solves Snell’s law refraction and detects Total Internal Reflection', () => {
    // Air -> Glass at 30°
    const refr = solveSnell({ angleDeg: 30, n1: 1.0, n2: 1.52 });
    expect(refr.isTir).toBe(false);
    expect(refr.criticalDeg).toBeNull();
    expect(refr.refractedDeg).toBeCloseTo(
      (Math.asin(Math.sin((30 * Math.PI) / 180) / 1.52) * 180) / Math.PI,
      2
    );

    // Glass -> Air at 60° (critical angle ~41.14°) -> TIR
    const tir = solveSnell({ angleDeg: 60, n1: 1.52, n2: 1.0 });
    expect(tir.isTir).toBe(true);
    expect(tir.refractedDeg).toBeNull();
    expect(tir.criticalDeg).toBeCloseTo(41.14, 1);
  });
});
