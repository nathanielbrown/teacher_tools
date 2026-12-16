export type BoardShape = 'square' | 'circle';

export type GridSize = 5 | 7 | 10;

export type SymmetryAxis = 'none' | 'vertical' | 'horizontal';

export interface Peg {
  index: number;
  x: number;
  y: number;
  gx: number;
  gy: number;
  label: string;
}

export interface RubberBand {
  id: string;
  pegs: number[];
  color: string;
}

export interface GeoboardState {
  boardShape: BoardShape;
  gridSize: GridSize;
  bands: RubberBand[];
  showGrid: boolean;
  showCoordinates: boolean;
  showMeasurements: boolean;
  fillBands: boolean;
  symmetryAxis: SymmetryAxis;
}

export type PolygonKind =
  | 'point'
  | 'line'
  | 'crossed'
  | 'triangle'
  | 'square'
  | 'rectangle'
  | 'quad'
  | 'pentagon'
  | 'hexagon'
  | 'polygon';

export interface BandMetrics {
  kind: PolygonKind;
  area: number | null;
  perimeter: number;
  sides: number;
  isCrossed: boolean;
}
