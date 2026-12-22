export type OpticsMode = 'bench' | 'snell';

export type RayMode = 'principal' | 'many';

export type ObjectShape = 'candle' | 'rocket' | 'tree' | 'arrow';

export type OpticalElementKind =
  | 'convexLens'
  | 'concaveLens'
  | 'concaveMirror'
  | 'convexMirror'
  | 'planeMirror';

export type ImageNature = 'real' | 'virtual' | 'atInfinity';
export type ImageOrientation = 'upright' | 'inverted' | 'none';
export type ImageSizeKind = 'magnified' | 'diminished' | 'sameSize' | 'none';

export interface BenchState {
  element: OpticalElementKind;
  objectDistance: number; // d_o > 0 (cm)
  objectHeight: number; // h_o > 0 (cm)
  focalMagnitude: number; // |f| > 0 (cm)
}

export interface ImageSolution {
  isLens: boolean;
  signedFocal: number; // Infinity for planeMirror
  imageDistance: number; // d_i (Infinity when at focal point)
  imageX: number; // Signed bench x coordinate (+ right, - left)
  magnification: number;
  imageHeight: number;
  nature: ImageNature;
  orientation: ImageOrientation;
  sizeKind: ImageSizeKind;
}

export interface MaterialPreset {
  id: 'air' | 'water' | 'glass' | 'diamond';
  n: number;
  color: string;
  labelDefault: string;
}

export interface SnellState {
  angleDeg: number; // incident angle from normal (0..89)
  n1: number;
  n2: number;
}

export interface SnellSolution {
  incidentDeg: number;
  reflectedDeg: number;
  refractedDeg: number | null;
  criticalDeg: number | null;
  isTir: boolean;
}

export interface OpticsSettings {
  mode: OpticsMode;
  rayMode: RayMode;
  objectShape: ObjectShape;
  showViewer: boolean;
  showPrincipalRays: boolean;
  showVirtualExtensions: boolean;
  showFocalMarkers: boolean;
  showMeasurements: boolean;
}
