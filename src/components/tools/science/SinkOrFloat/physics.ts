import type {
  FluidId,
  FluidSpec,
  PredictionChoice,
  SinkOrFloatSettings,
  SplashRing,
  TankBody,
  TestObjectSpec,
} from './types';

export const TANK_WIDTH = 640;
export const TANK_HEIGHT = 400;
export const TANK_LEFT = 90;
export const TANK_RIGHT = 550;
export const TANK_TOP = 64;
export const TANK_BOTTOM = 368;
export const BASE_WATER_ML = 600;
export const MAX_WATER_ML = 1000;

export const FLUID_LIST: FluidId[] = ['water', 'saltwater', 'oil', 'honey'];

export const FLUIDS: Record<FluidId, FluidSpec> = {
  water: {
    id: 'water',
    density: 1.0,
    viscosity: 4.5,
    fillColor: '#38bdf8',
    surfaceColor: '#0284c7',
  },
  saltwater: {
    id: 'saltwater',
    density: 1.18,
    viscosity: 5.0,
    fillColor: '#14b8a6',
    surfaceColor: '#0f766e',
  },
  oil: {
    id: 'oil',
    density: 0.85,
    viscosity: 7.0,
    fillColor: '#facc15',
    surfaceColor: '#ca8a04',
  },
  honey: {
    id: 'honey',
    density: 1.42,
    viscosity: 12.0,
    fillColor: '#f59e0b',
    surfaceColor: '#b45309',
  },
};

export const TEST_OBJECTS: TestObjectSpec[] = [
  // Ordered by realistic relative visual size
  { id: 'coin', emoji: '🪙', material: 'metal', massG: 8, volumeCm3: 1, density: 8.0, color: '#eab308', visualRadius: 11 },
  { id: 'bolt', emoji: '🔩', material: 'metal', massG: 157, volumeCm3: 20, density: 7.85, color: '#475569', visualRadius: 13 },
  { id: 'ice', emoji: '🧊', material: 'water', massG: 46, volumeCm3: 50, density: 0.92, color: '#bae6fd', visualRadius: 14 },
  { id: 'key', emoji: '🗝️', material: 'metal', massG: 26, volumeCm3: 3, density: 8.67, color: '#d97706', visualRadius: 15 },
  { id: 'egg', emoji: '🥚', material: 'organic', massG: 62, volumeCm3: 60, density: 1.03, color: '#fef3c7', visualRadius: 17 },
  { id: 'clay', emoji: '🟤', material: 'clay', massG: 160, volumeCm3: 100, density: 1.6, color: '#92400e', visualRadius: 18 },
  { id: 'lemon', emoji: '🍋', material: 'organic', massG: 86, volumeCm3: 90, density: 0.96, color: '#fde047', visualRadius: 19 },
  { id: 'apple', emoji: '🍎', material: 'organic', massG: 148, volumeCm3: 180, density: 0.82, color: '#ef4444', visualRadius: 22 },
  { id: 'orange', emoji: '🍊', material: 'organic', massG: 136, volumeCm3: 160, density: 0.85, color: '#f97316', visualRadius: 22 },
  { id: 'duck', emoji: '🦆', material: 'plastic', massG: 35, volumeCm3: 100, density: 0.35, color: '#facc15', visualRadius: 23 },
  { id: 'sponge', emoji: '🧽', material: 'plastic', massG: 18, volumeCm3: 100, density: 0.18, color: '#fef08a', visualRadius: 25 },
  { id: 'stone', emoji: '🪨', material: 'rock', massG: 185, volumeCm3: 70, density: 2.64, color: '#64748b', visualRadius: 26 },
  { id: 'wax', emoji: '🕯️', material: 'wax', massG: 72, volumeCm3: 80, density: 0.9, color: '#fde68a', visualRadius: 27 },
  { id: 'pencil', emoji: '✏️', material: 'wood', massG: 12, volumeCm3: 18, density: 0.67, color: '#facc15', visualRadius: 29 },
  { id: 'wood', emoji: '🪵', material: 'wood', massG: 65, volumeCm3: 100, density: 0.65, color: '#b45309', visualRadius: 34 },
  { id: 'watermelon', emoji: '🍉', material: 'organic', massG: 320, volumeCm3: 340, density: 0.94, color: '#16a34a', visualRadius: 44 },
];

export const DEFAULT_SINK_OR_FLOAT_SETTINGS: SinkOrFloatSettings = {
  mode: 'predict',
  fluidId: 'water',
  requirePrediction: true,
  showDensity: false,
  showForceArrows: false,
};

const GRAVITY_ACCEL = 9.81;

export const calculateDensity = (massG: number, volumeCm3: number): number =>
  +(massG / Math.max(1, volumeCm3)).toFixed(2);

export const willFloat = (objectDensity: number, fluidDensity: number): boolean =>
  objectDensity <= fluidDensity;

export const getSubmergedFraction = (
  objectDensity: number,
  fluidDensity: number
): number => {
  if (fluidDensity <= 0) return 1;
  return Math.min(1, Math.max(0.08, objectDensity / fluidDensity));
};

export const calculateDisplacedVolumeMl = (
  bodies: TankBody[],
  fluidDensity: number
): number => {
  let total = 0;
  for (const body of bodies) {
    if (!body.hasSplashed) continue;
    total += body.spec.volumeCm3 * getSubmergedFraction(body.spec.density, fluidDensity);
  }
  return Math.round(total);
};

