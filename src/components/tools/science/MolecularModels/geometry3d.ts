import { ELEMENTS, getAtomNeighbors, idealBondLength } from './chemistry';
import type {
  AtomNode,
  BondEdge,
  CameraPresetId,
  CameraState,
  ElementSymbol,
  MoleculeState,
  MoleculeViewMode,
  ProjectedAtom,
  Vec3,
} from './types';

export const CAMERA_PRESETS: Record<CameraPresetId, { yaw: number; pitch: number }> = {
  iso: { yaw: 0.55, pitch: 0.35 },
  front: { yaw: 0, pitch: 0 },
  top: { yaw: 0, pitch: Math.PI / 2 - 0.001 },
  side: { yaw: Math.PI / 2, pitch: 0 },
};

export const getIdealBondAngleRad = (
  element: ElementSymbol,
  neighborCount: number
): number => {
  const lonePairs = ELEMENTS[element].lonePairs;
  if (neighborCount === 2) {
    if (lonePairs === 0) return Math.PI;
    if (lonePairs === 1) return (118 * Math.PI) / 180;
    return (104.5 * Math.PI) / 180;
  }
  if (neighborCount === 3) {
    if (lonePairs === 0) return (120 * Math.PI) / 180;
    return (107 * Math.PI) / 180;
  }
  return (109.47 * Math.PI) / 180;
};

const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

const sub = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.x - b.x,
  y: a.y - b.y,
  z: a.z - b.z,
});

const normalize = (v: Vec3): Vec3 => {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-6) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
};

