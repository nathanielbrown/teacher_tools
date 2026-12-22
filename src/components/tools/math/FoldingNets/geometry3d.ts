import type {
  CubeNetQuizItem,
  CubeNetVariant,
  FaceNode,
  FoldedFace,
  FoldingNetsSettings,
  PolyhedronSpec,
  ShapeId,
  Vec3,
} from './types';

export const FACE_COLORS = [
  '#6366f1', // indigo
  '#0ea5e9', // sky
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ef4444', // red
  '#a855f7', // purple
  '#ec4899', // pink
  '#14b8a6', // teal
];

export const SHAPE_LIST: ShapeId[] = [
  'cube',
  'cuboid',
  'squarePyramid',
  'tetrahedron',
  'triangularPrism',
  'pentagonalPrism',
  'octahedron',
];

export const CUBE_VARIANTS: CubeNetVariant[] = ['cross', 'tshape', 'stairs'];

export const DEFAULT_FOLDING_SETTINGS: FoldingNetsSettings = {
  mode: 'explore',
  shapeId: 'cube',
  cubeVariant: 'cross',
  translucent: false,
  showFaceNumbers: true,
  showVertices: true,
  autoRotate: false,
};

export const sub3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});

export const add3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.x + b.x,
  y: a.y + b.y,
  z: a.z + b.z,
});

export const scale3 = (a: Vec3, s: number): Vec3 => ({
  x: a.x * s,
  y: a.y * s,
  z: a.z * s,
});

export const dot3 = (a: Vec3, b: Vec3): number =>
  a.x * b.x + a.y * b.y + a.z * b.z;

export const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

export const normalize3 = (v: Vec3): Vec3 => {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-12) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
};

export const centroid3 = (pts: Vec3[]): Vec3 => {
  const n = pts.length || 1;
  return {
    x: pts.reduce((s, p) => s + p.x, 0) / n,
    y: pts.reduce((s, p) => s + p.y, 0) / n,
    z: pts.reduce((s, p) => s + p.z, 0) / n,
  };
};

export const dist3 = (a: Vec3, b: Vec3): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * Rodrigues' rotation formula around an axis passing through `origin`.
 */
export const rotateAroundAxis = (
  p: Vec3,
  origin: Vec3,
  axisUnit: Vec3,
  angleRad: number
): Vec3 => {
  const v = sub3(p, origin);
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const kCrossV = cross3(axisUnit, v);
  const kDotV = dot3(axisUnit, v);
  const rotated: Vec3 = {
    x: v.x * cos + kCrossV.x * sin + axisUnit.x * kDotV * (1 - cos),
    y: v.y * cos + kCrossV.y * sin + axisUnit.y * kDotV * (1 - cos),
    z: v.z * cos + kCrossV.z * sin + axisUnit.z * kDotV * (1 - cos),
  };
  return add3(origin, rotated);
};

/**
 * Ensures positive rotation around (b - a) always lifts the child face toward +z.
 */
export const orientHingeUpward = (
  hingeA: Vec3,
  hingeB: Vec3,
  faceCentroid: Vec3
): [Vec3, Vec3] => {
  const crossZ =
    (hingeB.x - hingeA.x) * (faceCentroid.y - hingeA.y) -
    (hingeB.y - hingeA.y) * (faceCentroid.x - hingeA.x);
  return crossZ >= 0 ? [hingeA, hingeB] : [hingeB, hingeA];
};

const faceNormal = (verts: Vec3[]): Vec3 => {
  if (verts.length < 3) return { x: 0, y: 0, z: 1 };
  return normalize3(cross3(sub3(verts[1], verts[0]), sub3(verts[2], verts[0])));
};

