export type CircuitLevel = 'simple' | 'advanced';

export type CircuitTabMode = 'build' | 'challenge';

export type ComponentKind =
  | 'wire'
  | 'battery'
  | 'bulb'
  | 'led'
  | 'motor'
  | 'switch'
  | 'buzzer'
  | 'resistor'
  | 'ammeter'
  | 'voltmeter'
  | 'fuse';

export type PaletteTool = ComponentKind | 'select' | 'erase';

export type VisualStyle = 'illustrated' | 'schematic';

export type FlowDirection = 'conventional' | 'electron';

export type EdgeOrientation = 'h' | 'v';

export type CircuitPresetId = 'simple' | 'series' | 'parallel' | 'divider' | 'fuse';

export interface CircuitComponent {
  id: string;
  kind: ComponentKind;
  col: number;
  row: number;
  orientation: EdgeOrientation;
  voltage?: number;
  resistance?: number;
  reversed?: boolean;
  isClosed?: boolean;
  fuseRatingA?: number;
  isBlown?: boolean;
  maxVoltageV?: number;
  isBurnedOut?: boolean;
}

export interface ComponentSolution {
  id: string;
  /** Signed current flowing from nodeA -> nodeB in Amps */
  currentA: number;
  /** Signed voltage drop vA - vB in Volts */
  voltageDropV: number;
  powerW: number;
  brightness: number;
  isActive: boolean;
  isShorted: boolean;
}

export interface CircuitSolution {
  nodeVoltages: Record<string, number>;
  byId: Record<string, ComponentSolution>;
  hasShortCircuit: boolean;
  totalBatteryCurrentA: number;
  newlyBlownIds: string[];
  newlyBurnedOutIds: string[];
}

export interface CircuitExplosion {
  id: string;
  col: number;
  row: number;
  orientation: EdgeOrientation;
  age: number;
}

export interface CircuitChallenge {
  id: string;
  advanced?: boolean;
  check: (components: CircuitComponent[], solution: CircuitSolution) => boolean;
}

export interface CircuitsSettings {
  level: CircuitLevel;
  tabMode: CircuitTabMode;
  visualStyle: VisualStyle;
  flowDirection: FlowDirection;
  showValues: boolean;
  showCurrentFlow: boolean;
  activeChallengeId: string;
  solvedIds: string[];
}
