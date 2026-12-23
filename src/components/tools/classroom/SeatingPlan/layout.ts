import { shuffle } from '@utils';
import type {
  ClassSeatingPlan,
  PlanPreset,
  RoomPreset,
  RoomTable,
  Seat,
  SeatingRule,
  TableKind,
  TableRotation,
} from './types';

export const ROOM_PRESETS: readonly RoomPreset[] = [
  'rows',
  'pairs',
  'groups',
  'groups6',
  'ushape',
];

export const ADJACENT_DISTANCE_THRESHOLD = 21;

const TABLE_SIZES: Record<TableKind, Record<TableRotation, { w: number; h: number }>> = {
  single: {
    0: { w: 12, h: 10.5 },
    90: { w: 12, h: 10.5 },
  },
  pair: {
    0: { w: 21, h: 11.5 },
    90: { w: 13.5, h: 22 },
  },
  group4: {
    0: { w: 25, h: 21 },
    90: { w: 25, h: 21 },
  },
  group6: {
    0: { w: 36, h: 21.5 },
    90: { w: 24, h: 31 },
  },
};

export const getTableSize = (
  kind: TableKind,
  rotation: TableRotation = 0
): { w: number; h: number } => TABLE_SIZES[kind][rotation === 90 ? 90 : 0];

export const tablesOverlap = (
  a: Pick<RoomTable, 'kind' | 'x' | 'y' | 'rotation'>,
  b: Pick<RoomTable, 'kind' | 'x' | 'y' | 'rotation'>,
  pad = 1.0
): boolean => {
  const sizeA = getTableSize(a.kind, a.rotation);
  const sizeB = getTableSize(b.kind, b.rotation);
  const halfW = (sizeA.w + sizeB.w) / 2 + pad;
  const halfH = (sizeA.h + sizeB.h) / 2 + pad;
  return Math.abs(a.x - b.x) < halfW && Math.abs(a.y - b.y) < halfH;
};

export const clampTablePosition = (
  x: number,
  y: number,
  kind: TableKind,
  snapToGrid = true,
  rotation: TableRotation = 0
): { x: number; y: number } => {
  const { w, h } = getTableSize(kind, rotation);
  const minX = w / 2 + 2;
  const maxX = 100 - w / 2 - 2;
  const minY = h / 2 + 11;
  const maxY = 100 - h / 2 - 3;

  const clampedX = Math.max(minX, Math.min(maxX, x));
  const clampedY = Math.max(minY, Math.min(maxY, y));

  if (!snapToGrid) {
    return {
      x: Math.round(clampedX * 10) / 10,
      y: Math.round(clampedY * 10) / 10,
    };
  }

  const snappedX = Math.max(minX, Math.min(maxX, Math.round(clampedX / 2) * 2));
  const snappedY = Math.max(minY, Math.min(maxY, Math.round(clampedY / 2) * 2));
  return {
    x: Math.round(snappedX * 10) / 10,
    y: Math.round(snappedY * 10) / 10,
  };
};