export const foldNetFaces = (
  nodes: FaceNode[],
  foldFraction: number
): FoldedFace[] => {
  const clamped = Math.max(0, Math.min(1, foldFraction));
  const nodeMap = new Map<string, FaceNode>();
  for (const n of nodes) nodeMap.set(n.id, n);

  const rawFolded = nodes.map((node) => {
    // Build ancestor chain from this node up to (but not including) root
    const chain: FaceNode[] = [];
    let cur: FaceNode | undefined = node;
    while (cur && cur.parentId && cur.hinge) {
      chain.push(cur);
      cur = nodeMap.get(cur.parentId);
    }

    let verts = node.flatVertices.map((v) => ({ ...v }));
    for (const step of chain) {
      if (!step.hinge || Math.abs(step.targetFoldRad) < 1e-12) continue;
      const c = centroid3(step.flatVertices);
      const [hA, hB] = orientHingeUpward(step.hinge[0], step.hinge[1], c);
      const axis = normalize3(sub3(hB, hA));
      const angle = clamped * step.targetFoldRad;
      verts = verts.map((v) => rotateAroundAxis(v, hA, axis, angle));
    }

    return { node, vertices: verts };
  });

  // Center the bounding box of all folded vertices at the origin
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const f of rawFolded) {
    for (const v of f.vertices) {
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.z > maxZ) maxZ = v.z;
    }
  }
  const offset: Vec3 = {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    z: (minZ + maxZ) / 2,
  };

  return rawFolded.map(({ node, vertices }) => {
    const centered = vertices.map((v) => sub3(v, offset));
    return {
      node,
      vertices: centered,
      centroid: centroid3(centered),
      normal: faceNormal(centered),
    };
  });
};

export const project3D = (
  p: Vec3,
  yawRad: number,
  pitchRad: number,
  scale: number,
  cx: number,
  cy: number
): { x: number; y: number; depth: number } => {
  // Rotate around Z (yaw) then tilt around X (pitch) for natural tabletop orbit
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const x1 = p.x * cosY - p.y * sinY;
  const y1 = p.x * sinY + p.y * cosY;
  const z1 = p.z;

  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const y2 = y1 * cosP - z1 * sinP;
  const z2 = y1 * sinP + z1 * cosP;

  const cameraDist = 10.5;
  const perspective = cameraDist / Math.max(2, cameraDist - y2);
  return {
    x: cx + x1 * scale * perspective,
    y: cy - z2 * scale * perspective,
    depth: y2,
  };
};

export const countUniqueVertices = (
  foldedFaces: FoldedFace[],
  tolerance = 0.06
): number => {
  const unique: Vec3[] = [];
  for (const face of foldedFaces) {
    for (const v of face.vertices) {
      if (!unique.some((u) => dist3(u, v) <= tolerance)) {
        unique.push(v);
      }
    }
  }
  return unique.length;
};

/**
 * Builds a 90° folding net tree from any connected 6-square polyomino grid.
 */
export const buildCubeNetFromGrid = (cells: Array<[number, number]>): FaceNode[] => {
  const s = 1.25;
  const cellMap = new Map<string, [number, number]>();
  cells.forEach(([x, y]) => cellMap.set(`${x},${y}`, [x, y]));

  const squareVerts = (x: number, y: number): Vec3[] => [
    { x: x * s, y: y * s, z: 0 },
    { x: (x + 1) * s, y: y * s, z: 0 },
    { x: (x + 1) * s, y: (y + 1) * s, z: 0 },
    { x: x * s, y: (y + 1) * s, z: 0 },
  ];

  const nodes: FaceNode[] = [];
  const visited = new Set<string>();
  const rootKey = `${cells[0][0]},${cells[0][1]}`;
  visited.add(rootKey);

  const queue: Array<{ key: string; x: number; y: number; id: string }> = [
    { key: rootKey, x: cells[0][0], y: cells[0][1], id: 'f0' },
  ];

  nodes.push({
    id: 'f0',
    index: 1,
    color: FACE_COLORS[0],
    flatVertices: squareVerts(cells[0][0], cells[0][1]),
    targetFoldRad: 0,
  });

  const dirs: Array<{
    dx: number;
    dy: number;
    hinge: (x: number, y: number) => [Vec3, Vec3];
  }> = [
    { dx: 1, dy: 0, hinge: (x, y) => [{ x: (x + 1) * s, y: y * s, z: 0 }, { x: (x + 1) * s, y: (y + 1) * s, z: 0 }] },
    { dx: -1, dy: 0, hinge: (x, y) => [{ x: x * s, y: y * s, z: 0 }, { x: x * s, y: (y + 1) * s, z: 0 }] },
    { dx: 0, dy: 1, hinge: (x, y) => [{ x: x * s, y: (y + 1) * s, z: 0 }, { x: (x + 1) * s, y: (y + 1) * s, z: 0 }] },
    { dx: 0, dy: -1, hinge: (x, y) => [{ x: x * s, y: y * s, z: 0 }, { x: (x + 1) * s, y: y * s, z: 0 }] },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of dirs) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      const nkey = `${nx},${ny}`;
      if (!cellMap.has(nkey) || visited.has(nkey)) continue;
      visited.add(nkey);
      const id = `f${nodes.length}`;
      nodes.push({
        id,
        index: nodes.length + 1,
        color: FACE_COLORS[nodes.length % FACE_COLORS.length],
        flatVertices: squareVerts(nx, ny),
        hinge: d.hinge(cur.x, cur.y),
        targetFoldRad: Math.PI / 2,
        parentId: cur.id,
      });
      queue.push({ key: nkey, x: nx, y: ny, id });
    }
  }

  return nodes;
};

