import type {
  GravityId,
  GravityPreset,
  ProjectileParams,
  ProjectileSample,
  ProjectileSummary,
  SuvatParams,
  SuvatSample,
} from './types';

export const GRAVITY_PRESETS: GravityPreset[] = [
  { id: 'earth', g: 9.81, labelDefault: 'Earth', color: '#3b82f6' },
  { id: 'moon', g: 1.62, labelDefault: 'Moon', color: '#94a3b8' },
  { id: 'mars', g: 3.71, labelDefault: 'Mars', color: '#ef4444' },
  { id: 'jupiter', g: 24.79, labelDefault: 'Jupiter', color: '#f59e0b' },
];

export const TRAIL_COLORS = ['#8b5cf6', '#10b981', '#f59e0b', '#ec4899'];

export const getGravity = (id: GravityId): number =>
  GRAVITY_PRESETS.find((p) => p.id === id)?.g ?? 9.81;

export const solveProjectile = (params: ProjectileParams): ProjectileSummary => {
  const g = getGravity(params.gravityId);
  const rad = (params.angleDeg * Math.PI) / 180;
  const vx0 = params.speed * Math.cos(rad);
  const vy0 = params.speed * Math.sin(rad);
  const h0 = Math.max(0, params.height);

  const disc = Math.max(0, vy0 * vy0 + 2 * g * h0);
  const flightTime = (vy0 + Math.sqrt(disc)) / g;
  const peakTime = Math.max(0, vy0 / g);
  const maxHeight =
    h0 + vy0 * peakTime - 0.5 * g * peakTime * peakTime;
  const range = vx0 * flightTime;

  return { gravity: g, vx0, vy0, flightTime, peakTime, maxHeight, range };
};

export const sampleProjectileAt = (
  params: ProjectileParams,
  t: number
): ProjectileSample => {
  const summary = solveProjectile(params);
  const clampedT = Math.max(0, Math.min(summary.flightTime, t));
  const x = summary.vx0 * clampedT;
  const rawY =
    params.height +
    summary.vy0 * clampedT -
    0.5 * summary.gravity * clampedT * clampedT;
  const y = Math.max(0, rawY);
  const vx = summary.vx0;
  const vy = summary.vy0 - summary.gravity * clampedT;
  const speed = Math.hypot(vx, vy);
  return { t: clampedT, x, y, vx, vy, speed };
};

export const buildTrajectoryPoints = (
  params: ProjectileParams,
  steps = 80
): Array<{ x: number; y: number }> => {
  const summary = solveProjectile(params);
  if (summary.flightTime <= 0) return [{ x: 0, y: params.height }];
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * summary.flightTime;
    const pt = sampleProjectileAt(params, t);
    return { x: pt.x, y: pt.y };
  });
};

export const isTargetHit = (
  range: number,
  targetX: number,
  tolerance = 3.5
): boolean => Math.abs(range - targetX) <= tolerance;

export const sampleSuvatAt = (params: SuvatParams, t: number): SuvatSample => {
  const clampedT = Math.max(0, Math.min(params.duration, t));
  const s = params.u * clampedT + 0.5 * params.a * clampedT * clampedT;
  const v = params.u + params.a * clampedT;
  return { t: clampedT, s, v, a: params.a };
};

export const buildSuvatSeries = (
  params: SuvatParams,
  steps = 60
): SuvatSample[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * params.duration;
    return sampleSuvatAt(params, t);
  });

export const formatNum = (val: number, digits = 2): string => {
  if (!Number.isFinite(val)) return '0';
  const rounded = Number(val.toFixed(digits));
  return Object.is(rounded, -0) ? '0' : String(rounded);
};
