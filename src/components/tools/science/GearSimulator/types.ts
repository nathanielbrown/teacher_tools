export type ToothCount = 8 | 12 | 16 | 24;

export type GearMode = 'sandbox' | 'challenges';

export interface Gear {
  id: string;
  x: number;
  y: number;
  teeth: ToothCount;
  color: string;
  angle: number;
  isMotor?: boolean;
  isGoal?: boolean;
  locked?: boolean;
}

export interface SolvedGearState {
  id: string;
  rpm: number;
  ratio: number;
  direction: 1 | -1 | 0;
  isDriven: boolean;
  isJammed: boolean;
  neighborIds: string[];
}

export interface GearTrainSolution {
  states: Record<string, SolvedGearState>;
  isAnyJammed: boolean;
}

export interface SnapResult {
  x: number;
  y: number;
  angle: number;
  snappedToIds: string[];
  isOverlapping: boolean;
}

export interface GearPreset {
  id: string;
  labelId: string;
  defaultLabel: string;
  gears: Gear[];
}

export interface GearChallenge {
  id: string;
  titleId: string;
  defaultTitle: string;
  goalId: string;
  defaultGoal: string;
  gears: Gear[];
  checkSolved: (gears: Gear[], solution: GearTrainSolution) => boolean;
}
