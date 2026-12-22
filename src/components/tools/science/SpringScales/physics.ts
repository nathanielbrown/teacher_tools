export type GravityPresetId = 'earth' | 'moon' | 'mars';

export interface ScaleSpec {
  id: '1n' | '5n' | '10n';
  maxForce: number;
  stiffnessNm: number;
  precision: number;
  accent: string;
}

export interface WeightSpec {
  id: string;
  label: string;
  massKg: number;
  color: string;
  width: number;
  height: number;
}

export interface AttachedWeight extends WeightSpec {
  instanceId: string;
}

export interface GravityPreset {
  id: GravityPresetId;
  gravity: number;
}

export interface SpringPhysicsState {
  extensionCm: number;
  velocityCmPs: number;
  settled: boolean;
}

export interface GramTick {
  grams: number;
  ratio: number;
  showLabel: boolean;
}

export const MAX_ATTACHED_WEIGHTS = 6;
export const MAX_EXTENSION_CM = 10;

export const SCALES: ScaleSpec[] = [
  { id: '1n', maxForce: 1, stiffnessNm: 10, precision: 2, accent: '#f59e0b' },
  { id: '5n', maxForce: 5, stiffnessNm: 50, precision: 2, accent: '#10b981' },
  { id: '10n', maxForce: 10, stiffnessNm: 100, precision: 1, accent: '#3b82f6' },
];

export const WEIGHTS: WeightSpec[] = [
  { id: '10g', label: '10g', massKg: 0.01, color: '#94a3b8', width: 22, height: 22 },
  { id: '50g', label: '50g', massKg: 0.05, color: '#10b981', width: 26, height: 26 },
  { id: '100g', label: '100g', massKg: 0.1, color: '#3b82f6', width: 30, height: 30 },
  { id: '200g', label: '200g', massKg: 0.2, color: '#f59e0b', width: 34, height: 34 },
  { id: '500g', label: '500g', massKg: 0.5, color: '#ec4899', width: 38, height: 38 },
  { id: '1kg', label: '1kg', massKg: 1.0, color: '#ef4444', width: 42, height: 42 },
];

export const GRAVITY_PRESETS: GravityPreset[] = [
  { id: 'earth', gravity: 9.8 },
  { id: 'moon', gravity: 1.6 },
  { id: 'mars', gravity: 3.7 },
];

export const calculateTotalMassKg = (weights: AttachedWeight[]): number =>
  weights.reduce((sum, w) => sum + w.massKg, 0);

export const calculateForceNewtons = (massKg: number, gravity: number): number => massKg * gravity;

/**
 * Hooke's Law: F = k * x  =>  x (cm) = (F / k) * 100.
 */
export const calculateTargetExtensionCm = (forceN: number, scale: ScaleSpec): number =>
  (forceN / scale.stiffnessNm) * 100;

export const isScaleOverloaded = (forceN: number, scale: ScaleSpec): boolean =>
  forceN > scale.maxForce + 0.05;

/**
 * Advances the damped spring oscillator by deltaMs (delta-time normalized).
 */
export const stepSpringPhysics = (
  state: SpringPhysicsState,
  targetCm: number,
  isBroken: boolean,
  scale: ScaleSpec,
  deltaMs: number
): SpringPhysicsState => {
  const dtSec = Math.min(deltaMs, 40) / 1000;

  if (isBroken) {
    const breakTarget = MAX_EXTENSION_CM + 4;
    if (state.extensionCm >= breakTarget) {
      return { extensionCm: breakTarget, velocityCmPs: 0, settled: true };
    }
    const nextVel = state.velocityCmPs + 45 * dtSec;
    const nextExt = Math.min(breakTarget, state.extensionCm + nextVel * dtSec);
    return {
      extensionCm: nextExt,
      velocityCmPs: nextVel,
      settled: nextExt >= breakTarget,
    };
  }

  const diff = targetCm - state.extensionCm;
  if (Math.abs(diff) < 0.005 && Math.abs(state.velocityCmPs) < 0.05) {
    return {
      extensionCm: targetCm,
      velocityCmPs: 0,
      settled: true,
    };
  }

  const omega = scale.id === '1n' ? 11 : scale.id === '5n' ? 14 : 17;
  const dampingRatio = 0.38;
  const accel = omega * omega * diff - 2 * dampingRatio * omega * state.velocityCmPs;
  const nextVel = state.velocityCmPs + accel * dtSec;
  const nextExt = Math.max(0, state.extensionCm + nextVel * dtSec);

  return {
    extensionCm: nextExt,
    velocityCmPs: nextVel,
    settled: false,
  };
};

/**
 * Generates a clean SVG spring coil path strictly from (cx, topY) to (cx, bottomY).
 */
export const generateSpringCoilPath = (
  cx: number,
  topY: number,
  bottomY: number,
  coilWidth: number,
  turns = 12
): string => {
  const height = Math.max(12, bottomY - topY);
  const halfCoil = coilWidth / 2;
  const turnH = height / turns;
  const segments: string[] = [`M ${cx} ${topY.toFixed(2)}`];

  for (let i = 0; i < turns; i++) {
    const y0 = topY + i * turnH;
    const yMid = y0 + turnH * 0.5;
    const y1 = y0 + turnH;
    const xRight = cx + halfCoil;
    const xLeft = cx - halfCoil;

    segments.push(
      `L ${xRight.toFixed(2)} ${(y0 + turnH * 0.25).toFixed(2)}`,
      `L ${cx.toFixed(2)} ${yMid.toFixed(2)}`,
      `L ${xLeft.toFixed(2)} ${(y0 + turnH * 0.75).toFixed(2)}`,
      `L ${cx.toFixed(2)} ${y1.toFixed(2)}`
    );
  }

  return segments.join(' ');
};

const GRAM_STEP_CANDIDATES = [10, 20, 25, 50, 100, 200, 250, 500, 1000];

/**
 * Computes evenly-spaced gram calibration marks aligned with the Newton scale under a given gravity.
 */
export const getGramTicks = (scale: ScaleSpec, gravity: number): GramTick[] => {
  const maxGrams = (scale.maxForce / gravity) * 1000;
  let chosenStep = GRAM_STEP_CANDIDATES[GRAM_STEP_CANDIDATES.length - 1];

  for (const step of GRAM_STEP_CANDIDATES) {
    const count = Math.floor(maxGrams / step);
    if (count >= 5 && count <= 11) {
      chosenStep = step;
      break;
    }
  }

  const count = Math.floor(maxGrams / chosenStep);
  const labelStride = count > 7 ? 2 : 1;
  const ticks: GramTick[] = [];

  for (let i = 0; i <= count; i++) {
    const grams = i * chosenStep;
    const ratio = ((grams / 1000) * gravity) / scale.maxForce;
    if (ratio <= 1.001) {
      ticks.push({
        grams,
        ratio: Math.min(1, ratio),
        showLabel: i % labelStride === 0,
      });
    }
  }

  return ticks;
};
