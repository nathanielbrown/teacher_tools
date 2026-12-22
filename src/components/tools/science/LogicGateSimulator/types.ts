export type GateKind =
  | 'INPUT'
  | 'OUTPUT'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'NAND'
  | 'NOR'
  | 'XOR'
  | 'XNOR';

export type LogicGateKind = Exclude<GateKind, 'INPUT' | 'OUTPUT'>;

export type LogicMode = 'sandbox' | 'challenges';

export type GateStyle = 'symbols' | 'words';

export interface ViewportCamera {
  centerX: number;
  centerY: number;
  zoom: number;
}

export interface CircuitNode {
  id: string;
  kind: GateKind;
  x: number;
  y: number;
  label: string;
  value?: boolean;
  locked?: boolean;
}

export interface CircuitWire {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  toPinIndex: number;
}

export interface CircuitEvaluation {
  nodeValues: Record<string, boolean>;
  wireValues: Record<string, boolean>;
  inputPinValues: Record<string, boolean[]>;
  hasFeedbackLoop: boolean;
}

export interface TruthTableRow {
  inputs: boolean[];
  outputs: boolean[];
  isCurrent: boolean;
}

export interface TruthTableData {
  inputNodes: CircuitNode[];
  outputNodes: CircuitNode[];
  rows: TruthTableRow[];
  tooManyInputs: boolean;
}

export interface ChallengeRowResult {
  inputs: boolean[];
  expected: boolean[];
  actual: boolean[];
  matches: boolean;
  isCurrent: boolean;
}

export interface ChallengeCheckResult {
  solved: boolean;
  passedRows: number;
  totalRows: number;
  allOutputsWired: boolean;
  hasFeedbackLoop: boolean;
  rowResults: ChallengeRowResult[];
}

export interface SandboxPreset {
  id: string;
  labelId: string;
  defaultLabel: string;
  nodes: CircuitNode[];
  wires: CircuitWire[];
}

export interface LogicChallenge {
  id: string;
  titleId: string;
  defaultTitle: string;
  goalId: string;
  defaultGoal: string;
  hintId: string;
  defaultHint: string;
  allowedGates: LogicGateKind[];
  nodes: CircuitNode[];
  wires: CircuitWire[];
  expectedOutputs: (inputs: boolean[]) => boolean[];
}
