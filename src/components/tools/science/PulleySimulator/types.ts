export type PulleyMode = 'sandbox' | 'challenges';

export type PulleyRigId = 'fixed_1' | 'movable_2' | 'tackle_3' | 'tackle_4';

export type EquilibriumState = 'lifting' | 'balanced' | 'lowering';

export interface PulleyWheelSpec {
  id: string;
  cx: number;
  isMovable: boolean;
  r: number;
  speedFactor: number;
}

export interface PulleyRigSpec {
  id: PulleyRigId;
  labelId: string;
  defaultLabel: string;
  shortLabel: string;
  mechanicalAdvantage: 1 | 2 | 3 | 4;
  anchor: {
    x: number;
    onMovableBlock: boolean;
  };
  wheels: PulleyWheelSpec[];
  loadX: number;
  effortX: number;
  movableBlockSpan?: [number, number];
}

export interface EffortWeight {
  id: string;
  forceN: number;
  color: string;
}

export interface PulleyMetrics {
  loadForceN: number;
  idealEffortN: number;
  liftEffortN: number;
  holdEffortN: number;
  tensionPerStrandN: number;
  counterweightForceN: number;
  handPullN: number;
  ropePulledMeters: number;
  workInJoules: number;
  workOutJoules: number;
  equilibrium: EquilibriumState;
}

export interface PulleyChallengeEvalState {
  rigId: PulleyRigId;
  loadForceN: number;
  liftMeters: number;
  metrics: PulleyMetrics;
  isDragging: boolean;
}

export interface PulleyChallenge {
  id: string;
  titleId: string;
  defaultTitle: string;
  goalId: string;
  defaultGoal: string;
  initialRigId: PulleyRigId;
  lockRig?: boolean;
  initialLoadForceN: number;
  lockLoad?: boolean;
  forceIdealFriction?: boolean;
  targetLiftMeters?: number;
  checkSolved: (state: PulleyChallengeEvalState) => boolean;
}