export const relaxMoleculeStep = (
  state: MoleculeState,
  dt = 0.08
): MoleculeState => {
  const count = state.atoms.length;
  if (count === 0) return state;

  const forces: Vec3[] = state.atoms.map(() => ({ x: 0, y: 0, z: 0 }));
  const indexById = new Map<string, number>();
  const bondedPairs = new Set<string>();
  const shareNeighborPairs = new Set<string>();

  state.atoms.forEach((atom, i) => indexById.set(atom.id, i));

  // 1. Bond-length springs
  const kBond = 6.0;
  for (const bond of state.bonds) {
    const i = indexById.get(bond.from);
    const j = indexById.get(bond.to);
    if (i === undefined || j === undefined) continue;

    const a = state.atoms[i];
    const b = state.atoms[j];
    const key = i < j ? `${i}:${j}` : `${j}:${i}`;
    bondedPairs.add(key);

    const target = idealBondLength(a.element, b.element, bond.order);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    let dist = Math.hypot(dx, dy, dz);
    let ux: number;
    let uy: number;
    let uz: number;

    if (dist < 1e-4) {
      ux = 1;
      uy = 0;
      uz = 0;
      dist = 0.01;
    } else {
      ux = dx / dist;
      uy = dy / dist;
      uz = dz / dist;
    }

    const mag = kBond * (dist - target);
    forces[i].x += ux * mag;
    forces[i].y += uy * mag;
    forces[i].z += uz * mag;
    forces[j].x -= ux * mag;
    forces[j].y -= uy * mag;
    forces[j].z -= uz * mag;
  }

  // 2. VSEPR angular chord springs & anti-flattening steric kicks
  const kAngle = 4.2;
  for (let cIdx = 0; cIdx < count; cIdx++) {
    const center = state.atoms[cIdx];
    const neighbors = getAtomNeighbors(state, center.id);
    if (neighbors.length < 2) continue;

    const theta = getIdealBondAngleRad(center.element, neighbors.length);
    const cosTheta = Math.cos(theta);

    // Direct collinearity centering for linear centers (e.g. CO2, HCN, C2H2)
    // since chord-length gradient vanishes near 180°.
    if (neighbors.length === 2 && Math.abs(theta - Math.PI) < 0.05) {
      const idx0 = indexById.get(neighbors[0].atom.id);
      const idx1 = indexById.get(neighbors[1].atom.id);
      if (idx0 !== undefined && idx1 !== undefined) {
        const a0 = state.atoms[idx0];
        const a1 = state.atoms[idx1];
        const len0 = idealBondLength(
          center.element,
          a0.element,
          neighbors[0].bond.order
        );
        const len1 = idealBondLength(
          center.element,
          a1.element,
          neighbors[1].bond.order
        );
        const w0 = len1 / (len0 + len1);
        const w1 = len0 / (len0 + len1);
        const targetX = a0.x * w0 + a1.x * w1;
        const targetY = a0.y * w0 + a1.y * w1;
        const targetZ = a0.z * w0 + a1.z * w1;
        const kLinear = 5.5;
        const fx = (targetX - center.x) * kLinear;
        const fy = (targetY - center.y) * kLinear;
        const fz = (targetZ - center.z) * kLinear;
        forces[cIdx].x += fx;
        forces[cIdx].y += fy;
        forces[cIdx].z += fz;
        forces[idx0].x -= fx * 0.5;
        forces[idx0].y -= fy * 0.5;
        forces[idx0].z -= fz * 0.5;
        forces[idx1].x -= fx * 0.5;
        forces[idx1].y -= fy * 0.5;
        forces[idx1].z -= fz * 0.5;
      }
    }

    for (let p = 0; p < neighbors.length; p++) {
      for (let q = p + 1; q < neighbors.length; q++) {
        const idxA = indexById.get(neighbors[p].atom.id);
        const idxB = indexById.get(neighbors[q].atom.id);
        if (idxA === undefined || idxB === undefined) continue;

        const pairKey = idxA < idxB ? `${idxA}:${idxB}` : `${idxB}:${idxA}`;
        shareNeighborPairs.add(pairKey);

        const atomA = state.atoms[idxA];
        const atomB = state.atoms[idxB];
        const lenA = idealBondLength(
          center.element,
          atomA.element,
          neighbors[p].bond.order
        );
        const lenB = idealBondLength(
          center.element,
          atomB.element,
          neighbors[q].bond.order
        );
        const targetChord = Math.sqrt(
          Math.max(0.01, lenA * lenA + lenB * lenB - 2 * lenA * lenB * cosTheta)
        );

        const dx = atomB.x - atomA.x;
        const dy = atomB.y - atomA.y;
        const dz = atomB.z - atomA.z;
        let dist = Math.hypot(dx, dy, dz);
        let ux: number;
        let uy: number;
        let uz: number;

        if (dist < 1e-4) {
          const seed = (idxA * 7 + idxB * 13 + cIdx * 3) * 0.9;
          ux = Math.cos(seed);
          uy = Math.sin(seed);
          uz = Math.sin(seed * 1.3);
          const nLen = Math.hypot(ux, uy, uz) || 1;
          ux /= nLen;
          uy /= nLen;
          uz /= nLen;
          dist = 0.01;
        } else {
          ux = dx / dist;
          uy = dy / dist;
          uz = dz / dist;
        }

        const mag = kAngle * (dist - targetChord);
        forces[idxA].x += ux * mag;
        forces[idxA].y += uy * mag;
        forces[idxA].z += uz * mag;
        forces[idxB].x -= ux * mag;
        forces[idxB].y -= uy * mag;
        forces[idxB].z -= uz * mag;
      }
    }

    // Out-of-plane handling for 3 and 4 neighbors
    if (neighbors.length === 3) {
      const idx0 = indexById.get(neighbors[0].atom.id);
      const idx1 = indexById.get(neighbors[1].atom.id);
      const idx2 = indexById.get(neighbors[2].atom.id);
      if (idx0 !== undefined && idx1 !== undefined && idx2 !== undefined) {
        const a0 = state.atoms[idx0];
        const a1 = state.atoms[idx1];
        const a2 = state.atoms[idx2];
        const normalRaw = cross(sub(a1, a0), sub(a2, a0));
        const normalLen = Math.hypot(normalRaw.x, normalRaw.y, normalRaw.z);
        const normal =
          normalLen > 1e-4
            ? {
                x: normalRaw.x / normalLen,
                y: normalRaw.y / normalLen,
                z: normalRaw.z / normalLen,
              }
            : { x: 0, y: 0, z: 1 };
        const signedDist = dot(sub(center, a0), normal);
        const lonePairs = ELEMENTS[center.element].lonePairs;

        if (lonePairs >= 1) {
          // Trigonal pyramidal (e.g. NH3, PH3): nudge only if nearly flat so
          // chord springs settle accurately at the target VSEPR angle (~107°).
          if (Math.abs(signedDist) < 0.22) {
            const sign = signedDist < 0 ? -1 : 1;
            const kick = 1.6 * sign;
            forces[cIdx].x += normal.x * kick;
            forces[cIdx].y += normal.y * kick;
            forces[cIdx].z += normal.z * kick;
            for (const nIdx of [idx0, idx1, idx2]) {
              forces[nIdx].x -= normal.x * (kick / 3);
              forces[nIdx].y -= normal.y * (kick / 3);
              forces[nIdx].z -= normal.z * (kick / 3);
            }
          }
        } else {
          // Trigonal planar (e.g. CH2O, C2H4): gently pull center onto neighbor plane
          const pull = -signedDist * 1.8;
          forces[cIdx].x += normal.x * pull;
          forces[cIdx].y += normal.y * pull;
          forces[cIdx].z += normal.z * pull;
        }
      }
    } else if (neighbors.length === 4) {
      const idx0 = indexById.get(neighbors[0].atom.id);
      const idx1 = indexById.get(neighbors[1].atom.id);
      const idx2 = indexById.get(neighbors[2].atom.id);
      const idx3 = indexById.get(neighbors[3].atom.id);
      if (
        idx0 !== undefined &&
        idx1 !== undefined &&
        idx2 !== undefined &&
        idx3 !== undefined
      ) {
        const a0 = state.atoms[idx0];
        const a1 = state.atoms[idx1];
        const a2 = state.atoms[idx2];
        const a3 = state.atoms[idx3];
        const v1 = sub(a1, a0);
        const v2 = sub(a2, a0);
        const v3 = sub(a3, a0);
        const vol = Math.abs(dot(v1, cross(v2, v3))) / 6;

        // If nearly coplanar, nudge two opposite neighbors perpendicular to plane
        if (vol < 0.25) {
          const nRaw = cross(v1, v2);
          const n = normalize(
            Math.hypot(nRaw.x, nRaw.y, nRaw.z) > 1e-4
              ? nRaw
              : { x: 0, y: 0, z: 1 }
          );
          const kick = 2.8;
          forces[idx0].x += n.x * kick;
          forces[idx0].y += n.y * kick;
          forces[idx0].z += n.z * kick;
          forces[idx1].x += n.x * kick;
          forces[idx1].y += n.y * kick;
          forces[idx1].z += n.z * kick;
          forces[idx2].x -= n.x * kick;
          forces[idx2].y -= n.y * kick;
          forces[idx2].z -= n.z * kick;
          forces[idx3].x -= n.x * kick;
          forces[idx3].y -= n.y * kick;
          forces[idx3].z -= n.z * kick;
        }
      }
    }
  }

  // 3. Non-bonded steric repulsion so chains unfold cleanly
  const kRepel = 1.6;
  const repelCutoff = 2.4;
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const key = `${i}:${j}`;
      if (bondedPairs.has(key) || shareNeighborPairs.has(key)) continue;

      const a = state.atoms[i];
      const b = state.atoms[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist >= repelCutoff) continue;

      const safeDist = Math.max(0.25, dist);
      const strength = kRepel * (repelCutoff - safeDist) / safeDist;
      const ux = dist > 1e-4 ? dx / dist : 0;
      const uy = dist > 1e-4 ? dy / dist : 1;
      const uz = dist > 1e-4 ? dz / dist : 0;
      const fx = ux * strength;
      const fy = uy * strength;
      const fz = uz * strength;

      forces[i].x -= fx;
      forces[i].y -= fy;
      forces[i].z -= fz;
      forces[j].x += fx;
      forces[j].y += fy;
      forces[j].z += fz;
    }
  }

  // 4. Integrate with step clamping & gentle centroid recentering
  const maxStep = 0.18;
  const nextAtoms: AtomNode[] = state.atoms.map((atom, i) => {
    let sx = forces[i].x * dt;
    let sy = forces[i].y * dt;
    let sz = forces[i].z * dt;
    const stepLen = Math.hypot(sx, sy, sz);
    if (stepLen > maxStep) {
      const ratio = maxStep / stepLen;
      sx *= ratio;
      sy *= ratio;
      sz *= ratio;
    }
    return {
      ...atom,
      x: atom.x + sx,
      y: atom.y + sy,
      z: atom.z + sz,
    };
  });

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const atom of nextAtoms) {
    cx += atom.x;
    cy += atom.y;
    cz += atom.z;
  }
  cx /= count;
  cy /= count;
  cz /= count;

  const recenter = 0.2;
  for (let i = 0; i < count; i++) {
    nextAtoms[i].x -= cx * recenter;
    nextAtoms[i].y -= cy * recenter;
    nextAtoms[i].z -= cz * recenter;
  }

  return { atoms: nextAtoms, bonds: state.bonds };
};