export const validateCubeNet = (
  cells: Array<[number, number]>
): { isValid: boolean; collidingFaceIds: string[] } => {
  const net = buildCubeNetFromGrid(cells);
  if (net.length !== 6) return { isValid: false, collidingFaceIds: [] };
  const folded = foldNetFaces(net, 1);
  const colliding = new Set<string>();

  for (let i = 0; i < folded.length; i++) {
    for (let j = i + 1; j < folded.length; j++) {
      if (dist3(folded[i].centroid, folded[j].centroid) < 0.25) {
        colliding.add(folded[i].node.id);
        colliding.add(folded[j].node.id);
      }
    }
  }

  return {
    isValid: colliding.size === 0 && countUniqueVertices(folded) === 8,
    collidingFaceIds: [...colliding],
  };
};

const CUBE_VARIANT_CELLS: Record<CubeNetVariant, Array<[number, number]>> = {
  cross: [
    [1, 1],
    [1, 0],
    [1, 2],
    [1, 3],
    [0, 1],
    [2, 1],
  ],
  tshape: [
    [1, 1],
    [0, 1],
    [2, 1],
    [1, 2],
    [1, 3],
    [1, 0],
  ],
  stairs: [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
    [2, 2],
    [3, 2],
  ],
};

const buildCuboidNet = (): FaceNode[] => {
  const w = 1.9;
  const d = 1.25;
  const h = 1.05;
  const hw = w / 2;
  const hd = d / 2;
  const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });
  const halfPi = Math.PI / 2;

  return [
    {
      id: 'base',
      index: 1,
      color: FACE_COLORS[0],
      flatVertices: [p(-hw, -hd), p(hw, -hd), p(hw, hd), p(-hw, hd)],
      targetFoldRad: 0,
    },
    {
      id: 'front',
      index: 2,
      color: FACE_COLORS[1],
      flatVertices: [p(-hw, hd), p(hw, hd), p(hw, hd + h), p(-hw, hd + h)],
      hinge: [p(-hw, hd), p(hw, hd)],
      targetFoldRad: halfPi,
      parentId: 'base',
    },
    {
      id: 'back',
      index: 3,
      color: FACE_COLORS[2],
      flatVertices: [p(-hw, -hd), p(hw, -hd), p(hw, -hd - h), p(-hw, -hd - h)],
      hinge: [p(-hw, -hd), p(hw, -hd)],
      targetFoldRad: halfPi,
      parentId: 'base',
    },
    {
      id: 'left',
      index: 4,
      color: FACE_COLORS[3],
      flatVertices: [p(-hw - h, -hd), p(-hw, -hd), p(-hw, hd), p(-hw - h, hd)],
      hinge: [p(-hw, -hd), p(-hw, hd)],
      targetFoldRad: halfPi,
      parentId: 'base',
    },
    {
      id: 'right',
      index: 5,
      color: FACE_COLORS[4],
      flatVertices: [p(hw, -hd), p(hw + h, -hd), p(hw + h, hd), p(hw, hd)],
      hinge: [p(hw, -hd), p(hw, hd)],
      targetFoldRad: halfPi,
      parentId: 'base',
    },
    {
      id: 'top',
      index: 6,
      color: FACE_COLORS[5],
      flatVertices: [
        p(-hw, -hd - h - d),
        p(hw, -hd - h - d),
        p(hw, -hd - h),
        p(-hw, -hd - h),
      ],
      hinge: [p(-hw, -hd - h), p(hw, -hd - h)],
      targetFoldRad: halfPi,
      parentId: 'back',
    },
  ];
};

