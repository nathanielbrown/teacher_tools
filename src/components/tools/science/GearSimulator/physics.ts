import { Gear, GearTrainSolution, SnapResult, SolvedGearState, ToothCount } from './types';

export const BOARD_WIDTH = 900;
export const BOARD_HEIGHT = 560;
export const GEAR_MODULE = 10;
export const TOOTH_OPTIONS: readonly ToothCount[] = [8, 12, 16, 24];
export const MESH_TOLERANCE = 3;
export const OVERLAP_TOLERANCE = 1.5;
export const SNAP_RANGE = 32;

const BOARD_PADDING = 12;

export const getPitchRadius = (teeth: number): number => (GEAR_MODULE * teeth) / 2;

export const getOuterRadius = (teeth: number): number => getPitchRadius(teeth) + GEAR_MODULE * 0.75;

export const getRootRadius = (teeth: number): number => getPitchRadius(teeth) - GEAR_MODULE * 0.95;

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * Builds an SVG gear silhouette path centered at (0, 0) with tooth 0 centered on +X.
 */
export const buildGearPath = (teeth: number): string => {
  const outerR = getOuterRadius(teeth);
  const pitchR = getPitchRadius(teeth);
  const rootR = getRootRadius(teeth);
  const step = (2 * Math.PI) / teeth;
  const rootHalf = step * 0.255;
  const pitchHalf = step * 0.215;
  const tipHalf = step * 0.13;
  const segments: string[] = [];

  for (let k = 0; k < teeth; k++) {
    const base = k * step;
    const angles = [
      { r: rootR, a: base - rootHalf },
      { r: pitchR, a: base - pitchHalf },
      { r: outerR, a: base - tipHalf },
      { r: outerR, a: base + tipHalf },
      { r: pitchR, a: base + pitchHalf },
      { r: rootR, a: base + rootHalf },
      { r: rootR, a: base + step * 0.5 },
    ];

    angles.forEach(({ r, a }, idx) => {
      const px = round2(r * Math.cos(a));
      const py = round2(r * Math.sin(a));
      segments.push(`${k === 0 && idx === 0 ? 'M' : 'L'} ${px} ${py}`);
    });
  }

  segments.push('Z');
  return segments.join(' ');
};

/**
 * Computes the phase angle of a target gear so its teeth interlock with the anchor gear.
 */
export const computeMeshedAngle = (
  anchor: { x: number; y: number; teeth: number; angle: number },
  target: { x: number; y: number; teeth: number }
): number => {
  const phi = Math.atan2(target.y - anchor.y, target.x - anchor.x);
  return phi + Math.PI + Math.PI / target.teeth + (anchor.teeth / target.teeth) * (phi - anchor.angle);
};

export const clampToBoard = (
  x: number,
  y: number,
  teeth: number
): { x: number; y: number } => {
  const margin = getOuterRadius(teeth) + BOARD_PADDING;
  return {
    x: Math.max(margin, Math.min(BOARD_WIDTH - margin, x)),
    y: Math.max(margin, Math.min(BOARD_HEIGHT - margin, y)),
  };
};

const isInsideBoard = (x: number, y: number, teeth: number): boolean => {
  const margin = getOuterRadius(teeth) + BOARD_PADDING;
  return (
    x >= margin &&
    x <= BOARD_WIDTH - margin &&
    y >= margin &&
    y <= BOARD_HEIGHT - margin
  );
};

export const hasOverlap = (
  x: number,
  y: number,
  teeth: number,
  others: Gear[]
): boolean => {
  const pitchR = getPitchRadius(teeth);
  return others.some((other) => {
    const dist = Math.hypot(x - other.x, y - other.y);
    return dist < pitchR + getPitchRadius(other.teeth) - OVERLAP_TOLERANCE;
  });
};

export const getCircleIntersections = (
  ax: number,
  ay: number,
  ra: number,
  bx: number,
  by: number,
  rb: number
): Array<{ x: number; y: number }> => {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy);

  if (d < 1e-6 || d > ra + rb || d < Math.abs(ra - rb)) {
    return [];
  }

  const a = (ra * ra - rb * rb + d * d) / (2 * d);
  const hSq = Math.max(0, ra * ra - a * a);
  const h = Math.sqrt(hSq);

  const xm = ax + (a * dx) / d;
  const ym = ay + (a * dy) / d;
  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;

  if (h < 1e-4) {
    return [{ x: xm, y: ym }];
  }

  return [
    { x: xm + rx, y: ym + ry },
    { x: xm - rx, y: ym - ry },
  ];
};

