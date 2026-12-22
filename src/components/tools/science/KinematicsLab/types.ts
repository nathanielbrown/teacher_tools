export type KinematicsMode = 'projectile' | 'suvat';

export type GravityId = 'earth' | 'moon' | 'mars' | 'jupiter';

export interface GravityPreset {
  id: GravityId;
  g: number;
  labelDefault: string;
  color: string;
}

export interface ProjectileParams {
  speed: number; // m/s
  angleDeg: number; // degrees above horizontal
  height: number; // initial height m
  gravityId: GravityId;
}

export interface ProjectileSummary {
  gravity: number;
  vx0: number;
  vy0: number;
  flightTime: number;
  peakTime: number;
  maxHeight: number;
  range: number;
}

export interface ProjectileSample {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}

export interface GhostTrail {
  id: number;
  label: string;
  color: string;
  points: Array<{ x: number; y: number }>;
  range: number;
  maxHeight: number;
}

export interface SuvatParams {
  u: number; // initial velocity m/s
  a: number; // acceleration m/s²
  duration: number; // s
}

export interface SuvatSample {
  t: number;
  s: number;
  v: number;
  a: number;
}

export interface KinematicsSettings {
  mode: KinematicsMode;
  showVectors: boolean;
  showPredictedPath: boolean;
  slowMo: boolean;
  targetMode: boolean;
  traceMode: boolean;
}
