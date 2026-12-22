import { describe, expect, it } from 'vitest';
import {
  clampAppliancePosition,
  createSimulation,
  getRoomBounds,
  hitTestAppliance,
  MAX_TEMP,
  MIN_TEMP,
  resetRoomAir,
  sampleZoneTemperatures,
  stepConvectionSimulation,
} from '../components/tools/science/RoomConvection/physics';

const stepFrames = (
  sim: ReturnType<typeof createSimulation>,
  frames: number,
  deltaMs = 33
): void => {
  for (let i = 0; i < frames; i++) {
    stepConvectionSimulation(sim, deltaMs, true);
  }
};

describe('RoomConvection physics solver', () => {
  it('heats the room much better when the stove is placed low vs high', () => {
    const lowSim = createSimulation('stove_low');
    const highSim = createSimulation('stove_high');

    stepFrames(lowSim, 300);
    stepFrames(highSim, 300);

    const lowZones = sampleZoneTemperatures(lowSim.grid);
    const highZones = sampleZoneTemperatures(highSim.grid);

    // Low stove heats bottom & middle air far more effectively than high stove
    expect(lowZones.bottom).toBeGreaterThan(highZones.bottom + 3);
    expect(lowZones.middle).toBeGreaterThan(highZones.middle + 3);
    expect(lowZones.average).toBeGreaterThan(highZones.average + 1);

    // High stove traps heat at ceiling -> much larger top-to-bottom stratification gap
    const lowGap = Math.abs(lowZones.top - lowZones.bottom);
    const highGap = Math.abs(highZones.top - highZones.bottom);
    expect(highGap).toBeGreaterThan(lowGap + 4);
  });

  it('cools the room much better when the AC is placed high vs low', () => {
    const highSim = createSimulation('ac_high');
    const lowSim = createSimulation('ac_low');

    stepFrames(highSim, 300);
    stepFrames(lowSim, 300);

    const highZones = sampleZoneTemperatures(highSim.grid);
    const lowZones = sampleZoneTemperatures(lowSim.grid);

    // High AC cools top & middle air much more effectively than low AC
    expect(highZones.top).toBeLessThan(lowZones.top - 3);
    expect(highZones.middle).toBeLessThan(lowZones.middle - 3);
    expect(highZones.average).toBeLessThan(lowZones.average - 1);

    // Low AC pools cold air on the floor -> much larger top-to-bottom stratification gap
    const highGap = Math.abs(highZones.top - highZones.bottom);
    const lowGap = Math.abs(lowZones.top - lowZones.bottom);
    expect(lowGap).toBeGreaterThan(highGap + 4);
  });

  it('maintains bounded temperatures and active circulation when both AC and stove are on', () => {
    const bothSim = createSimulation('both');
    stepFrames(bothSim, 240);

    const { temp, vx, vy, nx, ny, stride } = bothSim.grid;
    let maxSpeed = 0;
    for (let j = 1; j <= ny; j++) {
      const row = j * stride;
      for (let i = 1; i <= nx; i++) {
        const idx = row + i;
        expect(Number.isFinite(temp[idx])).toBe(true);
        expect(temp[idx]).toBeGreaterThanOrEqual(MIN_TEMP);
        expect(temp[idx]).toBeLessThanOrEqual(MAX_TEMP);
        const speed = Math.hypot(vx[idx], vy[idx]);
        expect(Number.isFinite(speed)).toBe(true);
        if (speed > maxSpeed) maxSpeed = speed;
      }
    }
    expect(maxSpeed).toBeGreaterThan(0.5);
  });

  it('clamps appliance positions, hit-tests cleanly, and resets room air', () => {
    const clampedAc = clampAppliancePosition('ac', -0.5, 1.5);
    expect(clampedAc.x).toBeGreaterThan(0.02);
    expect(clampedAc.y).toBeLessThan(0.98);

    const sim = createSimulation('ac_high');
    const bounds = getRoomBounds(800, 500);
    const acCanvasX = bounds.left + sim.appliances.ac.x * bounds.width;
    const acCanvasY = bounds.top + sim.appliances.ac.y * bounds.height;
    expect(hitTestAppliance(sim, acCanvasX, acCanvasY, bounds)).toBe('ac');
    expect(hitTestAppliance(sim, bounds.left + bounds.width * 0.5, bounds.top + bounds.height * 0.5, bounds)).toBeNull();

    stepFrames(sim, 60);
    resetRoomAir(sim, 26);
    const resetZones = sampleZoneTemperatures(sim.grid);
    expect(resetZones.average).toBeCloseTo(26, 4);
    expect(sim.elapsedSec).toBe(0);
  });
});
