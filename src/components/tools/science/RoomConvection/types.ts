export type ApplianceId = 'ac' | 'stove';

export type ConvectionPresetId = 'ac_high' | 'ac_low' | 'stove_low' | 'stove_high' | 'both';

export interface ApplianceState {
  id: ApplianceId;
  x: number;
  y: number;
  isOn: boolean;
  temp: number;
}

export interface AirParticle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  temp: number;
  age: number;
  maxAge: number;
}

export interface ConvectionGrid {
  nx: number;
  ny: number;
  stride: number;
  vx: Float32Array;
  vy: Float32Array;
  vxPrev: Float32Array;
  vyPrev: Float32Array;
  temp: Float32Array;
  tempPrev: Float32Array;
  p: Float32Array;
  div: Float32Array;
}

export interface ConvectionSimulation {
  grid: ConvectionGrid;
  appliances: Record<ApplianceId, ApplianceState>;
  particles: AirParticle[];
  roomStartTemp: number;
  elapsedSec: number;
}

export interface ZoneTemperatures {
  top: number;
  middle: number;
  bottom: number;
  average: number;
}

export interface RoomBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface RenderLabels {
  ac: string;
  stove: string;
  top: string;
  mid: string;
  floor: string;
  on: string;
  off: string;
}

export interface RenderOptions {
  showHeatmap: boolean;
  showParticles: boolean;
  showArrows: boolean;
  selectedAppliance: ApplianceId | null;
  draggingAppliance: ApplianceId | null;
  timeSec: number;
  labels: RenderLabels;
}