const collectMeshedIds = (
  x: number,
  y: number,
  teeth: number,
  others: Gear[]
): string[] => {
  const pitchR = getPitchRadius(teeth);
  return others
    .filter((other) => {
      const dist = Math.hypot(x - other.x, y - other.y);
      return Math.abs(dist - (pitchR + getPitchRadius(other.teeth))) <= MESH_TOLERANCE;
    })
    .map((other) => other.id);
};

export const findSnapPosition = (
  rawX: number,
  rawY: number,
  teeth: ToothCount,
  currentAngle: number,
  others: Gear[],
  liveAngles?: Record<string, number>
): SnapResult => {
  const clamped = clampToBoard(rawX, rawY, teeth);
  const dragPitchR = getPitchRadius(teeth);

  // 1. Check two-gear intersection snap candidates first so bridging two gears is effortless.
  let bestDual: { x: number; y: number; distToPointer: number; anchor: Gear } | null = null;

  for (let i = 0; i < others.length; i++) {
    const a = others[i];
    const ra = getPitchRadius(a.teeth) + dragPitchR;
    for (let j = i + 1; j < others.length; j++) {
      const b = others[j];
      const rb = getPitchRadius(b.teeth) + dragPitchR;
      const intersections = getCircleIntersections(a.x, a.y, ra, b.x, b.y, rb);

      for (const pt of intersections) {
        if (!isInsideBoard(pt.x, pt.y, teeth)) continue;
        const distToPointer = Math.hypot(pt.x - clamped.x, pt.y - clamped.y);
        if (distToPointer > SNAP_RANGE) continue;
        if (hasOverlap(pt.x, pt.y, teeth, others)) continue;

        if (!bestDual || distToPointer < bestDual.distToPointer) {
          bestDual = { x: pt.x, y: pt.y, distToPointer, anchor: a };
        }
      }
    }
  }

  if (bestDual) {
    const anchorAngle = liveAngles?.[bestDual.anchor.id] ?? bestDual.anchor.angle;
    const angle = computeMeshedAngle(
      { ...bestDual.anchor, angle: anchorAngle },
      { x: bestDual.x, y: bestDual.y, teeth }
    );
    return {
      x: bestDual.x,
      y: bestDual.y,
      angle,
      snappedToIds: collectMeshedIds(bestDual.x, bestDual.y, teeth, others),
      isOverlapping: false,
    };
  }

  // 2. Check single-gear snap candidates.
  let bestSingle: { x: number; y: number; distToPointer: number; anchor: Gear } | null = null;

  for (const other of others) {
    const targetDist = dragPitchR + getPitchRadius(other.teeth);
    const dx = clamped.x - other.x;
    const dy = clamped.y - other.y;
    const dist = Math.hypot(dx, dy);

    if (Math.abs(dist - targetDist) > SNAP_RANGE) continue;

    const dirAngle = dist > 1e-4 ? Math.atan2(dy, dx) : 0;
    const sx = other.x + targetDist * Math.cos(dirAngle);
    const sy = other.y + targetDist * Math.sin(dirAngle);

    if (!isInsideBoard(sx, sy, teeth)) continue;
    if (hasOverlap(sx, sy, teeth, others)) continue;

    const distToPointer = Math.hypot(sx - clamped.x, sy - clamped.y);
    if (!bestSingle || distToPointer < bestSingle.distToPointer) {
      bestSingle = { x: sx, y: sy, distToPointer, anchor: other };
    }
  }

  if (bestSingle) {
    const anchorAngle = liveAngles?.[bestSingle.anchor.id] ?? bestSingle.anchor.angle;
    const angle = computeMeshedAngle(
      { ...bestSingle.anchor, angle: anchorAngle },
      { x: bestSingle.x, y: bestSingle.y, teeth }
    );
    return {
      x: bestSingle.x,
      y: bestSingle.y,
      angle,
      snappedToIds: collectMeshedIds(bestSingle.x, bestSingle.y, teeth, others),
      isOverlapping: false,
    };
  }

  return {
    x: clamped.x,
    y: clamped.y,
    angle: currentAngle,
    snappedToIds: [],
    isOverlapping: hasOverlap(clamped.x, clamped.y, teeth, others),
  };
};

