import type {
  AirParticle,
  ApplianceId,
  ApplianceState,
  ConvectionGrid,
  ConvectionPresetId,
  ConvectionSimulation,
  RoomBounds,
  ZoneTemperatures,
} from './types';

export const GRID_NX = 32;
export const GRID_NY = 22;
export const GRID_STRIDE = GRID_NX + 2;
export const PARTICLE_COUNT = 220;
export const MIN_TEMP = 8;
export const MAX_TEMP = 55;

const VISCOSITY = 0.035;
const THERMAL_DIFFUSIVITY = 0.012;
const BUOYANCY_STRENGTH = 0.62;
const HEAT_RELAX_RATE = 3.4;
const VELOCITY_DAMPING = 0.18;
const MAX_VEL = 18;
const DIFFUSE_ITERS = 4;
const PROJECT_ITERS = 12;

export interface PresetConfig {
  id: ConvectionPresetId;
  roomStartTemp: number;
  ac: ApplianceState;
  stove: ApplianceState;
}

export const PRESET_CONFIGS: Record<ConvectionPresetId, PresetConfig> = {
  ac_high: {
    id: 'ac_high',
    roomStartTemp: 32,
    ac: { id: 'ac', x: 0.72, y: 0.12, isOn: true, temp: 14 },
    stove: { id: 'stove', x: 0.24, y: 0.88, isOn: false, temp: 48 },
  },
  ac_low: {
    id: 'ac_low',
    roomStartTemp: 32,
    ac: { id: 'ac', x: 0.72, y: 0.89, isOn: true, temp: 14 },
    stove: { id: 'stove', x: 0.24, y: 0.88, isOn: false, temp: 48 },
  },
  stove_low: {
    id: 'stove_low',
    roomStartTemp: 12,
    ac: { id: 'ac', x: 0.75, y: 0.12, isOn: false, temp: 14 },
    stove: { id: 'stove', x: 0.28, y: 0.88, isOn: true, temp: 48 },
  },
  stove_high: {
    id: 'stove_high',
    roomStartTemp: 12,
    ac: { id: 'ac', x: 0.75, y: 0.12, isOn: false, temp: 14 },
    stove: { id: 'stove', x: 0.28, y: 0.14, isOn: true, temp: 48 },
  },
  both: {
    id: 'both',
    roomStartTemp: 22,
    ac: { id: 'ac', x: 0.76, y: 0.12, isOn: true, temp: 14 },
    stove: { id: 'stove', x: 0.24, y: 0.88, isOn: true, temp: 48 },
  },
};

const gridIndex = (i: number, j: number, stride: number): number => i + stride * j;

export const getApplianceNormalizedSize = (id: ApplianceId): { w: number; h: number } =>
  id === 'ac' ? { w: 0.17, h: 0.095 } : { w: 0.13, h: 0.14 };

export const clampAppliancePosition = (
  id: ApplianceId,
  x: number,
  y: number
): { x: number; y: number } => {
  const { w, h } = getApplianceNormalizedSize(id);
  const minX = 0.02 + w / 2;
  const maxX = 0.98 - w / 2;
  const minY = 0.02 + h / 2;
  const maxY = 0.98 - h / 2;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
};

const createGrid = (initialTemp: number): ConvectionGrid => {
  const size = (GRID_NX + 2) * (GRID_NY + 2);
  const temp = new Float32Array(size);
  const tempPrev = new Float32Array(size);
  temp.fill(initialTemp);
  tempPrev.fill(initialTemp);

  return {
    nx: GRID_NX,
    ny: GRID_NY,
    stride: GRID_STRIDE,
    vx: new Float32Array(size),
    vy: new Float32Array(size),
    vxPrev: new Float32Array(size),
    vyPrev: new Float32Array(size),
    temp,
    tempPrev,
    p: new Float32Array(size),
    div: new Float32Array(size),
  };
};

