import { describe, it, expect } from 'vitest';
import type { SplashRing } from '../components/tools/science/SinkOrFloat/types';
import {
  FLUIDS,
  TEST_OBJECTS,
  calculateDensity,
  calculateDisplacedVolumeMl,
  createTankBody,
  getSubmergedFraction,
  getWaterSurfaceY,
  stepTankSimulation,
  willFloat,
} from '../components/tools/science/SinkOrFloat/physics';

describe('SinkOrFloat physics', () => {
  it('computes accurate buoyancy outcomes across all 4 liquids', () => {
    const duck = TEST_OBJECTS.find((o) => o.id === 'duck')!;
    const ice = TEST_OBJECTS.find((o) => o.id === 'ice')!;
    const egg = TEST_OBJECTS.find((o) => o.id === 'egg')!;
    const clay = TEST_OBJECTS.find((o) => o.id === 'clay')!;
    const bolt = TEST_OBJECTS.find((o) => o.id === 'bolt')!;

    expect(willFloat(duck.density, FLUIDS.oil.density)).toBe(true);
    expect(willFloat(ice.density, FLUIDS.water.density)).toBe(true);
    expect(willFloat(ice.density, FLUIDS.oil.density)).toBe(false);

    // Egg sinks in fresh water, floats in salt water; clay sinks in water & honey
    expect(willFloat(egg.density, FLUIDS.water.density)).toBe(false);
    expect(willFloat(egg.density, FLUIDS.saltwater.density)).toBe(true);
    expect(willFloat(clay.density, FLUIDS.water.density)).toBe(false);
    expect(willFloat(clay.density, FLUIDS.honey.density)).toBe(false);

    expect(willFloat(bolt.density, FLUIDS.honey.density)).toBe(false);
  });

  it('computes submerged fraction, density formula, and Archimedes displacement', () => {
    expect(calculateDensity(100, 50)).toBe(2);
    expect(getSubmergedFraction(0.5, 1.0)).toBeCloseTo(0.5, 4);
    expect(getSubmergedFraction(2.5, 1.0)).toBe(1);

    const water = FLUIDS.water;
    const stone = TEST_OBJECTS.find((o) => o.id === 'stone')!;
    const body = { ...createTankBody(stone, [], water), hasSplashed: true };
    const displaced = calculateDisplacedVolumeMl([body], water.density);
    expect(displaced).toBe(stone.volumeCm3);
    expect(getWaterSurfaceY(displaced)).toBeLessThan(getWaterSurfaceY(0));
  });

  it('simulates floating upward and sinking downward, and flips egg when changing to salt water', () => {
    const egg = TEST_OBJECTS.find((o) => o.id === 'egg')!;
    let bodies = [createTankBody(egg, [], FLUIDS.water)];
    let splashes: SplashRing[] = [];

    for (let i = 0; i < 120; i++) {
      const res = stepTankSimulation(bodies, splashes, FLUIDS.water, 0.03);
      bodies = res.bodies;
      splashes = res.splashes;
    }

    const sunkY = bodies[0].y;
    expect(bodies[0].outcome).toBe('sink');
    expect(sunkY).toBeGreaterThan(280);

    // Switch to salt water -> egg rises toward surface and outcome becomes float
    for (let i = 0; i < 150; i++) {
      const res = stepTankSimulation(bodies, splashes, FLUIDS.saltwater, 0.03);
      bodies = res.bodies;
      splashes = res.splashes;
    }

    expect(bodies[0].outcome).toBe('float');
    expect(bodies[0].y).toBeLessThan(sunkY - 60);
  });
});