export const findFreeSpawnPosition = (
  teeth: ToothCount,
  existing: Gear[],
  liveAngles?: Record<string, number>
): { x: number; y: number; angle: number } => {
  if (existing.length === 0) {
    return { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2, angle: 0 };
  }

  const spawnPitchR = getPitchRadius(teeth);
  const preferredAngles = [0, -Math.PI / 3, Math.PI / 3, Math.PI, -Math.PI / 2, Math.PI / 2];

  // Try snapping onto the most recently added gear, then any motor, then any gear.
  const orderedAnchors = [
    existing[existing.length - 1],
    ...existing.filter((g) => g.isMotor && g.id !== existing[existing.length - 1].id),
    ...existing.filter((g) => !g.isMotor && g.id !== existing[existing.length - 1].id),
  ];

  for (const anchor of orderedAnchors) {
    const dist = spawnPitchR + getPitchRadius(anchor.teeth);
    for (const theta of preferredAngles) {
      const cx = anchor.x + dist * Math.cos(theta);
      const cy = anchor.y + dist * Math.sin(theta);
      if (!isInsideBoard(cx, cy, teeth)) continue;
      if (hasOverlap(cx, cy, teeth, existing)) continue;
      const anchorAngle = liveAngles?.[anchor.id] ?? anchor.angle;
      const angle = computeMeshedAngle(
        { ...anchor, angle: anchorAngle },
        { x: cx, y: cy, teeth }
      );
      return { x: cx, y: cy, angle };
    }
  }

  // Fallback: scan board grid for a non-overlapping spot.
  const margin = getOuterRadius(teeth) + BOARD_PADDING + 8;
  for (let y = margin; y <= BOARD_HEIGHT - margin; y += 56) {
    for (let x = margin; x <= BOARD_WIDTH - margin; x += 56) {
      if (!hasOverlap(x, y, teeth, existing)) {
        return { x, y, angle: 0 };
      }
    }
  }

  return { x: BOARD_WIDTH / 2, y: BOARD_HEIGHT / 2, angle: 0 };
};

const buildAdjacency = (gears: Gear[]): Record<string, string[]> => {
  const adjacency: Record<string, string[]> = {};
  for (const gear of gears) {
    adjacency[gear.id] = [];
  }

  for (let i = 0; i < gears.length; i++) {
    const a = gears[i];
    const ra = getPitchRadius(a.teeth);
    for (let j = i + 1; j < gears.length; j++) {
      const b = gears[j];
      const rb = getPitchRadius(b.teeth);
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (Math.abs(dist - (ra + rb)) <= MESH_TOLERANCE) {
        adjacency[a.id].push(b.id);
        adjacency[b.id].push(a.id);
      }
    }
  }

  return adjacency;
};

/**
 * Propagates live phase angles from each component's authoritative root (motor first)
 * across all non-jammed meshed neighbors so teeth stay interlocked at all times.
 */
export const propagateLiveAngles = (
  gears: Gear[],
  solution: GearTrainSolution,
  currentAngles: Record<string, number>,
  preferredRootId?: string
): Record<string, number> => {
  const adjacency = buildAdjacency(gears);
  const gearMap: Record<string, Gear> = {};
  const nextAngles: Record<string, number> = {};

  for (const gear of gears) {
    gearMap[gear.id] = gear;
    nextAngles[gear.id] = currentAngles[gear.id] ?? gear.angle;
  }

  const visited = new Set<string>();

  for (const gear of gears) {
    if (visited.has(gear.id)) continue;

    const componentIds: string[] = [];
    const compQueue: string[] = [gear.id];
    visited.add(gear.id);

    while (compQueue.length > 0) {
      const id = compQueue.shift()!;
      componentIds.push(id);
      for (const nextId of adjacency[id]) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          compQueue.push(nextId);
        }
      }
    }

    if (componentIds.some((id) => solution.states[id]?.isJammed)) {
      continue;
    }

    const motorId = componentIds.find((id) => gearMap[id].isMotor);
    const rootId =
      motorId ??
      (preferredRootId && componentIds.includes(preferredRootId)
        ? preferredRootId
        : componentIds[0]);

    const bfsVisited = new Set<string>([rootId]);
    const bfsQueue: string[] = [rootId];

    while (bfsQueue.length > 0) {
      const uId = bfsQueue.shift()!;
      const uGear = gearMap[uId];
      const uAngle = nextAngles[uId];

      for (const vId of adjacency[uId]) {
        if (!bfsVisited.has(vId)) {
          bfsVisited.add(vId);
          nextAngles[vId] = computeMeshedAngle(
            { ...uGear, angle: uAngle },
            gearMap[vId]
          );
          bfsQueue.push(vId);
        }
      }
    }
  }

  return nextAngles;
};

