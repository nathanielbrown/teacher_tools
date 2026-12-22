export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type ShapeId =
  | 'cube'
  | 'cuboid'
  | 'squarePyramid'
  | 'tetrahedron'
  | 'triangularPrism'
  | 'pentagonalPrism'
  | 'octahedron';

export type CubeNetVariant = 'cross' | 'tshape' | 'stairs';

export type FoldingMode = 'explore' | 'quiz';

export interface FaceNode {
  id: string;
  index: number;
  color: string;
  flatVertices: Vec3[];
  hinge?: [Vec3, Vec3];
  /** Fold angle in radians (positive lifts child face toward +z) */
  targetFoldRad: number;
  parentId?: string;
}

export interface FoldedFace {
  node: FaceNode;
  vertices: Vec3[];
  centroid: Vec3;
  normal: Vec3;
}

export interface PolyhedronSpec {
  id: ShapeId;
  faces: number;
  edges: number;
  vertices: number;
  faceComposition: string;
  buildNet: (variant?: CubeNetVariant) => FaceNode[];
}

export interface CubeNetQuizItem {
  id: string;
  cells: Array<[number, number]>;
  isValid: boolean;
}

export interface FoldingNetsSettings {
  mode: FoldingMode;
  shapeId: ShapeId;
  cubeVariant: CubeNetVariant;
  translucent: boolean;
  showFaceNumbers: boolean;
  showVertices: boolean;
  autoRotate: boolean;
}
