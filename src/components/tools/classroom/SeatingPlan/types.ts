export type RoomPreset = 'rows' | 'pairs' | 'groups' | 'groups6' | 'ushape';

export type PlanPreset = RoomPreset | 'custom';

export type TableKind = 'single' | 'pair' | 'group4' | 'group6';

export type TableRotation = 0 | 90;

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
  rotation?: TableRotation;
  seats: Seat[];
}

export interface SeatingRule {
  id: string;
  kind: RuleKind;
  studentA: string;
  studentB: string;
}

export interface ClassSeatingPlan {
  preset: PlanPreset;
  tables: RoomTable[];
  rules: SeatingRule[];
  frontAtTop: boolean;
  snapToGrid: boolean;
}

export type SeatingPlanStore = Record<string, ClassSeatingPlan>;
