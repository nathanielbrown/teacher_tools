export type FluidId = 'water' | 'saltwater' | 'oil' | 'honey';

export type MaterialKind =
  | 'wood'
  | 'plastic'
  | 'organic'
  | 'water'
  | 'wax'
  | 'clay'
  | 'glass'
  | 'rock'
  | 'metal'
  | 'custom';

export type SinkOrFloatMode = 'predict' | 'custom';

export type PredictionChoice = 'float' | 'sink';

export interface TestObjectSpec {
  id: string;
  emoji: string;
  material: MaterialKind;
  massG: number;
  volumeCm3: number;
  density: number;
  color: string;
  visualRadius: number;
}

export interface FluidSpec {
  id: FluidId;
  density: number;
  viscosity: number;
  fillColor: string;
  surfaceColor: string;
}

export interface TankBody {
  instanceId: string;
  spec: TestObjectSpec;
  x: number;
  y: number;
  vy: number;
  radius: number;
  hasSplashed: boolean;
  outcome: PredictionChoice;
  predicted?: PredictionChoice;
  predictionCorrect?: boolean;
}

export interface SplashRing {
  id: string;
  x: number;
  y: number;
  age: number;
}

export interface SinkOrFloatSettings {
  mode: SinkOrFloatMode;
  fluidId: FluidId;
  requirePrediction: boolean;
  showDensity: boolean;
  showForceArrows: boolean;
}