export const getWaterSurfaceY = (displacedMl: number): number => {
  const totalMl = Math.min(MAX_WATER_ML, BASE_WATER_ML + displacedMl);
  // Maps 0 mL -> TANK_BOTTOM - 16, 1000 mL -> TANK_TOP + 22
  const fraction = totalMl / MAX_WATER_ML;
  return TANK_BOTTOM - 16 - fraction * (TANK_BOTTOM - TANK_TOP - 38);
};

export const getBodyForces = (
  spec: TestObjectSpec,
  fluidDensity: number
): { gravityN: number; buoyancyN: number; netN: number } => {
  const gravityN = (spec.massG / 1000) * GRAVITY_ACCEL;
  const maxBuoyancyN = ((spec.volumeCm3 * fluidDensity) / 1000) * GRAVITY_ACCEL;
  // Floating bodies settle in equilibrium (buoyancy balances weight);
  // sinking bodies experience full displaced buoyancy < gravity.
  const buoyancyN = Math.min(gravityN, maxBuoyancyN);
  return {
    gravityN,
    buoyancyN: willFloat(spec.density, fluidDensity) ? gravityN : buoyancyN,
    netN: maxBuoyancyN - gravityN,
  };
};

export const getTargetEquilibriumY = (
  body: TankBody,
  fluid: FluidSpec,
  waterY: number
): number => {
  if (willFloat(body.spec.density, fluid.density)) {
    const submerged = getSubmergedFraction(body.spec.density, fluid.density);
    return Math.max(
      TANK_TOP + body.radius,
      Math.min(TANK_BOTTOM - body.radius - 4, waterY + (submerged - 0.5) * 2 * body.radius)
    );
  }
  return TANK_BOTTOM - body.radius - 4;
};

const pickHorizontalLane = (existingBodies: TankBody[], radius = 28): number => {
  const minX = TANK_LEFT + Math.max(48, radius + 10);
  const maxX = TANK_RIGHT - Math.max(48, radius + 10);
  const candidates = Array.from({ length: 7 }, (_, i) =>
    minX + ((maxX - minX) * i) / 6
  );

  let bestX = candidates[3];
  let bestClearance = -1;

  for (const cx of candidates) {
    const clearance =
      existingBodies.length === 0
        ? 999
        : Math.min(...existingBodies.map((b) => Math.abs(b.x - cx)));
    if (clearance > bestClearance) {
      bestClearance = clearance;
      bestX = cx;
    }
  }

  return bestX;
};

let bodyCounter = 1;

export const createTankBody = (
  spec: TestObjectSpec,
  existingBodies: TankBody[],
  fluid: FluidSpec,
  predicted?: PredictionChoice
): TankBody => {
  const outcome: PredictionChoice = willFloat(spec.density, fluid.density)
    ? 'float'
    : 'sink';
  const radius = spec.visualRadius || Math.max(18, Math.min(40, 15 + Math.cbrt(spec.volumeCm3) * 3));

  return {
    instanceId: `${spec.id}-${bodyCounter++}`,
    spec,
    x: pickHorizontalLane(existingBodies, radius),
    y: TANK_TOP - 8,
    vy: 0,
    radius,
    hasSplashed: false,
    outcome,
    predicted,
    predictionCorrect: predicted ? predicted === outcome : undefined,
  };
};

export const stepTankSimulation = (
  bodies: TankBody[],
  splashes: SplashRing[],
  fluid: FluidSpec,
  dtSeconds: number
): { bodies: TankBody[]; splashes: SplashRing[]; newSplash: boolean } => {
  const dt = Math.min(0.05, Math.max(0.001, dtSeconds));
  const displacedMl = calculateDisplacedVolumeMl(bodies, fluid.density);
  const waterY = getWaterSurfaceY(displacedMl);

  let newSplash = false;
  const nextSplashes: SplashRing[] = splashes
    .map((s) => ({ ...s, age: s.age + dt }))
    .filter((s) => s.age < 0.7);

  const nextBodies = bodies.map((body) => {
    const outcome: PredictionChoice = willFloat(body.spec.density, fluid.density)
      ? 'float'
      : 'sink';
    const { x } = body;
    let { y, vy, hasSplashed } = body;

    if (!hasSplashed && y + body.radius * 0.4 < waterY) {
      // Falling through air
      vy += 680 * dt;
      y += vy * dt;
      if (y + body.radius * 0.4 >= waterY) {
        hasSplashed = true;
        newSplash = true;
        vy *= 0.35;
        nextSplashes.push({
          id: `splash-${body.instanceId}-${Date.now()}`,
          x,
          y: waterY,
          age: 0,
        });
      }
    } else {
      hasSplashed = true;
      const targetY = getTargetEquilibriumY({ ...body, outcome }, fluid, waterY);
      const diff = targetY - y;
      // Spring-damper buoyancy response; higher viscosity slows movement (e.g. honey)
      const stiffness = outcome === 'float' ? 16 : 9;
      const damping = fluid.viscosity;
      const acc = diff * stiffness - vy * damping;
      vy += acc * dt;
      y += vy * dt;

      if (outcome === 'sink' && y >= targetY) {
        y = targetY;
        if (vy > 0) vy *= -0.12;
        if (Math.abs(vy) < 2) vy = 0;
      }

      if (outcome === 'float' && Math.abs(diff) < 0.6 && Math.abs(vy) < 1.5) {
        vy = 0;
        y = targetY;
      }
    }

    // Gentle floor & ceiling clamp
    y = Math.max(TANK_TOP - 16, Math.min(TANK_BOTTOM - body.radius - 4, y));

    return {
      ...body,
      x,
      y,
      vy,
      hasSplashed,
      outcome,
    };
  });

  return { bodies: nextBodies, splashes: nextSplashes, newSplash };
};
