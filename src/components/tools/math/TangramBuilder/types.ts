export type PieceId = 'lt1' | 'lt2' | 'mt' | 'st1' | 'st2' | 'sq' | 'para';

export type PieceKind =
  | 'largeTriangle'
  | 'mediumTriangle'
  | 'smallTriangle'
  | 'square'
  | 'parallelogram';

export interface Point {
  x: number;
  y: number;
}

export interface PieceMeta {
  kind: PieceKind;
  areaUnits: number;
  fractionLabel: string;
  vertices: Point[];
}

export interface PieceState {
  id: PieceId;
  x: number;
  y: number;
  rotation: number;
  flipped: boolean;
  zIndex: number;
}

export type PuzzleDifficulty = 'starter' | 'explorer' | 'master';

export interface PuzzleTargetPiece {
  id: PieceId;
  x: number;
  y: number;
  rotation: number;
  flipped: boolean;
}

export interface TangramPuzzle {
  id: string;
  difficulty: PuzzleDifficulty;
  solution: PuzzleTargetPiece[];
}

export type TangramMode = 'puzzle' | 'free';

export type PaletteTheme = 'bright' | 'wood' | 'contrast';

export type SymmetryOverlay = 'none' | 'vertical' | 'horizontal';

export type SnapGridMode = 'off' | 'square' | 'triangle';

export interface TangramSettings {
  mode: TangramMode;
  activePuzzleId: string;
  snapEnabled: boolean;
  guidedLines: boolean;
  fineRotation: boolean;
  symmetry: SymmetryOverlay;
  grid: SnapGridMode;
  palette: PaletteTheme;
  solvedIds: string[];
}

export interface PuzzleEvaluation {
  isSolved: boolean;
  coverage: number;
  spillover: number;
  overlap: number;
  unplacedTargetIndex: number | null;
}