const makeSeats = (startNumber: number, count: number, prefix: string): Seat[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-s${idx + 1}`,
    label: String(startNumber + idx),
    student: null,
    locked: false,
  }));

const seatCountForKind = (kind: TableKind): number => {
  if (kind === 'group6') return 6;
  if (kind === 'group4') return 4;
  if (kind === 'pair') return 2;
  return 1;
};

const makeTable = (
  index: number,
  kind: TableKind,
  x: number,
  y: number,
  startSeatNum: number,
  rotation: TableRotation = 0
): RoomTable => {
  const seatCount = seatCountForKind(kind);
  const id = `table-${index + 1}`;
  return {
    id,
    kind,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    rotation,
    seats: makeSeats(startSeatNum, seatCount, id),
  };
};

const findNonOverlappingPosition = (
  kind: TableKind,
  rotation: TableRotation,
  existing: RoomTable[],
  preferX = 50,
  preferY = 50
): { x: number; y: number } => {
  const preferred = clampTablePosition(preferX, preferY, kind, true, rotation);
  if (!existing.some((t) => tablesOverlap({ kind, x: preferred.x, y: preferred.y, rotation }, t, 0.8))) {
    return preferred;
  }

  const { w, h } = getTableSize(kind, rotation);
  const minX = w / 2 + 2;
  const maxX = 100 - w / 2 - 2;
  const minY = h / 2 + 11;
  const maxY = 100 - h / 2 - 3;

  const candidates: Array<{ x: number; y: number; dist: number }> = [];
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y += 4) {
    for (let x = Math.ceil(minX); x <= Math.floor(maxX); x += 4) {
      const pos = clampTablePosition(x, y, kind, true, rotation);
      candidates.push({
        x: pos.x,
        y: pos.y,
        dist: Math.hypot(pos.x - preferred.x, pos.y - preferred.y),
      });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);

  for (const cand of candidates) {
    const trial = { kind, x: cand.x, y: cand.y, rotation };
    if (!existing.some((t) => tablesOverlap(trial, t, 0.8))) {
      return { x: cand.x, y: cand.y };
    }
  }

  const offset = (existing.length % 5) * 4;
  return clampTablePosition(44 + offset, 50 + (offset % 8), kind, true, rotation);
};

export const createTable = (
  kind: TableKind,
  nextSeatNumber: number,
  existingOrCount: number | RoomTable[]
): RoomTable => {
  const id = `table-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const seatCount = seatCountForKind(kind);

  let pos: { x: number; y: number };
  if (Array.isArray(existingOrCount)) {
    pos = findNonOverlappingPosition(kind, 0, existingOrCount, 50, 52);
  } else {
    const offset = (existingOrCount % 5) * 4;
    pos = clampTablePosition(44 + offset, 50 + (offset % 8), kind, true, 0);
  }

  return {
    id,
    kind,
    x: pos.x,
    y: pos.y,
    rotation: 0,
    seats: makeSeats(nextSeatNumber, seatCount, id),
  };
};

export const rotateTable = (table: RoomTable, snapToGrid = true): RoomTable => {
  const nextRotation: TableRotation = (table.rotation ?? 0) === 90 ? 0 : 90;
  const clamped = clampTablePosition(table.x, table.y, table.kind, snapToGrid, nextRotation);
  return {
    ...table,
    rotation: nextRotation,
    x: clamped.x,
    y: clamped.y,
  };
};

export const tidyTables = (tables: RoomTable[]): RoomTable[] => {
  const placed: RoomTable[] = [];
  for (const table of tables) {
    const rotation: TableRotation = table.rotation === 90 ? 90 : 0;
    const clamped = clampTablePosition(table.x, table.y, table.kind, true, rotation);
    const pos = findNonOverlappingPosition(table.kind, rotation, placed, clamped.x, clamped.y);
    placed.push({
      ...table,
      rotation,
      x: pos.x,
      y: pos.y,
    });
  }
  return placed;
};

const spreadValues = (count: number, min: number, max: number): number[] => {
  if (count <= 0) return [];
  if (count === 1) return [(min + max) / 2];
  return Array.from({ length: count }, (_, i) => min + (i * (max - min)) / (count - 1));
};

