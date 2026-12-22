import type {
  BenchState,
  ImageSolution,
  MaterialPreset,
  SnellSolution,
  SnellState,
} from './types';

export const MATERIAL_PRESETS: MaterialPreset[] = [
  { id: 'air', n: 1.0, color: '#e0f2fe', labelDefault: 'Air' },
  { id: 'water', n: 1.33, color: '#38bdf8', labelDefault: 'Water' },
  { id: 'glass', n: 1.52, color: '#818cf8', labelDefault: 'Glass' },
  { id: 'diamond', n: 2.42, color: '#c084fc', labelDefault: 'Diamond' },
];

export const solveOpticalBench = (state: BenchState): ImageSolution => {
  const { element, objectDistance: doVal, objectHeight: hoVal, focalMagnitude } = state;
  const isLens = element === 'convexLens' || element === 'concaveLens';

  if (element === 'planeMirror') {
    return {
      isLens: false,
      signedFocal: Infinity,
      imageDistance: -doVal,
      imageX: doVal,
      magnification: 1,
      imageHeight: hoVal,
      nature: 'virtual',
      orientation: 'upright',
      sizeKind: 'sameSize',
    };
  }

  const isConverging = element === 'convexLens' || element === 'concaveMirror';
  const f = isConverging ? Math.abs(focalMagnitude) : -Math.abs(focalMagnitude);
  const denom = doVal - f;

  if (Math.abs(denom) < 0.05) {
    return {
      isLens,
      signedFocal: f,
      imageDistance: Infinity,
      imageX: Infinity,
      magnification: Infinity,
      imageHeight: Infinity,
      nature: 'atInfinity',
      orientation: 'none',
      sizeKind: 'none',
    };
  }

  const di = (f * doVal) / denom;
  const mag = -di / doVal;
  const hi = mag * hoVal;
  const imageX = isLens ? di : -di;

  const absM = Math.abs(mag);
  const sizeKind =
    Math.abs(absM - 1) < 0.03 ? 'sameSize' : absM > 1 ? 'magnified' : 'diminished';

  return {
    isLens,
    signedFocal: f,
    imageDistance: di,
    imageX,
    magnification: mag,
    imageHeight: hi,
    nature: di > 0 ? 'real' : 'virtual',
    orientation: mag >= 0 ? 'upright' : 'inverted',
    sizeKind,
  };
};

export const solveSnell = (state: SnellState): SnellSolution => {
  const incidentDeg = Math.max(0, Math.min(89, state.angleDeg));
  const n1 = Math.max(1, state.n1);
  const n2 = Math.max(1, state.n2);
  const theta1 = (incidentDeg * Math.PI) / 180;
  const sinTheta2 = (n1 / n2) * Math.sin(theta1);

  const criticalDeg =
    n1 > n2 ? (Math.asin(n2 / n1) * 180) / Math.PI : null;

  if (sinTheta2 > 1) {
    return {
      incidentDeg,
      reflectedDeg: incidentDeg,
      refractedDeg: null,
      criticalDeg,
      isTir: true,
    };
  }

  const refractedDeg = (Math.asin(Math.max(-1, Math.min(1, sinTheta2))) * 180) / Math.PI;
  return {
    incidentDeg,
    reflectedDeg: incidentDeg,
    refractedDeg,
    criticalDeg,
    isTir: false,
  };
};

export const formatOptic = (val: number, digits = 1): string => {
  if (!Number.isFinite(val)) return '∞';
  const rounded = Number(val.toFixed(digits));
  return Object.is(rounded, -0) ? '0' : String(rounded);
};