const createParticle = (index: number, initialTemp: number): AirParticle => {
  // Deterministic stratified scatter so initial layout is uniform and reproducible
  const cols = 20;
  const rows = Math.ceil(PARTICLE_COUNT / cols);
  const c = index % cols;
  const r = Math.floor(index / cols);
  const jitterX = (((index * 73 + 19) % 97) / 97 - 0.5) * 0.035;
  const jitterY = (((index * 41 + 7) % 89) / 89 - 0.5) * 0.04;
  const x = Math.max(0.02, Math.min(0.98, (c + 0.5) / cols + jitterX));
  const y = Math.max(0.02, Math.min(0.98, (r + 0.5) / rows + jitterY));
  const maxAge = 4.5 + ((index * 29) % 40) * 0.12;
  const age = ((index * 17) % 100) * 0.01 * maxAge;

  return {
    x,
    y,
    prevX: x,
    prevY: y,
    temp: initialTemp,
    age,
    maxAge,
  };
};

export const createSimulation = (presetId: ConvectionPresetId = 'ac_high'): ConvectionSimulation => {
  const preset = PRESET_CONFIGS[presetId];
  const acPos = clampAppliancePosition('ac', preset.ac.x, preset.ac.y);
  const stovePos = clampAppliancePosition('stove', preset.stove.x, preset.stove.y);

  const particles: AirParticle[] = Array.from({ length: PARTICLE_COUNT }, (_, idx) =>
    createParticle(idx, preset.roomStartTemp)
  );

  return {
    grid: createGrid(preset.roomStartTemp),
    appliances: {
      ac: { ...preset.ac, x: acPos.x, y: acPos.y },
      stove: { ...preset.stove, x: stovePos.x, y: stovePos.y },
    },
    particles,
    roomStartTemp: preset.roomStartTemp,
    elapsedSec: 0,
  };
};

export const resetRoomAir = (sim: ConvectionSimulation, temperature: number): void => {
  const clampedTemp = Math.max(MIN_TEMP, Math.min(MAX_TEMP, temperature));
  const { grid } = sim;
  grid.temp.fill(clampedTemp);
  grid.tempPrev.fill(clampedTemp);
  grid.vx.fill(0);
  grid.vy.fill(0);
  grid.vxPrev.fill(0);
  grid.vyPrev.fill(0);
  grid.p.fill(0);
  grid.div.fill(0);
  sim.roomStartTemp = clampedTemp;
  sim.elapsedSec = 0;

  for (let i = 0; i < sim.particles.length; i++) {
    const p = sim.particles[i];
    p.temp = clampedTemp;
    p.prevX = p.x;
    p.prevY = p.y;
  }
};

const setBoundary = (nx: number, ny: number, stride: number, b: 0 | 1 | 2, x: Float32Array): void => {
  // Left and right walls
  for (let j = 1; j <= ny; j++) {
    x[gridIndex(0, j, stride)] = b === 1 ? -x[gridIndex(1, j, stride)] : x[gridIndex(1, j, stride)];
    x[gridIndex(nx + 1, j, stride)] =
      b === 1 ? -x[gridIndex(nx, j, stride)] : x[gridIndex(nx, j, stride)];
  }
  // Ceiling and floor
  for (let i = 1; i <= nx; i++) {
    x[gridIndex(i, 0, stride)] = b === 2 ? -x[gridIndex(i, 1, stride)] : x[gridIndex(i, 1, stride)];
    x[gridIndex(i, ny + 1, stride)] =
      b === 2 ? -x[gridIndex(i, ny, stride)] : x[gridIndex(i, ny, stride)];
  }
  // Corners
  x[gridIndex(0, 0, stride)] = 0.5 * (x[gridIndex(1, 0, stride)] + x[gridIndex(0, 1, stride)]);
  x[gridIndex(0, ny + 1, stride)] =
    0.5 * (x[gridIndex(1, ny + 1, stride)] + x[gridIndex(0, ny, stride)]);
  x[gridIndex(nx + 1, 0, stride)] =
    0.5 * (x[gridIndex(nx, 0, stride)] + x[gridIndex(nx + 1, 1, stride)]);
  x[gridIndex(nx + 1, ny + 1, stride)] =
    0.5 * (x[gridIndex(nx, ny + 1, stride)] + x[gridIndex(nx + 1, ny, stride)]);
};

