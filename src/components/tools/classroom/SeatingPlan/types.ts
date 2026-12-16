export type RoomPreset = 'rows' | 'pairs' | 'groups';

export type TableKind = 'single' | 'pair' | 'group4';

export type RuleKind = 'apart' | 'together';

export interface Seat {
  id: string;
  label: string;
  student: string | null;
  locked: boolean;
}

export interface RoomTable {
  id: string;
  kind: TableKind;
  x: number;
  y: number;
  seats: Seat[];
}

export interface SeatingRule {
  id: string;
  kind: RuleKind;
  studentA: string;
  studentB: string;
}

export interface ClassSeatingPlan {
  preset: RoomPreset;
  tables: RoomTable[];
  rules: SeatingRule[];
  frontAtTop: boolean;
  snapToGrid: boolean;
}

export type SeatingPlanStore = Record<string, ClassSeatingPlan>;