export const generatePresetTables = (
  preset: RoomPreset,
  minSeats: number
): RoomTable[] => {
  const seatTarget = Math.max(12, Math.min(36, minSeats));
  const tables: RoomTable[] = [];

  if (preset === 'rows') {
    const maxCols = 6;
    const rows = Math.ceil(seatTarget / maxCols);
    const ys = spreadValues(rows, 20, 88);
    let seatNum = 1;
    let tableIdx = 0;

    for (let r = 0; r < rows; r++) {
      const remaining = seatTarget - (seatNum - 1);
      const countInRow = Math.min(maxCols, remaining);
      const stepX = (90 - 10) / (maxCols - 1);
      const rowWidth = (countInRow - 1) * stepX;
      const startX = 50 - rowWidth / 2;

      for (let c = 0; c < countInRow; c++) {
        tables.push(makeTable(tableIdx, 'single', startX + c * stepX, ys[r], seatNum));
        seatNum += 1;
        tableIdx += 1;
      }
    }
    return tables;
  }

  if (preset === 'pairs') {
    const tableCount = Math.ceil(seatTarget / 2);
    const colPositions = [14, 38, 62, 86];
    const rows = Math.ceil(tableCount / colPositions.length);
    const ys = rows === 1 ? [52] : spreadValues(rows, 20, 88);
    let seatNum = 1;

    for (let r = 0; r < rows; r++) {
      const countInRow = Math.min(colPositions.length, tableCount - tables.length);
      const rowXs =
        countInRow === 4
          ? colPositions
          : countInRow === 3
            ? [26, 50, 74]
            : countInRow === 2
              ? [38, 62]
              : [50];

      for (let c = 0; c < countInRow; c++) {
        tables.push(makeTable(tables.length, 'pair', rowXs[c], ys[r], seatNum));
        seatNum += 2;
      }
    }
    return tables;
  }

  if (preset === 'groups') {
    const tableCount = Math.ceil(seatTarget / 4);
    const colPositions = [17, 50, 83];
    const rows = Math.ceil(tableCount / colPositions.length);
    const ys = rows === 1 ? [52] : rows === 2 ? [36, 70] : [24, 53, 82];
    let seatNum = 1;

    for (let r = 0; r < rows; r++) {
      const countInRow = Math.min(colPositions.length, tableCount - tables.length);
      const rowXs =
        countInRow === 3
          ? colPositions
          : countInRow === 2
            ? [33, 67]
            : [50];

      for (let c = 0; c < countInRow; c++) {
        tables.push(makeTable(tables.length, 'group4', rowXs[c], ys[r], seatNum));
        seatNum += 4;
      }
    }
    return tables;
  }

  if (preset === 'groups6') {
    const tableCount = Math.ceil(seatTarget / 6);
    const rows = Math.ceil(tableCount / 2);
    const ys = rows === 1 ? [52] : rows === 2 ? [36, 70] : [24, 53, 82];
    let seatNum = 1;

    for (let r = 0; r < rows; r++) {
      const countInRow = Math.min(2, tableCount - tables.length);
      const rowXs = countInRow === 2 ? [26, 74] : [50];

      for (let c = 0; c < countInRow; c++) {
        tables.push(makeTable(tables.length, 'group6', rowXs[c], ys[r], seatNum));
        seatNum += 6;
      }
    }
    return tables;
  }

  // 'ushape' (single desks arranged in a balanced U, plus centered inner rows for large classes)
  const maxOuterPerSide = 6;
  const maxBottom = 5;
  const maxOuter = maxOuterPerSide * 2 + maxBottom; // 17 seats around outer U with generous gaps

  const outerCount = Math.min(seatTarget, maxOuter);
  const innerCount = Math.max(0, seatTarget - maxOuter);

  let bottomCount: number;
  let sideCount: number;
  let extraLeft = 0;

  if (outerCount >= maxOuter) {
    sideCount = maxOuterPerSide;
    bottomCount = maxBottom;
  } else {
    bottomCount = Math.min(maxBottom, Math.max(3, Math.round(outerCount / 3)));
    const remaining = outerCount - bottomCount;
    sideCount = Math.floor(remaining / 2);
    extraLeft = remaining % 2;
    if (sideCount + extraLeft > maxOuterPerSide) {
      extraLeft = 0;
      sideCount = maxOuterPerSide;
      bottomCount = outerCount - sideCount * 2;
    }
  }

  const leftCount = sideCount + extraLeft;
  const rightCount = sideCount;

  const sideYsLeft = leftCount === 1 ? [45] : spreadValues(leftCount, 18, 76);
  const sideYsRight = rightCount === 1 ? [45] : spreadValues(rightCount, 18, 76);
  const bottomXs =
    bottomCount === 5
      ? [22, 36, 50, 64, 78]
      : bottomCount === 4
        ? [28, 42.7, 57.3, 72]
        : spreadValues(bottomCount, 30, 70);

  let seatNum = 1;

  // Left arm (front to back)
  for (let i = 0; i < leftCount; i++) {
    tables.push(makeTable(tables.length, 'single', 9, sideYsLeft[i], seatNum));
    seatNum += 1;
  }

  // Bottom row (left to right)
  for (let i = 0; i < bottomCount; i++) {
    tables.push(makeTable(tables.length, 'single', bottomXs[i], 88, seatNum));
    seatNum += 1;
  }

  // Right arm (back to front)
  for (let i = rightCount - 1; i >= 0; i--) {
    tables.push(makeTable(tables.length, 'single', 91, sideYsRight[i], seatNum));
    seatNum += 1;
  }

  // Inner rows (for classes > 17 students, well separated from outer U)
  if (innerCount > 0) {
    const innerColsMax = innerCount <= 12 ? 4 : 5;
    const innerRows = Math.ceil(innerCount / innerColsMax);
    const innerYs =
      innerRows === 1
        ? [46]
        : innerRows === 2
          ? [32, 54]
          : innerRows === 3
            ? [25, 45, 65]
            : [20, 36, 52, 68];

    const colStep = innerColsMax === 5 ? 13.5 : 15;
    let remainingInner = innerCount;

    for (let r = 0; r < innerRows; r++) {
      const countInRow = Math.min(innerColsMax, remainingInner);
      const rowWidth = (countInRow - 1) * colStep;
      const startX = 50 - rowWidth / 2;

      for (let c = 0; c < countInRow; c++) {
        tables.push(makeTable(tables.length, 'single', startX + c * colStep, innerYs[r], seatNum));
        seatNum += 1;
        remainingInner -= 1;
      }
    }
  }

  return tables;
};

