import { shuffle } from '@utils';
import type {
  ClassSeatingPlan,
  RoomPreset,
  RoomTable,
  Seat,
  SeatingRule,
  TableKind,
} from './types';

export const ROOM_PRESETS: readonly RoomPreset[] = [
  'rows',
  'pairs',
  'groups',
];

export const ADJACENT_DISTANCE_THRESHOLD = 21;

export const clampTablePosition = (
  x: number,
  y: number,
  kind: TableKind,
  snapToGrid = true
): { x: number; y: number } => {
  const minX = kind === 'single' ? 9 : 16;
  const maxX = kind === 'single' ? 91 : 84;
  const minY = kind === 'group4' ? 24 : 18;
  const maxY = kind === 'group4' ? 86 : 90;

  const clampedX = Math.max(minX, Math.min(maxX, x));
  const clampedY = Math.max(minY, Math.min(maxY, y));

  if (!snapToGrid) {
    return {
      x: Math.round(clampedX * 10) / 10,
      y: Math.round(clampedY * 10) / 10,
    };
  }
  return {
    x: Math.round(clampedX / 2) * 2,
    y: Math.round(clampedY / 2) * 2,
  };
};

const makeSeats = (startNumber: number, count: number, prefix: string): Seat[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `${prefix}-s${idx + 1}`,
    label: String(startNumber + idx),
    student: null,
    locked: false,
  }));

const makeTable = (
  index: number,
  kind: TableKind,
  x: number,
  y: number,
  startSeatNum: number
): RoomTable => {
  const seatCount = kind === 'group4' ? 4 : kind === 'pair' ? 2 : 1;
  const id = `table-${index + 1}`;
  return {
    id,
    kind,
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    seats: makeSeats(startSeatNum, seatCount, id),
  };
};

export const createTable = (
  kind: TableKind,
  nextSeatNumber: number,
  existingCount: number
): RoomTable => {
  const id = `table-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  const seatCount = kind === 'group4' ? 4 : kind === 'pair' ? 2 : 1;
  const offset = (existingCount % 5) * 4;
  const pos = clampTablePosition(44 + offset, 50 + (offset % 8), kind, true);
  return {
    id,
    kind,
    x: pos.x,
    y: pos.y,
    seats: makeSeats(nextSeatNumber, seatCount, id),
  };
};

export const generatePresetTables = (
  preset: RoomPreset,
  minSeats: number
): RoomTable[] => {
  const seatTarget = Math.max(12, Math.min(36, minSeats));
  const tables: RoomTable[] = [];

  if (preset === 'rows') {
    const cols = 6;
    const rows = Math.ceil(seatTarget / cols);
    for (let i = 0; i < seatTarget; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = 10 + (c * 80) / (cols - 1);
      const y = rows === 1 ? 50 : 22 + (r * 66) / (rows - 1);
      tables.push(makeTable(i, 'single', x, y, i + 1));
    }
    return tables;
  }

  if (preset === 'pairs') {
    const tableCount = Math.ceil(seatTarget / 2);
    const cols = [17.5, 50, 82.5];
    const rows = Math.ceil(tableCount / cols.length);
    for (let t = 0; t < tableCount; t++) {
      const r = Math.floor(t / cols.length);
      const c = t % cols.length;
      const y = rows === 1 ? 50 : 22 + (r * 66) / (rows - 1);
      tables.push(makeTable(t, 'pair', cols[c], y, t * 2 + 1));
    }
    return tables;
  }

  // 'groups' (4-seat pods)
  const tableCount = Math.ceil(seatTarget / 4);
  const cols = [17.5, 50, 82.5];
  const rows = Math.ceil(tableCount / cols.length);
  for (let t = 0; t < tableCount; t++) {
    const r = Math.floor(t / cols.length);
    const c = t % cols.length;
    const y = rows === 1 ? 52 : 26 + (r * 58) / (rows - 1);
    tables.push(makeTable(t, 'group4', cols[c], y, t * 4 + 1));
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
  table: Pick<RoomTable, 'kind' | 'x' | 'y'>,
  seatIndex: number
): { x: number; y: number } => {
  if (table.kind === 'single') {
    return { x: table.x, y: table.y };
  }
  if (table.kind === 'pair') {
    return { x: table.x + (seatIndex === 0 ? -6 : 6), y: table.y };
  }
  const col = seatIndex % 2;
  const row = Math.floor(seatIndex / 2);
  return {
    x: table.x + (col === 0 ? -6 : 6),
    y: table.y + (row === 0 ? -6 : 6),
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

export const normalizeStoredPlan = (
  raw: unknown,
  students: string[]
): ClassSeatingPlan => {
  if (!raw || typeof raw !== 'object') {
    return createInitialPlan(students);
  }
  const obj = raw as Record<string, unknown>;
  const preset: RoomPreset = ROOM_PRESETS.includes(obj.preset as RoomPreset)
    ? (obj.preset as RoomPreset)
    : 'rows';
  const rules = Array.isArray(obj.rules) ? (obj.rules as SeatingRule[]) : [];
  const frontAtTop = typeof obj.frontAtTop === 'boolean' ? obj.frontAtTop : true;
  const snapToGrid = typeof obj.snapToGrid === 'boolean' ? obj.snapToGrid : true;

  if (Array.isArray(obj.tables)) {
    return syncPlanWithStudents(
      {
        preset,
        tables: obj.tables as RoomTable[],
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
      { preset, tables, rules, frontAtTop, snapToGrid },
      students
    );
  }

  return createInitialPlan(students, preset);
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