const linearSolve = (
  nx: number,
  ny: number,
  stride: number,
  b: 0 | 1 | 2,
  x: Float32Array,
  x0: Float32Array,
  a: number,
  c: number,
  iters: number
): void => {
  const cRecip = 1 / c;
  for (let k = 0; k < iters; k++) {
    for (let j = 1; j <= ny; j++) {
      const rowOffset = j * stride;
      for (let i = 1; i <= nx; i++) {
        const idx = rowOffset + i;
        x[idx] =
          (x0[idx] + a * (x[idx - 1] + x[idx + 1] + x[idx - stride] + x[idx + stride])) * cRecip;
      }
    }
    setBoundary(nx, ny, stride, b, x);
  }
};

const diffuse = (
  nx: number,
  ny: number,
  stride: number,
  b: 0 | 1 | 2,
  x: Float32Array,
  x0: Float32Array,
  diff: number,
  dt: number
): void => {
  const a = dt * diff * nx * ny * 0.05;
  linearSolve(nx, ny, stride, b, x, x0, a, 1 + 4 * a, DIFFUSE_ITERS);
};

const project = (
  nx: number,
  ny: number,
  stride: number,
  vx: Float32Array,
  vy: Float32Array,
  p: Float32Array,
  div: Float32Array
): void => {
  const hx = 1 / nx;
  const hy = 1 / ny;

  for (let j = 1; j <= ny; j++) {
    const row = j * stride;
    for (let i = 1; i <= nx; i++) {
      const idx = row + i;
      div[idx] =
        -0.5 *
        (hx * (vx[idx + 1] - vx[idx - 1]) + hy * (vy[idx + stride] - vy[idx - stride]));
      p[idx] = 0;
    }
  }
  setBoundary(nx, ny, stride, 0, div);
  setBoundary(nx, ny, stride, 0, p);

  linearSolve(nx, ny, stride, 0, p, div, 1, 4, PROJECT_ITERS);

  for (let j = 1; j <= ny; j++) {
    const row = j * stride;
    for (let i = 1; i <= nx; i++) {
      const idx = row + i;
      vx[idx] -= 0.5 * (p[idx + 1] - p[idx - 1]) * nx;
      vy[idx] -= 0.5 * (p[idx + stride] - p[idx - stride]) * ny;
    }
  }
  setBoundary(nx, ny, stride, 1, vx);
  setBoundary(nx, ny, stride, 2, vy);
};

const advect = (
  nx: number,
  ny: number,
  stride: number,
  b: 0 | 1 | 2,
  d: Float32Array,
  d0: Float32Array,
  vx: Float32Array,
  vy: Float32Array,
  dt: number
): void => {
  const dtx = dt * nx * 0.14;
  const dty = dt * ny * 0.14;

  for (let j = 1; j <= ny; j++) {
    const row = j * stride;
    for (let i = 1; i <= nx; i++) {
      const idx = row + i;
      let x = i - dtx * vx[idx];
      let y = j - dty * vy[idx];

      if (x < 0.5) x = 0.5;
      if (x > nx + 0.5) x = nx + 0.5;
      const i0 = Math.floor(x);
      const i1 = i0 + 1;

      if (y < 0.5) y = 0.5;
      if (y > ny + 0.5) y = ny + 0.5;
      const j0 = Math.floor(y);
      const j1 = j0 + 1;

      const s1 = x - i0;
      const s0 = 1 - s1;
      const t1 = y - j0;
      const t0 = 1 - t1;

      d[idx] =
        s0 * (t0 * d0[gridIndex(i0, j0, stride)] + t1 * d0[gridIndex(i0, j1, stride)]) +
        s1 * (t0 * d0[gridIndex(i1, j0, stride)] + t1 * d0[gridIndex(i1, j1, stride)]);
    }
  }
  setBoundary(nx, ny, stride, b, d);
};