export interface SeatRef {
  table: RoomTable;
  seat: Seat;
  seatIndex: number;
}

export const getAllSeats = (tables: RoomTable[]): SeatRef[] => {
  const result: SeatRef[] = [];
  for (const table of tables) {
    table.seats.forEach((seat, seatIndex) => {
      result.push({ table, seat, seatIndex });
    });
  }
  return result;
};

export const getSeatCoordinates = (
  table: Pick<RoomTable, 'kind' | 'x' | 'y' | 'rotation'>,
  seatIndex: number
): { x: number; y: number } => {
  const rotation: TableRotation = table.rotation === 90 ? 90 : 0;

  if (table.kind === 'single') {
    return { x: table.x, y: table.y };
  }

  if (table.kind === 'pair') {
    if (rotation === 90) {
      return { x: table.x, y: table.y + (seatIndex === 0 ? -5.5 : 5.5) };
    }
    return { x: table.x + (seatIndex === 0 ? -5.25 : 5.25), y: table.y };
  }

  if (table.kind === 'group4') {
    const col = seatIndex % 2;
    const row = Math.floor(seatIndex / 2);
    return {
      x: table.x + (col === 0 ? -6 : 6),
      y: table.y + (row === 0 ? -5 : 5),
    };
  }

  // group6
  if (rotation === 90) {
    const col = seatIndex % 2;
    const row = Math.floor(seatIndex / 2);
    return {
      x: table.x + (col === 0 ? -6 : 6),
      y: table.y + (row - 1) * 10,
    };
  }
  const col = seatIndex % 3;
  const row = Math.floor(seatIndex / 3);
  return {
    x: table.x + (col - 1) * 12,
    y: table.y + (row === 0 ? -5.2 : 5.2),
  };
};

export const areSeatsAdjacent = (
  a: { table: RoomTable; seatIndex: number },
  b: { table: RoomTable; seatIndex: number }
): boolean => {
  if (a.table.id === b.table.id) return true;
  const coordA = getSeatCoordinates(a.table, a.seatIndex);
  const coordB = getSeatCoordinates(b.table, b.seatIndex);
  return Math.hypot(coordA.x - coordB.x, coordA.y - coordB.y) <= ADJACENT_DISTANCE_THRESHOLD;
};

export const seatStudentsInOrder = (
  tables: RoomTable[],
  students: string[]
): RoomTable[] => {
  const lockedStudents = new Set<string>();
  for (const table of tables) {
    for (const seat of table.seats) {
      if (seat.locked && seat.student) {
        lockedStudents.add(seat.student);
      }
    }
  }

  const queue = students.filter((s) => !lockedStudents.has(s));
  let cursor = 0;

  return tables.map((table) => ({
    ...table,
    seats: table.seats.map((seat) => {
      if (seat.locked) return seat;
      const nextStudent = queue[cursor] ?? null;
      if (nextStudent !== null) cursor += 1;
      return { ...seat, student: nextStudent };
    }),
  }));
};