/**
 * Aligns phase angles across connected gear meshes so teeth visually interlock.
 */
export const alignConnectedPhases = (gears: Gear[]): Gear[] => {
  const initialAngles: Record<string, number> = {};
  for (const g of gears) {
    initialAngles[g.id] = g.angle;
  }
  const emptySolution: GearTrainSolution = { states: {}, isAnyJammed: false };
  const aligned = propagateLiveAngles(gears, emptySolution, initialAngles);
  return gears.map((g) => ({ ...g, angle: aligned[g.id] ?? g.angle }));
};

export const solveGearTrain = (
  gears: Gear[],
  motorRpm: number,
  motorDirection: 1 | -1
): GearTrainSolution => {
  const adjacency = buildAdjacency(gears);
  const gearMap: Record<string, Gear> = {};
  const states: Record<string, SolvedGearState> = {};

  for (const gear of gears) {
    gearMap[gear.id] = gear;
    states[gear.id] = {
      id: gear.id,
      rpm: 0,
      ratio: 0,
      direction: 0,
      isDriven: false,
      isJammed: false,
      neighborIds: adjacency[gear.id],
    };
  }

  const visitedComponent = new Set<string>();
  let isAnyJammed = false;

  for (const gear of gears) {
    if (visitedComponent.has(gear.id)) continue;

    // Collect full connected component.
    const componentIds: string[] = [];
    const compQueue: string[] = [gear.id];
    visitedComponent.add(gear.id);

    while (compQueue.length > 0) {
      const id = compQueue.shift()!;
      componentIds.push(id);
      for (const nextId of adjacency[id]) {
        if (!visitedComponent.has(nextId)) {
          visitedComponent.add(nextId);
          compQueue.push(nextId);
        }
      }
    }

    const motorIds = componentIds.filter((id) => gearMap[id].isMotor);
    if (motorIds.length === 0) continue;

    // Propagate unit angular velocities (±ratio) from all motors in this component.
    const unitOmegas: Record<string, number> = {};
    const bfsQueue: string[] = [];
    let componentJammed = false;

    for (const mId of motorIds) {
      unitOmegas[mId] = motorDirection;
      bfsQueue.push(mId);
    }

    while (bfsQueue.length > 0) {
      const uId = bfsQueue.shift()!;
      const uGear = gearMap[uId];
      const uOmega = unitOmegas[uId];

      for (const vId of adjacency[uId]) {
        const vGear = gearMap[vId];
        const expected = -uOmega * (uGear.teeth / vGear.teeth);

        if (unitOmegas[vId] === undefined) {
          unitOmegas[vId] = expected;
          bfsQueue.push(vId);
        } else if (Math.abs(unitOmegas[vId] - expected) > 1e-4) {
          componentJammed = true;
        }
      }
    }

    if (componentJammed) {
      isAnyJammed = true;
      for (const id of componentIds) {
        states[id] = {
          ...states[id],
          rpm: 0,
          ratio: 0,
          direction: 0,
          isDriven: true,
          isJammed: true,
        };
      }
    } else {
      for (const id of componentIds) {
        const unit = unitOmegas[id] ?? 0;
        const rpm = unit * motorRpm;
        const ratio = Math.abs(unit);
        const direction: 1 | -1 | 0 = unit > 0 ? 1 : unit < 0 ? -1 : 0;
        states[id] = {
          ...states[id],
          rpm,
          ratio,
          direction,
          isDriven: true,
          isJammed: false,
        };
      }
    }
  }

  return { states, isAnyJammed };
};

export const formatRatio = (ratio: number): string => {
  if (ratio <= 0) return '0×';
  const roundedInt = Math.round(ratio);
  if (Math.abs(ratio - roundedInt) < 0.01) {
    return `${roundedInt}×`;
  }
  if (Math.abs(ratio - 0.5) < 0.01) {
    return '0.5×';
  }
  return `${Number(ratio.toFixed(2))}×`;
};