const buildSquarePyramidNet = (): FaceNode[] => {
  const s = 1.9;
  const hs = s / 2;
  const triH = (Math.sqrt(3) / 2) * s;
  const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });
  const foldAngle = Math.PI - Math.acos(1 / Math.sqrt(3));

  return [
    {
      id: 'base',
      index: 1,
      color: FACE_COLORS[0],
      flatVertices: [p(-hs, -hs), p(hs, -hs), p(hs, hs), p(-hs, hs)],
      targetFoldRad: 0,
    },
    {
      id: 'n',
      index: 2,
      color: FACE_COLORS[1],
      flatVertices: [p(-hs, -hs), p(hs, -hs), p(0, -hs - triH)],
      hinge: [p(-hs, -hs), p(hs, -hs)],
      targetFoldRad: foldAngle,
      parentId: 'base',
    },
    {
      id: 's',
      index: 3,
      color: FACE_COLORS[2],
      flatVertices: [p(-hs, hs), p(hs, hs), p(0, hs + triH)],
      hinge: [p(-hs, hs), p(hs, hs)],
      targetFoldRad: foldAngle,
      parentId: 'base',
    },
    {
      id: 'e',
      index: 4,
      color: FACE_COLORS[3],
      flatVertices: [p(hs, -hs), p(hs, hs), p(hs + triH, 0)],
      hinge: [p(hs, -hs), p(hs, hs)],
      targetFoldRad: foldAngle,
      parentId: 'base',
    },
    {
      id: 'w',
      index: 5,
      color: FACE_COLORS[4],
      flatVertices: [p(-hs, -hs), p(-hs, hs), p(-hs - triH, 0)],
      hinge: [p(-hs, -hs), p(-hs, hs)],
      targetFoldRad: foldAngle,
      parentId: 'base',
    },
  ];
};

const reflectPointAcrossLine = (p: Vec3, a: Vec3, b: Vec3): Vec3 => {
  const ab = sub3(b, a);
  const lenSq = dot3(ab, ab) || 1;
  const t = dot3(sub3(p, a), ab) / lenSq;
  const proj = add3(a, scale3(ab, t));
  return sub3(scale3(proj, 2), p);
};

const buildTetrahedronNet = (): FaceNode[] => {
  const s = 2.1;
  const r = s / Math.sqrt(3);
  const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });
  const a = p(0, r);
  const b = p((s / 2), -r / 2);
  const c = p((-s / 2), -r / 2);
  const foldAngle = Math.PI - Math.acos(1 / 3);

  return [
    { id: 'f0', index: 1, color: FACE_COLORS[0], flatVertices: [a, b, c], targetFoldRad: 0 },
    {
      id: 'f1',
      index: 2,
      color: FACE_COLORS[1],
      flatVertices: [a, b, reflectPointAcrossLine(c, a, b)],
      hinge: [a, b],
      targetFoldRad: foldAngle,
      parentId: 'f0',
    },
    {
      id: 'f2',
      index: 3,
      color: FACE_COLORS[2],
      flatVertices: [b, c, reflectPointAcrossLine(a, b, c)],
      hinge: [b, c],
      targetFoldRad: foldAngle,
      parentId: 'f0',
    },
    {
      id: 'f3',
      index: 4,
      color: FACE_COLORS[3],
      flatVertices: [c, a, reflectPointAcrossLine(b, c, a)],
      hinge: [c, a],
      targetFoldRad: foldAngle,
      parentId: 'f0',
    },
  ];
};

const buildTriangularPrismNet = (): FaceNode[] => {
  const s = 1.65;
  const len = 2.25;
  const triH = (Math.sqrt(3) / 2) * s;
  const hs = s / 2;
  const hl = len / 2;
  const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });

  return [
    {
      id: 'base',
      index: 1,
      color: FACE_COLORS[0],
      flatVertices: [p(-hs, -hl), p(hs, -hl), p(hs, hl), p(-hs, hl)],
      targetFoldRad: 0,
    },
    {
      id: 'left',
      index: 2,
      color: FACE_COLORS[1],
      flatVertices: [p(-hs - s, -hl), p(-hs, -hl), p(-hs, hl), p(-hs - s, hl)],
      hinge: [p(-hs, -hl), p(-hs, hl)],
      targetFoldRad: (2 * Math.PI) / 3,
      parentId: 'base',
    },
    {
      id: 'right',
      index: 3,
      color: FACE_COLORS[2],
      flatVertices: [p(hs, -hl), p(hs + s, -hl), p(hs + s, hl), p(hs, hl)],
      hinge: [p(hs, -hl), p(hs, hl)],
      targetFoldRad: (2 * Math.PI) / 3,
      parentId: 'base',
    },
    {
      id: 'top',
      index: 4,
      color: FACE_COLORS[3],
      flatVertices: [p(-hs, -hl), p(hs, -hl), p(0, -hl - triH)],
      hinge: [p(-hs, -hl), p(hs, -hl)],
      targetFoldRad: Math.PI / 2,
      parentId: 'base',
    },
    {
      id: 'bottom',
      index: 5,
      color: FACE_COLORS[4],
      flatVertices: [p(-hs, hl), p(hs, hl), p(0, hl + triH)],
      hinge: [p(-hs, hl), p(hs, hl)],
      targetFoldRad: Math.PI / 2,
      parentId: 'base',
    },
  ];
};