const applyAppliances = (sim: ConvectionSimulation, dt: number): void => {
  const { grid, appliances, elapsedSec } = sim;
  const { nx, ny, stride, temp, vx } = grid;
  const relaxAlpha = 1 - Math.exp(-HEAT_RELAX_RATE * dt);

  const list: ApplianceState[] = [appliances.ac, appliances.stove];
  for (const app of list) {
    if (!app.isOn) continue;

    const { w, h } = getApplianceNormalizedSize(app.id);
    const leftNorm = app.x - w / 2;
    const rightNorm = app.x + w / 2;
    const topNorm = app.y - h / 2;
    const bottomNorm = app.y + h / 2;

    const iStart = Math.max(1, Math.floor(leftNorm * nx + 0.5));
    const iEnd = Math.min(nx, Math.ceil(rightNorm * nx + 0.5));
    const jStart = Math.max(1, Math.floor(topNorm * ny + 0.5));
    const jEnd = Math.min(ny, Math.ceil(bottomNorm * ny + 0.5));

    const acDirection = app.x >= 0.5 ? -1 : 1;

    for (let j = jStart; j <= jEnd; j++) {
      const row = j * stride;
      for (let i = iStart; i <= iEnd; i++) {
        const idx = row + i;
        temp[idx] += (app.temp - temp[idx]) * relaxAlpha;

        if (app.id === 'ac') {
          // Mild horizontal vent breeze toward room center; no upward push
          vx[idx] += acDirection * 1.2 * dt;
        } else {
          // Tiny horizontal perturbation breaks exact vertical symmetry of thermal plume
          vx[idx] += Math.sin(elapsedSec * 3.1 + i * 0.9) * 0.08 * dt;
        }
      }
    }
  }
};

const applyBuoyancyAndClamp = (grid: ConvectionGrid, dt: number): void => {
  const { nx, ny, stride, temp, vx, vy } = grid;
  let sumTemp = 0;
  let count = 0;

  for (let j = 1; j <= ny; j++) {
    const row = j * stride;
    for (let i = 1; i <= nx; i++) {
      sumTemp += temp[row + i];
      count += 1;
    }
  }

  const avgTemp = count > 0 ? sumTemp / count : 22;

  for (let j = 1; j <= ny; j++) {
    const row = j * stride;
    for (let i = 1; i <= nx; i++) {
      const idx = row + i;
      // Warmer air rises (negative vy), cooler air sinks (positive vy)
      vy[idx] -= BUOYANCY_STRENGTH * (temp[idx] - avgTemp) * dt;
      vx[idx] = Math.max(-MAX_VEL, Math.min(MAX_VEL, vx[idx]));
      vy[idx] = Math.max(-MAX_VEL, Math.min(MAX_VEL, vy[idx]));
    }
  }
};

export const sampleGridField = (
  field: Float32Array,
  nx: number,
  ny: number,
  stride: number,
  normX: number,
  normY: number
): number => {
  const gx = Math.max(0.5, Math.min(nx + 0.5, normX * nx + 0.5));
  const gy = Math.max(0.5, Math.min(ny + 0.5, normY * ny + 0.5));

  const i0 = Math.floor(gx);
  const j0 = Math.floor(gy);
  const i1 = Math.min(nx + 1, i0 + 1);
  const j1 = Math.min(ny + 1, j0 + 1);
  const sx = gx - i0;
  const sy = gy - j0;

  const v00 = field[gridIndex(i0, j0, stride)];
  const v10 = field[gridIndex(i1, j0, stride)];
  const v01 = field[gridIndex(i0, j1, stride)];
  const v11 = field[gridIndex(i1, j1, stride)];

  return (1 - sy) * ((1 - sx) * v00 + sx * v10) + sy * ((1 - sx) * v01 + sx * v11);
};

