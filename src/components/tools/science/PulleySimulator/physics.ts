import { PULLEY_RIGS } from './presets';
import { EquilibriumState, PulleyMetrics, PulleyRigId, PulleyRigSpec } from './types';

export const BOARD_WIDTH = 900;
export const BOARD_HEIGHT = 540;
export const BEAM_Y = 48;
export const FLOOR_Y = 500;
export const TOP_WHEEL_Y = 108;
export const LOAD_HEIGHT = 64;
export const LOAD_WIDTH = 72;
export const MOVABLE_HOOK_OFFSET = 44;
export const HANDLE_TOP_Y = 136;
export const PIXELS_PER_METER = 80;
export const MAX_LIFT_METERS = 1.0;
export const GRAVITY = 10;
export const FRICTION_EFFICIENCY = 0.85;

export const LOAD_OPTIONS_N = [20, 40, 60, 120] as const;
export const EFFORT_WEIGHT_OPTIONS_N = [5, 10, 20, 50] as const;
export const MAX_EFFORT_WEIGHTS = 6;

export const EFFORT_WEIGHT_COLORS: Record<number, string> = {
  5: '#0ea5e9',
  10: '#10b981',
  20: '#f59e0b',
  50: '#8b5cf6',
};

export interface PulleyWheelGeometry {
  id: string;
  cx: number;
  cy: number;
  r: number;
  isMovable: boolean;
  angleDeg: number;
}

export interface SupportingStrand {
  x: number;
  yTop: number;
  yBottom: number;
}

export interface PulleyGeometry {
  loadBottomY: number;
  loadTopY: number;
  movableWheelY: number;
  ropePulledMeters: number;
  handleY: number;
  wheels: PulleyWheelGeometry[];
  ropePath: string;
  supportingStrands: SupportingStrand[];
}

export const getRigById = (id: PulleyRigId): PulleyRigSpec =>
  PULLEY_RIGS.find((rig) => rig.id === id) ?? PULLEY_RIGS[0];

export const clampLiftMeters = (liftMeters: number): number =>
  Math.min(MAX_LIFT_METERS, Math.max(0, liftMeters));

export const calculatePulleyMetrics = (
  rig: PulleyRigSpec,
  loadForceN: number,
  counterweightForceN: number,
  liftMeters: number,
  hasFriction: boolean,
  isDragging: boolean
): PulleyMetrics => {
  const idealEffortN = loadForceN / rig.mechanicalAdvantage;
  const efficiency = hasFriction ? FRICTION_EFFICIENCY : 1;
  const liftEffortN = idealEffortN / efficiency;
  const holdEffortN = idealEffortN * efficiency;
  const tensionPerStrandN = idealEffortN;
  const handPullN = isDragging ? Math.max(0, liftEffortN - counterweightForceN) : 0;
  const ropePulledMeters = liftMeters * rig.mechanicalAdvantage;
  const workOutJoules = loadForceN * liftMeters;
  const workInJoules = liftEffortN * ropePulledMeters;

  let equilibrium: EquilibriumState = 'lowering';
  if (counterweightForceN > liftEffortN + 0.05) {
    equilibrium = 'lifting';
  } else if (counterweightForceN >= holdEffortN - 0.05 && counterweightForceN > 0) {
    equilibrium = 'balanced';
  }

  return {
    loadForceN,
    idealEffortN,
    liftEffortN,
    holdEffortN,
    tensionPerStrandN,
    counterweightForceN,
    handPullN,
    ropePulledMeters,
    workInJoules,
    workOutJoules,
    equilibrium,
  };
};