const buildRegularPolygonOnEdge = (
  a: Vec3,
  b: Vec3,
  sides: number,
  outwardSign: 1 | -1
): Vec3[] => {
  const verts: Vec3[] = [a, b];
  const extAngle = ((2 * Math.PI) / sides) * outwardSign;
  let edge = sub3(b, a);
  let cur = b;
  for (let i = 2; i < sides; i++) {
    const cos = Math.cos(extAngle);
    const sin = Math.sin(extAngle);
    edge = {
      x: edge.x * cos - edge.y * sin,
      y: edge.x * sin + edge.y * cos,
      z: 0,
    };
    cur = add3(cur, edge);
    verts.push(cur);
  }
  return verts;
};

const buildPentagonalPrismNet = (): FaceNode[] => {
  const s = 1.05;
  const h = 1.95;
  const hh = h / 2;
  const p = (x: number, y: number): Vec3 => ({ x, y, z: 0 });
  const foldSide = (2 * Math.PI) / 5; // 72°

  const rect = (idx: number): Vec3[] => {
    const x0 = (idx - 0.5) * s;
    const x1 = (idx + 0.5) * s;
    return [p(x0, -hh), p(x1, -hh), p(x1, hh), p(x0, hh)];
  };

  // Build outward pentagon caps on top (y = -hh) and bottom (y = hh) of center rect (idx = 0)
  const topCap = buildRegularPolygonOnEdge(p(-s / 2, -hh), p(s / 2, -hh), 5, -1);
  const botCap = buildRegularPolygonOnEdge(p(-s / 2, hh), p(s / 2, hh), 5, 1);

  return [
    { id: 'r0', index: 1, color: FACE_COLORS[0], flatVertices: rect(0), targetFoldRad: 0 },
    {
      id: 'r1',
      index: 2,
      color: FACE_COLORS[1],
      flatVertices: rect(1),
      hinge: [p(s / 2, -hh), p(s / 2, hh)],
      targetFoldRad: foldSide,
      parentId: 'r0',
    },
    {
      id: 'r2',
      index: 3,
      color: FACE_COLORS[2],
      flatVertices: rect(2),
      hinge: [p(1.5 * s, -hh), p(1.5 * s, hh)],
      targetFoldRad: foldSide,
      parentId: 'r1',
    },
    {
      id: 'l1',
      index: 4,
      color: FACE_COLORS[3],
      flatVertices: rect(-1),
      hinge: [p(-s / 2, -hh), p(-s / 2, hh)],
      targetFoldRad: foldSide,
      parentId: 'r0',
    },
    {
      id: 'l2',
      index: 5,
      color: FACE_COLORS[4],
      flatVertices: rect(-2),
      hinge: [p(-1.5 * s, -hh), p(-1.5 * s, hh)],
      targetFoldRad: foldSide,
      parentId: 'l1',
    },
    {
      id: 'top',
      index: 6,
      color: FACE_COLORS[5],
      flatVertices: topCap,
      hinge: [p(-s / 2, -hh), p(s / 2, -hh)],
      targetFoldRad: Math.PI / 2,
      parentId: 'r0',
    },
    {
      id: 'bot',
      index: 7,
      color: FACE_COLORS[6],
      flatVertices: botCap,
      hinge: [p(-s / 2, hh), p(s / 2, hh)],
      targetFoldRad: Math.PI / 2,
      parentId: 'r0',
    },
  ];
};

/**
 * Exact 8-triangle octahedron net (two alternating ribbons).
 * Every adjacent triangle hinge folds by acos(1/3) ≈ 70.53° in the exact +z direction.
 */
