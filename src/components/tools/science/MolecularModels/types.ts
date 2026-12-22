export type ElementSymbol =
  | 'H'
  | 'C'
  | 'N'
  | 'O'
  | 'F'
  | 'P'
  | 'S'
  | 'Cl'
  | 'Na'
  | 'Mg';

export type BondOrder = 1 | 2 | 3;

export type DimensionMode = '3d' | '2d';

export type ToolMode = 'sandbox' | 'challenges';

export type MoleculeViewMode =
  | 'ball_stick'
  | 'space_filling'
  | 'stick'
  | 'structural'
  | 'lewis';

export type CameraPresetId = 'iso' | 'front' | 'top' | 'side';

export type InteractionMode = 'build' | 'move' | 'erase';

export type MoleculeCategory =
  | 'acid'
  | 'base'
  | 'salt'
  | 'neutral'
  | 'reactive'
  | 'fuel'
  | 'gas';

export type GeometryShapeId =
  | 'linear'
  | 'bent'
  | 'trigonal_planar'
  | 'trigonal_pyramidal'
  | 'tetrahedral';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ElementDef {
  symbol: ElementSymbol;
  atomicNumber: number;
  maxValence: number;
  valenceElectrons: number;
  lonePairs: number;
  covalentRadius: number;
  vdwRadius: number;
  color: string;
  highlightColor: string;
  strokeColor: string;
  textColor: string;
  isMetal: boolean;
}

export interface AtomNode {
  id: string;
  element: ElementSymbol;
  x: number;
  y: number;
  z: number;
}

export interface BondEdge {
  id: string;
  from: string;
  to: string;
  order: BondOrder;
}

export interface MoleculeState {
  atoms: AtomNode[];
  bonds: BondEdge[];
}

export interface CameraState {
  yaw: number;
  pitch: number;
  zoom: number;
}

export interface ProjectedAtom {
  atom: AtomNode;
  sx: number;
  sy: number;
  depth: number;
  scale: number;
  radiusPx: number;
}

export interface PresetMolecule {
  id: string;
  formula: string;
  category: MoleculeCategory;
  state: MoleculeState;
}

export interface RecognizedMolecule {
  id: string;
  formula: string;
  category: MoleculeCategory;
  isUnstableMolecule?: boolean;
}

export interface MoleculeChallenge {
  id: string;
  targetMoleculeId: string;
  targetFormula: string;
  category: MoleculeCategory;
}

export interface MoleculeAnalysis {
  formula: string;
  atomCount: number;
  bondCount: number;
  openValenceCount: number;
  componentCount: number;
  isComplete: boolean;
  recognized: RecognizedMolecule | null;
  category: MoleculeCategory | null;
  unstableAtomIds: string[];
  hasUnstableAtoms: boolean;
  isReactiveMolecule: boolean;
  hasIonicBonds: boolean;
  geometryShape: GeometryShapeId | null;
}

export interface RenderOptions {
  state: MoleculeState;
  dimension: DimensionMode;
  positions2d: Record<string, Point2D>;
  camera: CameraState;
  width: number;
  height: number;
  viewMode: MoleculeViewMode;
  isDark: boolean;
  showLabels: boolean;
  showOpenBonds: boolean;
  showLonePairs: boolean;
  showAngles: boolean;
  unstableAtomIds: Set<string>;
  moleculeCategory: MoleculeCategory | null;
  isCompleteMolecule: boolean;
  isReactiveMolecule: boolean;
  pulsePhase: number;
  selectedAtomId: string | null;
  hoverAtomId: string | null;
  hoverBondId: string | null;
  dragBondFromAtomId: string | null;
  dragPointer: { x: number; y: number } | null;
}
