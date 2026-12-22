export type GridMode = 'explore' | 'challenge' | 'array';

export type CellValue = 0 | 1 | 2;

export type PaintBrush = 1 | 2 | 0;

export type UnitLabel = 'units' | 'cm' | 'm';

export type GridPresetSize = 'small' | 'medium' | 'large';

export type ShapePreset = 'rect4x3' | 'square5x5' | 'lshape';

export type BoundarySide = 'top' | 'bottom' | 'left' | 'right';

export interface BoundarySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  side: BoundarySide;
  length: number;
  midX: number;
  midY: number;
}

export interface ShapeMetrics {
  area: number;
  perimeter: number;
  isConnected: boolean;
  isRectangle: boolean;
  isSquare: boolean;
  width: number;
  height: number;
  segments: BoundarySegment[];
}

export interface GridChallenge {
  id: string;
  allowTwoColors?: boolean;
  check: (
    combined: ShapeMetrics,
    shapeA: ShapeMetrics,
    shapeB: ShapeMetrics
  ) => boolean;
}

export interface AreaPerimeterSettings {
  mode: GridMode;
  gridSize: GridPresetSize;
  unit: UnitLabel;
  showDimensions: boolean;
  showCellNumbers: boolean;
  activeChallengeId: string;
  solvedIds: string[];
}