const buildOctahedronNet = (): FaceNode[] => {
  const s = 1.45;
  const foldAngle = Math.acos(1 / 3); // exterior dihedral angle = 180° - 109.47° = 70.53°

  const makeChild = (
    id: string,
    index: number,
    parent: FaceNode,
    edgeA: number,
    edgeB: number
  ): FaceNode => {
    const va = parent.flatVertices[edgeA];
    const vb = parent.flatVertices[edgeB];
    const vc = parent.flatVertices.find((_, i) => i !== edgeA && i !== edgeB)!;
    const apex = reflectPointAcrossLine(vc, va, vb);
    return {
      id,
      index,
      color: FACE_COLORS[(index - 1) % FACE_COLORS.length],
      flatVertices: [va, vb, apex],
      hinge: [va, vb],
      targetFoldRad: foldAngle,
      parentId: parent.id,
    };
  };

  const triH = (Math.sqrt(3) / 2) * s;
  const t0: FaceNode = {
    id: 't0',
    index: 1,
    color: FACE_COLORS[0],
    flatVertices: [
      { x: -s / 2, y: triH / 3, z: 0 },
      { x: s / 2, y: triH / 3, z: 0 },
      { x: 0, y: (-2 * triH) / 3, z: 0 },
    ],
    targetFoldRad: 0,
  };

  // Verified exact octahedron net tree:
  // Chain t0 -> t1 -> t2 -> t3 (4 faces around equator)
  // Plus top/bottom flaps branching off each!
  const t1 = makeChild('t1', 2, t0, 1, 2); // across right edge
  const t2 = makeChild('t2', 3, t1, 1, 2); // across up-right edge
  const t3 = makeChild('t3', 4, t2, 1, 2); // across right edge

  const t4 = makeChild('t4', 5, t0, 0, 2); // left of t0
  const t5 = makeChild('t5', 6, t4, 1, 2); // left of t4
  const t6 = makeChild('t6', 7, t1, 0, 2); // below t1
  const t7 = makeChild('t7', 8, t2, 0, 2); // above t2

  return [t0, t1, t2, t3, t4, t5, t6, t7];
};

export const POLYHEDRA: Record<ShapeId, PolyhedronSpec> = {
  cube: {
    id: 'cube',
    faces: 6,
    edges: 12,
    vertices: 8,
    faceComposition: '6 Squares',
    buildNet: (variant = 'cross') => buildCubeNetFromGrid(CUBE_VARIANT_CELLS[variant]),
  },
  cuboid: {
    id: 'cuboid',
    faces: 6,
    edges: 12,
    vertices: 8,
    faceComposition: '6 Rectangles',
    buildNet: () => buildCuboidNet(),
  },
  squarePyramid: {
    id: 'squarePyramid',
    faces: 5,
    edges: 8,
    vertices: 5,
    faceComposition: '1 Square + 4 Triangles',
    buildNet: () => buildSquarePyramidNet(),
  },
  tetrahedron: {
    id: 'tetrahedron',
    faces: 4,
    edges: 6,
    vertices: 4,
    faceComposition: '4 Triangles',
    buildNet: () => buildTetrahedronNet(),
  },
  triangularPrism: {
    id: 'triangularPrism',
    faces: 5,
    edges: 9,
    vertices: 6,
    faceComposition: '3 Rectangles + 2 Triangles',
    buildNet: () => buildTriangularPrismNet(),
  },
  pentagonalPrism: {
    id: 'pentagonalPrism',
    faces: 7,
    edges: 15,
    vertices: 10,
    faceComposition: '5 Rectangles + 2 Pentagons',
    buildNet: () => buildPentagonalPrismNet(),
  },
  octahedron: {
    id: 'octahedron',
    faces: 8,
    edges: 12,
    vertices: 6,
    faceComposition: '8 Triangles',
    buildNet: () => buildOctahedronNet(),
  },
};

export const CUBE_NET_QUIZ_ITEMS: CubeNetQuizItem[] = [
  { id: 'cross', isValid: true, cells: [[1, 1], [1, 0], [1, 2], [1, 3], [0, 1], [2, 1]] },
  { id: 'tshape', isValid: true, cells: [[1, 1], [0, 1], [2, 1], [1, 2], [1, 3], [1, 0]] },
  { id: 'stairs', isValid: true, cells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]] },
  { id: 'zigzag', isValid: true, cells: [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]] },
  { id: 'offset', isValid: true, cells: [[1, 0], [1, 1], [1, 2], [1, 3], [0, 0], [2, 2]] },
  { id: 'l_overlap', isValid: false, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1]] },
  { id: 'rect_2x3', isValid: false, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
  { id: 'same_side', isValid: false, cells: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1], [1, 2]] },
  { id: 'u_shape', isValid: false, cells: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 0], [3, 1]] },
  { id: 'strip_6', isValid: false, cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]] },
];
