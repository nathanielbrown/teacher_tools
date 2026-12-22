import { describe, it, expect } from 'vitest';
import {
  FRICTION_EFFICIENCY,
  MAX_LIFT_METERS,
  calculatePulleyMetrics,
  getPulleyGeometry,
  getRigById,
  stepPulleyMotion,
} from '../components/tools/science/PulleySimulator/physics';
import { PULLEY_RIGS } from '../components/tools/science/PulleySimulator/presets';

describe('PulleySimulator physics', () => {
  it('calculates ideal effort force and rope pulled distance across MA 1..4', () => {
    const loadForceN = 60;
    const expectedEfforts: Record<string, number> = {
      fixed_1: 60,
      movable_2: 30,
      tackle_3: 20,
      tackle_4: 15,
    };

    for (const rig of PULLEY_RIGS) {
      const metrics = calculatePulleyMetrics(rig, loadForceN, 0, 0.5, false, false);
      expect(metrics.idealEffortN).toBeCloseTo(expectedEfforts[rig.id], 5);
      expect(metrics.liftEffortN).toBeCloseTo(expectedEfforts[rig.id], 5);
      expect(metrics.tensionPerStrandN).toBeCloseTo(expectedEfforts[rig.id], 5);
      expect(metrics.ropePulledMeters).toBeCloseTo(0.5 * rig.mechanicalAdvantage, 5);
      expect(metrics.workOutJoules).toBeCloseTo(30, 5);
      expect(metrics.workInJoules).toBeCloseTo(30, 5);
    }
  });

  it('applies friction hysteresis band between holdEffortN and liftEffortN', () => {
    const rig = getRigById('movable_2');
    const baseMetrics = calculatePulleyMetrics(rig, 60, 0, 0.4, true, false);

    expect(baseMetrics.idealEffortN).toBeCloseTo(30, 5);
    expect(baseMetrics.liftEffortN).toBeCloseTo(30 / FRICTION_EFFICIENCY, 5);
    expect(baseMetrics.holdEffortN).toBeCloseTo(30 * FRICTION_EFFICIENCY, 5);
    expect(baseMetrics.liftEffortN).toBeGreaterThan(baseMetrics.idealEffortN);
    expect(baseMetrics.idealEffortN).toBeGreaterThan(baseMetrics.holdEffortN);

    // Counterweight inside [holdEffortN, liftEffortN] stays balanced
    const balanced = calculatePulleyMetrics(rig, 60, 30, 0.4, true, false);
    expect(balanced.equilibrium).toBe('balanced');

    // Counterweight above liftEffortN lifts
    const lifting = calculatePulleyMetrics(rig, 60, 40, 0.4, true, false);
    expect(lifting.equilibrium).toBe('lifting');

    // Counterweight below holdEffortN lowers
    const lowering = calculatePulleyMetrics(rig, 60, 20, 0.4, true, false);
    expect(lowering.equilibrium).toBe('lowering');
  });

  it('steps motion up when overbalanced, down when underbalanced, clamps bounds, and holds when balanced', () => {
    const rig = getRigById('movable_2');

    // Lifting from 0 toward MAX_LIFT_METERS
    const liftMetrics = calculatePulleyMetrics(rig, 60, 50, 0, false, false);
    let lift = 0;
    let vel = 0;
    for (let i = 0; i < 120; i++) {
      const next = stepPulleyMotion(lift, vel, liftMetrics, 0.04);
      lift = next.liftMeters;
      vel = next.velocityMps;
    }
    expect(lift).toBe(MAX_LIFT_METERS);
    expect(vel).toBe(0);

    // Lowering back down to 0
    const lowerMetrics = calculatePulleyMetrics(rig, 60, 10, lift, false, false);
    for (let i = 0; i < 120; i++) {
      const next = stepPulleyMotion(lift, vel, lowerMetrics, 0.04);
      lift = next.liftMeters;
      vel = next.velocityMps;
    }
    expect(lift).toBe(0);
    expect(vel).toBe(0);

    // Balanced from mid-air stays steady and damps velocity
    const balancedMid = calculatePulleyMetrics(rig, 60, 30, 0.5, false, false);
    const damped = stepPulleyMotion(0.5, 0.4, balancedMid, 0.05);
    expect(damped.velocityMps).toBeLessThan(0.4);
    expect(damped.liftMeters).toBeGreaterThanOrEqual(0.5);

    const steady = stepPulleyMotion(0.5, 0, balancedMid, 0.05);
    expect(steady.liftMeters).toBe(0.5);
    expect(steady.velocityMps).toBe(0);

    // Balanced from the floor gently floats up off the floor
    const balancedFloor = calculatePulleyMetrics(rig, 60, 30, 0, false, false);
    const floated = stepPulleyMotion(0, 0, balancedFloor, 0.05);
    expect(floated.liftMeters).toBeGreaterThan(0);
  });

  it('produces MA supporting strands and valid SVG rope paths for all 4 rigs', () => {
    for (const rig of PULLEY_RIGS) {
      const geom = getPulleyGeometry(rig, 0.4);
      expect(geom.supportingStrands).toHaveLength(rig.mechanicalAdvantage);
      expect(geom.ropePath.startsWith('M ')).toBe(true);
      expect(geom.ropePath).toContain(' A ');
      expect(geom.wheels).toHaveLength(rig.wheels.length);
      expect(geom.ropePulledMeters).toBeCloseTo(0.4 * rig.mechanicalAdvantage, 5);
    }
  });
});
