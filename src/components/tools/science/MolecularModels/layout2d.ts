import { ELEMENTS } from './chemistry';
import { getAtomRadiusPx } from './geometry3d';
import type {
  AtomNode,
  MoleculeState,
  MoleculeViewMode,
  Point2D,
  ProjectedAtom,
} from './types';

const IDEAL_2D_BOND_LEN = 1.65;
const MIN_2D_PAIR_DIST = 1.25;
const COMPONENT_GAP = 2.2;

const getRootChildAngles = (element: AtomNode['element'], count: number): number[] => {
  if (count === 1) return [0];
  if (count === 2) {
    // Linear (CO2, MgCl2) vs Bent (H2O, H2S)
    return ELEMENTS[element].lonePairs === 0
      ? [Math.PI, 0]
      : [(215 * Math.PI) / 180, (-35 * Math.PI) / 180];
  }
  if (count === 3) {
    return [Math.PI / 2, (210 * Math.PI) / 180, (330 * Math.PI) / 180];
  }
  // 4+ children: crisp X/radial layout (e.g. CH4, CCl4)
  return Array.from(
    { length: count },
    (_, i) => Math.PI / 4 + (i * Math.PI * 2) / count
  );
};

const getChildSpreadAngles = (parentIncomingAngle: number, count: number): number[] => {
  const away = parentIncomingAngle + Math.PI;
  if (count === 1) {
    // Gentle zig-zag feel for chains
    return [away];
  }
  if (count === 2) {
    const half = (58 * Math.PI) / 180;
    return [away - half, away + half];
  }
  if (count === 3) {
    const spread = (66 * Math.PI) / 180;
    return [away - spread, away, away + spread];
  }
  const span = Math.PI * 1.4;
  return Array.from(
    { length: count },
    (_, i) => away - span / 2 + (span * i) / Math.max(1, count - 1)
  );
};