export const relaxMoleculeToEquilibrium = (
  state: MoleculeState,
  steps = 160
): MoleculeState => {
  let current = state;
  for (let i = 0; i < steps; i++) {
    current = relaxMoleculeStep(current, 0.08);
  }
  return current;
};

export const rotatePoint3D = (p: Vec3, yaw: number, pitch: number): Vec3 => {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Yaw around Y axis
  const x1 = p.x * cosY + p.z * sinY;
  const z1 = -p.x * sinY + p.z * cosY;
  const y1 = p.y;

  // Pitch around X axis
  const y2 = y1 * cosP - z1 * sinP;
  const z2 = y1 * sinP + z1 * cosP;

  return { x: x1, y: y2, z: z2 };
};

export const getAtomRadiusPx = (
  element: ElementSymbol,
  viewMode: MoleculeViewMode,
  scale: number
): number => {
  const def = ELEMENTS[element];
  if (viewMode === 'space_filling') {
    return Math.max(14, def.vdwRadius * 0.72 * scale);
  }
  if (viewMode === 'ball_stick') {
    return Math.max(12, (0.28 + def.covalentRadius * 0.34) * scale);
  }
  if (viewMode === 'stick') {
    return Math.max(6, 0.14 * scale);
  }
  if (viewMode === 'structural') {
    return Math.max(16, 0.3 * scale);
  }
  // lewis
  return Math.max(18, 0.34 * scale);
};