const updateParticles = (sim: ConvectionSimulation, dt: number): void => {
  const { grid, particles } = sim;
  const { nx, ny, stride, vx, vy, temp } = grid;
  const speedScale = 0.14 * dt;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.prevX = p.x;
    p.prevY = p.y;

    const u = sampleGridField(vx, nx, ny, stride, p.x, p.y);
    const v = sampleGridField(vy, nx, ny, stride, p.x, p.y);
    p.temp = sampleGridField(temp, nx, ny, stride, p.x, p.y);

    p.x += u * speedScale;
    p.y += v * speedScale;

    if (p.x < 0.015) p.x = 0.015 + (0.015 - p.x) * 0.5;
    if (p.x > 0.985) p.x = 0.985 - (p.x - 0.985) * 0.5;
    if (p.y < 0.015) p.y = 0.015 + (0.015 - p.y) * 0.5;
    if (p.y > 0.985) p.y = 0.985 - (p.y - 0.985) * 0.5;

    p.age += dt;
    if (p.age >= p.maxAge) {
      const fresh = createParticle(i + Math.floor(sim.elapsedSec * 7), p.temp);
      p.x = fresh.x;
      p.y = fresh.y;
      p.prevX = fresh.x;
      p.prevY = fresh.y;
      p.age = 0;
      p.temp = sampleGridField(temp, nx, ny, stride, p.x, p.y);
    }
  }
};

export const stepConvectionSimulation = (
  sim: ConvectionSimulation,
  deltaMs: number,
  isPlaying: boolean
): void => {
  if (!isPlaying || deltaMs <= 0) return;
  const dt = Math.min(deltaMs, 40) / 1000;
  sim.elapsedSec += dt;

  const { grid } = sim;
  const { nx, ny, stride, vx, vy, vxPrev, vyPrev, temp, tempPrev, p, div } = grid;

  // 1. Heat/cool air around active appliances
  applyAppliances(sim, dt);

  // 2. Boussinesq thermal buoyancy
  applyBuoyancyAndClamp(grid, dt);

  // 3. Velocity diffuse -> project -> advect -> project
  vxPrev.set(vx);
  vyPrev.set(vy);
  diffuse(nx, ny, stride, 1, vx, vxPrev, VISCOSITY, dt);
  diffuse(nx, ny, stride, 2, vy, vyPrev, VISCOSITY, dt);
  project(nx, ny, stride, vx, vy, p, div);

  vxPrev.set(vx);
  vyPrev.set(vy);
  advect(nx, ny, stride, 1, vx, vxPrev, vxPrev, vyPrev, dt);
  advect(nx, ny, stride, 2, vy, vyPrev, vxPrev, vyPrev, dt);
  project(nx, ny, stride, vx, vy, p, div);

  // Gentle air drag damping
  const drag = Math.exp(-VELOCITY_DAMPING * dt);
  for (let i = 0; i < vx.length; i++) {
    vx[i] *= drag;
    vy[i] *= drag;
  }

  // 4. Temperature diffuse -> advect -> clamp
  tempPrev.set(temp);
  diffuse(nx, ny, stride, 0, temp, tempPrev, THERMAL_DIFFUSIVITY, dt);
  tempPrev.set(temp);
  advect(nx, ny, stride, 0, temp, tempPrev, vx, vy, dt);

  for (let i = 0; i < temp.length; i++) {
    temp[i] = Math.max(MIN_TEMP, Math.min(MAX_TEMP, temp[i]));
  }

  // 5. Update air tracer dots
  updateParticles(sim, dt);
};