const relaxComponent2D = (
  atomIds: readonly string[],
  adj: Map<string, string[]>,
  pos: Map<string, Point2D>
): void => {
  if (atomIds.length <= 1) return;

  const bonded = new Set<string>();
  for (const id of atomIds) {
    for (const nb of adj.get(id) ?? []) {
      const key = id < nb ? `${id}|${nb}` : `${nb}|${id}`;
      bonded.add(key);
    }
  }

  const forces = new Map<string, Point2D>();
  for (let step = 0; step < 90; step++) {
    for (const id of atomIds) {
      forces.set(id, { x: 0, y: 0 });
    }

    // Gentle bond-length spring
    for (const key of bonded) {
      const [idA, idB] = key.split('|');
      const a = pos.get(idA);
      const b = pos.get(idB);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const ux = dx / dist;
      const uy = dy / dist;
      const mag = 3.2 * (dist - IDEAL_2D_BOND_LEN);
      const fa = forces.get(idA)!;
      const fb = forces.get(idB)!;
      fa.x += ux * mag;
      fa.y += uy * mag;
      fb.x -= ux * mag;
      fb.y -= uy * mag;
    }

    // Strong pairwise repulsion so atoms never overlap in 2D
    for (let i = 0; i < atomIds.length; i++) {
      for (let j = i + 1; j < atomIds.length; j++) {
        const idA = atomIds[i];
        const idB = atomIds[j];
        const a = pos.get(idA)!;
        const b = pos.get(idB)!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist >= MIN_2D_PAIR_DIST * 1.35) continue;

        const safeDist = Math.max(0.15, dist);
        const ux = dist > 1e-4 ? dx / dist : Math.cos((i * 7 + j * 13) * 0.8);
        const uy = dist > 1e-4 ? dy / dist : Math.sin((i * 7 + j * 13) * 0.8);
        const target =
          bonded.has(idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`)
            ? MIN_2D_PAIR_DIST
            : MIN_2D_PAIR_DIST * 1.35;
        const mag = 5.5 * Math.max(0, target - safeDist) / safeDist;
        const fa = forces.get(idA)!;
        const fb = forces.get(idB)!;
        fa.x -= ux * mag;
        fa.y -= uy * mag;
        fb.x += ux * mag;
        fb.y += uy * mag;
      }
    }

    const dt = 0.06;
    const maxStep = 0.16;
    for (const id of atomIds) {
      const f = forces.get(id)!;
      const p = pos.get(id)!;
      let sx = f.x * dt;
      let sy = f.y * dt;
      const len = Math.hypot(sx, sy);
      if (len > maxStep) {
        sx = (sx / len) * maxStep;
        sy = (sy / len) * maxStep;
      }
      p.x += sx;
      p.y += sy;
    }
  }
};

export const computePlanar2DLayout = (
  state: MoleculeState
): Record<string, Point2D> => {
  if (state.atoms.length === 0) return {};

  const atomById = new Map(state.atoms.map((a) => [a.id, a]));
  const adj = new Map<string, string[]>();
  for (const atom of state.atoms) {
    adj.set(atom.id, []);
  }
  for (const bond of state.bonds) {
    adj.get(bond.from)?.push(bond.to);
    adj.get(bond.to)?.push(bond.from);
  }

  // Sort neighbors deterministically: heavy atoms first, then by element/id
  for (const [, list] of adj) {
    list.sort((a, b) => {
      const ea = atomById.get(a)?.element ?? 'H';
      const eb = atomById.get(b)?.element ?? 'H';
      const wa = ea === 'H' ? 1 : 0;
      const wb = eb === 'H' ? 1 : 0;
      if (wa !== wb) return wa - wb;
      if (ea !== eb) return ea.localeCompare(eb);
      return a.localeCompare(b);
    });
  }

  // Find connected components
  const visitedComp = new Set<string>();
  const components: string[][] = [];
  for (const atom of state.atoms) {
    if (visitedComp.has(atom.id)) continue;
    const comp: string[] = [];
    const queue = [atom.id];
    visitedComp.add(atom.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const nb of adj.get(cur) ?? []) {
        if (!visitedComp.has(nb)) {
          visitedComp.add(nb);
          queue.push(nb);
        }
      }
    }
    components.push(comp);
  }

  const pos = new Map<string, Point2D>();
  let cursorX = 0;

  for (const comp of components) {
    // Pick root: highest degree, breaking ties with non-H heavy atoms
    let rootId = comp[0];
    let bestScore = -1;
    for (const id of comp) {
      const el = atomById.get(id)!.element;
      const deg = (adj.get(id) ?? []).length;
      const heavyBonus = el === 'H' ? 0 : 0.5;
      const carbonBonus = el === 'C' ? 0.25 : 0;
      const score = deg + heavyBonus + carbonBonus;
      if (score > bestScore) {
        bestScore = score;
        rootId = id;
      }
    }

    const placed = new Set<string>([rootId]);
    pos.set(rootId, { x: 0, y: 0 });
    const queue: { id: string; parentId: string | null }[] = [
      { id: rootId, parentId: null },
    ];

    while (queue.length > 0) {
      const { id, parentId } = queue.shift()!;
      const parentPos = pos.get(id)!;
      const unplacedChildren = (adj.get(id) ?? []).filter(
        (nb) => !placed.has(nb)
      );
      if (unplacedChildren.length === 0) continue;

      let angles: number[];
      if (parentId === null) {
        angles = getRootChildAngles(
          atomById.get(id)!.element,
          unplacedChildren.length
        );
      } else {
        const gpPos = pos.get(parentId)!;
        const incoming = Math.atan2(
          gpPos.y - parentPos.y,
          gpPos.x - parentPos.x
        );
        angles = getChildSpreadAngles(incoming, unplacedChildren.length);
      }

      unplacedChildren.forEach((childId, idx) => {
        const angle = angles[idx] ?? idx * 1.1;
        pos.set(childId, {
          x: parentPos.x + Math.cos(angle) * IDEAL_2D_BOND_LEN,
          y: parentPos.y + Math.sin(angle) * IDEAL_2D_BOND_LEN,
        });
        placed.add(childId);
        queue.push({ id: childId, parentId: id });
      });
    }

    // Relax component to eliminate any overlap in branched trees/chains
    relaxComponent2D(comp, adj, pos);

    // Shift component to sit side-by-side cleanly
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const id of comp) {
      const p = pos.get(id)!;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const midY = (minY + maxY) / 2;
    for (const id of comp) {
      const p = pos.get(id)!;
      p.x = p.x - minX + cursorX;
      p.y = p.y - midY;
    }
    cursorX += maxX - minX + COMPONENT_GAP;
  }

  // Recenter full bounding box at (0, 0)
  let allMinX = Infinity;
  let allMaxX = -Infinity;
  let allMinY = Infinity;
  let allMaxY = -Infinity;
  for (const [, p] of pos) {
    if (p.x < allMinX) allMinX = p.x;
    if (p.x > allMaxX) allMaxX = p.x;
    if (p.y < allMinY) allMinY = p.y;
    if (p.y > allMaxY) allMaxY = p.y;
  }
  const cx = (allMinX + allMaxX) / 2;
  const cy = (allMinY + allMaxY) / 2;

  const result: Record<string, Point2D> = {};
  for (const [id, p] of pos) {
    result[id] = { x: p.x - cx, y: p.y - cy };
  }
  return result;
};

interface FitTransform2D {
  cx: number;
  cy: number;
  scale: number;
  centerX: number;
  centerY: number;
}

const getFitTransform2D = (
  atoms: readonly AtomNode[],
  positions2d: Record<string, Point2D>,
  width: number,
  height: number,
  userZoom: number
): FitTransform2D => {
  if (atoms.length === 0) {
    return {
      cx: 0,
      cy: 0,
      scale: Math.min(width, height) * 0.14 * userZoom,
      centerX: width / 2,
      centerY: height / 2,
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const atom of atoms) {
    const p = positions2d[atom.id] ?? { x: atom.x, y: atom.y };
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const spanX = Math.max(2.2, maxX - minX + 1.4);
  const spanY = Math.max(2.2, maxY - minY + 1.4);

  const padX = Math.min(82, width * 0.14);
  const padY = Math.min(88, height * 0.18);
  const availW = Math.max(80, width - padX * 2);
  const availH = Math.max(80, height - padY * 2);

  const rawFit = Math.min(availW / spanX, availH / spanY);
  const clampedFit = Math.min(rawFit, Math.min(width, height) * 0.2);

  return {
    cx,
    cy,
    scale: clampedFit * userZoom,
    centerX: width / 2,
    centerY: height / 2,
  };
};

export const projectAtoms2D = (
  atoms: readonly AtomNode[],
  positions2d: Record<string, Point2D>,
  width: number,
  height: number,
  viewMode: MoleculeViewMode,
  userZoom = 1
): ProjectedAtom[] => {
  const tf = getFitTransform2D(atoms, positions2d, width, height, userZoom);

  return atoms.map((atom) => {
    const p = positions2d[atom.id] ?? { x: atom.x, y: atom.y };
    const sx = tf.centerX + (p.x - tf.cx) * tf.scale;
    // Flip Y so +Y is visually up on canvas
    const sy = tf.centerY - (p.y - tf.cy) * tf.scale;
    const radiusPx = getAtomRadiusPx(atom.element, viewMode, tf.scale);

    return {
      atom,
      sx,
      sy,
      depth: 0,
      scale: tf.scale,
      radiusPx,
    };
  });
};

export const screenToWorld2D = (
  sx: number,
  sy: number,
  atoms: readonly AtomNode[],
  positions2d: Record<string, Point2D>,
  width: number,
  height: number,
  userZoom = 1
): Point2D => {
  const tf = getFitTransform2D(atoms, positions2d, width, height, userZoom);
  return {
    x: tf.cx + (sx - tf.centerX) / tf.scale,
    y: tf.cy - (sy - tf.centerY) / tf.scale,
  };
};