export const projectAtoms = (
  atoms: readonly AtomNode[],
  camera: CameraState,
  width: number,
  height: number,
  viewMode: MoleculeViewMode
): ProjectedAtom[] => {
  const fov = 14;
  const cameraDist = 12;

  // Auto-fit larger molecules so atoms stay comfortably visible at zoom = 1
  let maxExtent = 1.6;
  for (const atom of atoms) {
    const dist = Math.hypot(atom.x, atom.y, atom.z) + ELEMENTS[atom.element].covalentRadius;
    if (dist > maxExtent) maxExtent = dist;
  }
  const fitRatio = Math.min(1, 2.7 / maxExtent);
  const baseScale = Math.min(width, height) * 0.14 * fitRatio * camera.zoom;
  const centerX = width / 2;
  const centerY = height / 2;

  return atoms.map((atom) => {
    const rot = rotatePoint3D(atom, camera.yaw, camera.pitch);
    const perspective = fov / Math.max(2, cameraDist - rot.z);
    const scale = baseScale * perspective;
    const sx = centerX + rot.x * scale;
    // Flip Y so +Y is visually up on canvas
    const sy = centerY - rot.y * scale;
    const radiusPx = getAtomRadiusPx(atom.element, viewMode, scale);

    return {
      atom,
      sx,
      sy,
      depth: rot.z,
      scale,
      radiusPx,
    };
  });
};

export const hitTestAtom = (
  projected: readonly ProjectedAtom[],
  x: number,
  y: number
): AtomNode | null => {
  const sorted = [...projected].sort((a, b) => b.depth - a.depth);
  for (const item of sorted) {
    const hitRadius = Math.max(22, item.radiusPx + 4);
    const dist = Math.hypot(x - item.sx, y - item.sy);
    if (dist <= hitRadius) {
      return item.atom;
    }
  }
  return null;
};

const pointToSegmentDist = (
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number => {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
};

export const hitTestBond = (
  projected: readonly ProjectedAtom[],
  bonds: readonly BondEdge[],
  x: number,
  y: number,
  thresholdPx = 18
): BondEdge | null => {
  if (
    projected.some(
      (item) => Math.hypot(x - item.sx, y - item.sy) <= Math.max(16, item.radiusPx)
    )
  ) {
    return null;
  }

  const byId = new Map(projected.map((p) => [p.atom.id, p]));
  let bestBond: BondEdge | null = null;
  let bestDepth = -Infinity;
  let bestDist = thresholdPx;

  for (const bond of bonds) {
    const pa = byId.get(bond.from);
    const pb = byId.get(bond.to);
    if (!pa || !pb) continue;
    const dist = pointToSegmentDist(x, y, pa.sx, pa.sy, pb.sx, pb.sy);
    const avgDepth = (pa.depth + pb.depth) / 2;
    if (dist <= bestDist && (bestBond === null || avgDepth >= bestDepth)) {
      bestBond = bond;
      bestDepth = avgDepth;
      bestDist = dist;
    }
  }

  return bestBond;
};