export const stepPulleyMotion = (
  liftMeters: number,
  velocityMps: number,
  metrics: PulleyMetrics,
  dtSeconds: number
): { liftMeters: number; velocityMps: number } => {
  const dt = Math.min(Math.max(dtSeconds, 0), 0.05);
  if (dt === 0) {
    return { liftMeters, velocityMps };
  }

  if (metrics.equilibrium === 'balanced') {
    if (liftMeters < 0.05) {
      const target = 0.45;
      const nextLift = liftMeters + (target - liftMeters) * Math.min(1, 5 * dt);
      return {
        liftMeters: Math.abs(target - nextLift) < 0.002 ? target : nextLift,
        velocityMps: 0,
      };
    }

    const dampedVelocity = velocityMps * Math.exp(-10 * dt);
    if (Math.abs(dampedVelocity) < 0.005) {
      return { liftMeters, velocityMps: 0 };
    }
    const nextLift = clampLiftMeters(liftMeters + dampedVelocity * dt);
    const hitStop = nextLift === 0 || nextLift === MAX_LIFT_METERS;
    return {
      liftMeters: nextLift,
      velocityMps: hitStop ? 0 : dampedVelocity,
    };
  }

  if (metrics.equilibrium === 'lifting') {
    const netForce = metrics.counterweightForceN - metrics.liftEffortN;
    const accel = (netForce / Math.max(10, metrics.loadForceN)) * 2.4;
    const nextVelocity = Math.min(1.1, velocityMps + accel * dt);
    const nextLift = clampLiftMeters(liftMeters + nextVelocity * dt);
    return {
      liftMeters: nextLift,
      velocityMps: nextLift >= MAX_LIFT_METERS ? 0 : nextVelocity,
    };
  }

  // Lowering
  const deficit = metrics.holdEffortN - metrics.counterweightForceN;
  const accel = (deficit / Math.max(10, metrics.loadForceN)) * 2.6;
  const nextVelocity = Math.max(-1.2, velocityMps - accel * dt);
  const nextLift = clampLiftMeters(liftMeters + nextVelocity * dt);
  return {
    liftMeters: nextLift,
    velocityMps: nextLift <= 0 ? 0 : nextVelocity,
  };
};

export const getPulleyGeometry = (rig: PulleyRigSpec, liftMeters: number): PulleyGeometry => {
  const clampedLift = clampLiftMeters(liftMeters);
  const loadBottomY = FLOOR_Y - clampedLift * PIXELS_PER_METER;
  const loadTopY = loadBottomY - LOAD_HEIGHT;
  const movableWheelY = loadTopY - MOVABLE_HOOK_OFFSET;
  const ropePulledMeters = clampedLift * rig.mechanicalAdvantage;
  const handleY = HANDLE_TOP_Y + ropePulledMeters * PIXELS_PER_METER;

  const wheels: PulleyWheelGeometry[] = rig.wheels.map((wheel) => {
    const cy = wheel.isMovable ? movableWheelY : TOP_WHEEL_Y;
    const angleDeg = ((wheel.speedFactor * clampedLift * PIXELS_PER_METER) / wheel.r) * (180 / Math.PI);
    return {
      id: wheel.id,
      cx: wheel.cx,
      cy,
      r: wheel.r,
      isMovable: wheel.isMovable,
      angleDeg,
    };
  });

  const anchorY = rig.anchor.onMovableBlock
    ? rig.id === 'fixed_1'
      ? loadTopY
      : movableWheelY
    : BEAM_Y;

  const pathParts: string[] = [`M ${rig.anchor.x} ${anchorY}`];
  const supportingStrands: SupportingStrand[] = [];

  let prevX = rig.anchor.x;
  let prevY = anchorY;

  for (const wheel of wheels) {
    const leftX = wheel.cx - wheel.r;
    const rightX = wheel.cx + wheel.r;
    pathParts.push(`L ${leftX} ${wheel.cy}`);

    if (wheel.isMovable) {
      supportingStrands.push({
        x: prevX,
        yTop: Math.min(prevY, wheel.cy),
        yBottom: Math.max(prevY, wheel.cy),
      });
      // Wrap under the bottom half of the movable wheel
      pathParts.push(`A ${wheel.r} ${wheel.r} 0 0 0 ${rightX} ${wheel.cy}`);
    } else {
      if (prevY > wheel.cy) {
        supportingStrands.push({
          x: prevX,
          yTop: wheel.cy,
          yBottom: prevY,
        });
      }
      // Wrap over the top half of the fixed wheel
      pathParts.push(`A ${wheel.r} ${wheel.r} 0 0 1 ${rightX} ${wheel.cy}`);
    }

    prevX = rightX;
    prevY = wheel.cy;
  }

  pathParts.push(`L ${rig.effortX} ${handleY}`);

  return {
    loadBottomY,
    loadTopY,
    movableWheelY,
    ropePulledMeters,
    handleY,
    wheels,
    ropePath: pathParts.join(' '),
    supportingStrands,
  };
};