export const createInitialPlan = (
  students: string[],
  preset: RoomPreset = 'rows'
): ClassSeatingPlan => ({
  preset,
  tables: seatStudentsInOrder(
    generatePresetTables(preset, students.length),
    students
  ),
  rules: [],
  frontAtTop: true,
  snapToGrid: true,
});

export const syncPlanWithStudents = (
  plan: ClassSeatingPlan,
  students: string[]
): ClassSeatingPlan => {
  const validSet = new Set(students);
  let changed = false;

  const tables = plan.tables.map((table) => ({
    ...table,
    seats: table.seats.map((seat) => {
      if (seat.student && !validSet.has(seat.student)) {
        changed = true;
        return { ...seat, student: null, locked: false };
      }
      return seat;
    }),
  }));

  const rules = plan.rules.filter(
    (r) => validSet.has(r.studentA) && validSet.has(r.studentB)
  );
  if (!changed && rules.length === plan.rules.length) {
    return plan;
  }
  return { ...plan, tables, rules };
};

interface LegacyDesk {
  id: string;
  label: string;
  x: number;
  y: number;
  student: string | null;
  locked: boolean;
}

const normalizeRotation = (raw: unknown): TableRotation => (raw === 90 ? 90 : 0);

const normalizePlanPreset = (raw: unknown): PlanPreset => {
  if (typeof raw === 'string' && ROOM_PRESETS.includes(raw as RoomPreset)) {
    return raw as RoomPreset;
  }
  return 'custom';
};

export const normalizeStoredPlan = (
  raw: unknown,
  students: string[]
): ClassSeatingPlan => {
  if (!raw || typeof raw !== 'object') {
    return createInitialPlan(students);
  }
  const obj = raw as Record<string, unknown>;
  const preset = normalizePlanPreset(obj.preset);
  const rules = Array.isArray(obj.rules) ? (obj.rules as SeatingRule[]) : [];
  const frontAtTop = typeof obj.frontAtTop === 'boolean' ? obj.frontAtTop : true;
  const snapToGrid = typeof obj.snapToGrid === 'boolean' ? obj.snapToGrid : true;

  if (Array.isArray(obj.tables)) {
    const tables = (obj.tables as RoomTable[]).map((t) => ({
      ...t,
      rotation: normalizeRotation(t.rotation),
    }));
    return syncPlanWithStudents(
      {
        preset,
        tables,
        rules,
        frontAtTop,
        snapToGrid,
      },
      students
    );
  }

  if (Array.isArray(obj.desks)) {
    const legacyDesks = obj.desks as LegacyDesk[];
    const tables: RoomTable[] = legacyDesks.map((d) => ({
      id: d.id,
      kind: 'single',
      x: d.x,
      y: d.y,
      rotation: 0,
      seats: [
        {
          id: d.id,
          label: d.label,
          student: d.student ?? null,
          locked: Boolean(d.locked),
        },
      ],
    }));
    return syncPlanWithStudents(
      { preset: 'custom', tables, rules, frontAtTop, snapToGrid },
      students
    );
  }

  return createInitialPlan(students, preset === 'custom' ? 'rows' : preset);
};

export const getUnseatedStudents = (
  tables: RoomTable[],
  students: string[]
): string[] => {
  const seated = new Set<string>();
  for (const table of tables) {
    for (const seat of table.seats) {
      if (seat.student) seated.add(seat.student);
    }
  }
  return students.filter((s) => !seated.has(s));
};

export const getRuleViolations = (
  tables: RoomTable[],
  rules: SeatingRule[]
): SeatingRule[] => {
  if (rules.length === 0) return [];
  const seatByStudent = new Map<string, SeatRef>();
  for (const ref of getAllSeats(tables)) {
    if (ref.seat.student) {
      seatByStudent.set(ref.seat.student, ref);
    }
  }

  const violations: SeatingRule[] = [];
  for (const rule of rules) {
    const refA = seatByStudent.get(rule.studentA);
    const refB = seatByStudent.get(rule.studentB);
    if (!refA || !refB) continue;

    const adjacent = areSeatsAdjacent(refA, refB);
    if (rule.kind === 'apart' && adjacent) {
      violations.push(rule);
    } else if (rule.kind === 'together' && !adjacent) {
      violations.push(rule);
    }
  }
  return violations;
};