export const sampleZoneTemperatures = (grid: ConvectionGrid): ZoneTemperatures => {
  const { nx, ny, stride, temp } = grid;
  const topEnd = Math.max(1, Math.floor(ny * 0.25));
  const midStart = Math.max(1, Math.floor(ny * 0.38) + 1);
  const midEnd = Math.min(ny, Math.ceil(ny * 0.62));
  const botStart = Math.max(1, ny - Math.floor(ny * 0.25) + 1);

  let topSum = 0;
  let topCount = 0;
  let midSum = 0;
  let midCount = 0;
  let botSum = 0;
  let botCount = 0;
  let totalSum = 0;
  let totalCount = 0;

  for (let j = 1; j <= ny; j++) {
    const row = j * stride;
    for (let i = 1; i <= nx; i++) {
      const val = temp[row + i];
      totalSum += val;
      totalCount += 1;

      if (j <= topEnd) {
        topSum += val;
        topCount += 1;
      }
      if (j >= midStart && j <= midEnd) {
        midSum += val;
        midCount += 1;
      }
      if (j >= botStart) {
        botSum += val;
        botCount += 1;
      }
    }
  }

  return {
    top: topCount > 0 ? topSum / topCount : 22,
    middle: midCount > 0 ? midSum / midCount : 22,
    bottom: botCount > 0 ? botSum / botCount : 22,
    average: totalCount > 0 ? totalSum / totalCount : 22,
  };
};

export const getRoomBounds = (width: number, height: number): RoomBounds => {
  const leftPad = Math.max(14, Math.min(28, width * 0.03));
  const rightPad = Math.max(58, Math.min(82, width * 0.14));
  const topPad = Math.max(16, Math.min(26, height * 0.04));
  const bottomPad = Math.max(18, Math.min(28, height * 0.05));

  return {
    left: leftPad,
    top: topPad,
    width: Math.max(120, width - leftPad - rightPad),
    height: Math.max(120, height - topPad - bottomPad),
  };
};

export const hitTestAppliance = (
  sim: ConvectionSimulation,
  canvasX: number,
  canvasY: number,
  bounds: RoomBounds
): ApplianceId | null => {
  const hitPadding = 18;
  const order: ApplianceId[] = ['ac', 'stove'];
  for (const id of order) {
    const app = sim.appliances[id];
    const { w, h } = getApplianceNormalizedSize(id);
    const boxW = w * bounds.width;
    const boxH = h * bounds.height;
    const cx = bounds.left + app.x * bounds.width;
    const cy = bounds.top + app.y * bounds.height;

    if (
      canvasX >= cx - boxW / 2 - hitPadding &&
      canvasX <= cx + boxW / 2 + hitPadding &&
      canvasY >= cy - boxH / 2 - hitPadding &&
      canvasY <= cy + boxH / 2 + hitPadding
    ) {
      return id;
    }
  }
  return null;
};

interface ColorStop {
  t: number;
  r: number;
  g: number;
  b: number;
}

const TEMP_COLOR_STOPS: readonly ColorStop[] = [
  { t: 10, r: 59, g: 130, b: 246 }, // Blue (cold)
  { t: 17, r: 56, g: 189, b: 248 }, // Cyan
  { t: 22, r: 148, g: 163, b: 184 }, // Neutral slate
  { t: 30, r: 245, g: 158, b: 11 }, // Amber
  { t: 42, r: 239, g: 68, b: 68 }, // Red (hot)
];

export const getTempRgb = (temp: number): { r: number; g: number; b: number } => {
  const first = TEMP_COLOR_STOPS[0];
  const last = TEMP_COLOR_STOPS[TEMP_COLOR_STOPS.length - 1];
  if (temp <= first.t) return { r: first.r, g: first.g, b: first.b };
  if (temp >= last.t) return { r: last.r, g: last.g, b: last.b };

  for (let i = 0; i < TEMP_COLOR_STOPS.length - 1; i++) {
    const a = TEMP_COLOR_STOPS[i];
    const b = TEMP_COLOR_STOPS[i + 1];
    if (temp >= a.t && temp <= b.t) {
      const ratio = (temp - a.t) / (b.t - a.t);
      return {
        r: Math.round(a.r + (b.r - a.r) * ratio),
        g: Math.round(a.g + (b.g - a.g) * ratio),
        b: Math.round(a.b + (b.b - a.b) * ratio),
      };
    }
  }
  return { r: 148, g: 163, b: 184 };
};

export const getTempColor = (temp: number, alpha = 1): string => {
  const { r, g, b } = getTempRgb(temp);
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
};