export const shuffleSeating = (
  tables: RoomTable[],
  students: string[],
  rules: SeatingRule[]
): RoomTable[] => {
  const lockedStudents = new Set<string>();
  const unlockedLocations: Array<{ tableIdx: number; seatIdx: number }> = [];

  tables.forEach((table, tableIdx) => {
    table.seats.forEach((seat, seatIdx) => {
      if (seat.locked && seat.student) {
        lockedStudents.add(seat.student);
      } else if (!seat.locked) {
        unlockedLocations.push({ tableIdx, seatIdx });
      }
    });
  });

  if (unlockedLocations.length === 0) return tables;

  const pool = students.filter((s) => !lockedStudents.has(s));
  const paddedPool: Array<string | null> = unlockedLocations.map(
    (_, idx) => pool[idx] ?? null
  );

  const applyAssignment = (assignment: Array<string | null>): RoomTable[] => {
    const next = tables.map((t) => ({
      ...t,
      seats: t.seats.map((s) => ({ ...s })),
    }));
    unlockedLocations.forEach(({ tableIdx, seatIdx }, idx) => {
      next[tableIdx].seats[seatIdx].student = assignment[idx];
    });
    return next;
  };

  let bestTables = applyAssignment(shuffle(paddedPool));
  let bestViolations = getRuleViolations(bestTables, rules).length;

  if (rules.length > 0 && bestViolations > 0) {
    for (let attempt = 0; attempt < 39; attempt++) {
      const candidate = applyAssignment(shuffle(paddedPool));
      const count = getRuleViolations(candidate, rules).length;
      if (count < bestViolations) {
        bestTables = candidate;
        bestViolations = count;
        if (bestViolations === 0) break;
      }
    }

    for (let step = 0; step < 25 && bestViolations > 0; step++) {
      let improved = false;
      for (let i = 0; i < unlockedLocations.length && !improved; i++) {
        for (let j = i + 1; j < unlockedLocations.length; j++) {
          const locA = unlockedLocations[i];
          const locB = unlockedLocations[j];
          const trial = bestTables.map((t) => ({
            ...t,
            seats: t.seats.map((s) => ({ ...s })),
          }));
          const temp = trial[locA.tableIdx].seats[locA.seatIdx].student;
          trial[locA.tableIdx].seats[locA.seatIdx].student =
            trial[locB.tableIdx].seats[locB.seatIdx].student;
          trial[locB.tableIdx].seats[locB.seatIdx].student = temp;
          const count = getRuleViolations(trial, rules).length;
          if (count < bestViolations) {
            bestTables = trial;
            bestViolations = count;
            improved = true;
            break;
          }
        }
      }
      if (!improved) break;
    }
  }

  return bestTables;
};

export const swapSeatStudents = (
  tables: RoomTable[],
  seatIdA: string,
  seatIdB: string
): RoomTable[] => {
  if (seatIdA === seatIdB) return tables;
  const all = getAllSeats(tables);
  const refA = all.find((r) => r.seat.id === seatIdA);
  const refB = all.find((r) => r.seat.id === seatIdB);
  if (!refA || !refB || refA.seat.locked || refB.seat.locked) {
    return tables;
  }

  return tables.map((table) => ({
    ...table,
    seats: table.seats.map((seat) => {
      if (seat.id === seatIdA) return { ...seat, student: refB.seat.student };
      if (seat.id === seatIdB) return { ...seat, student: refA.seat.student };
      return seat;
    }),
  }));
};

export const buildSeatingExportRows = (
  tables: RoomTable[]
): Array<{ Table: string; Desk: string; Student: string; Locked: string }> => {
  const rows: Array<{ Table: string; Desk: string; Student: string; Locked: string }> = [];
  tables.forEach((table, idx) => {
    const tableName = `T${idx + 1}`;
    table.seats.forEach((seat) => {
      rows.push({
        Table: tableName,
        Desk: seat.label,
        Student: seat.student ?? '',
        Locked: seat.locked ? 'Yes' : 'No',
      });
    });
  });
  return rows;
};
