import { TOOL_PALETTE } from '@data/palettes';
import { alignConnectedPhases } from './physics';
import { GearChallenge, GearPreset } from './types';

export const SANDBOX_PRESETS: GearPreset[] = [
  {
    id: 'two_gears',
    labelId: 'gears.preset.two_gears',
    defaultLabel: '2 Gears',
    gears: alignConnectedPhases([
      {
        id: 'p1-m',
        x: 370,
        y: 280,
        teeth: 16,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
      },
      {
        id: 'p1-2',
        x: 530,
        y: 280,
        teeth: 16,
        color: TOOL_PALETTE[0],
        angle: 0,
      },
    ]),
  },
  {
    id: 'speed_up',
    labelId: 'gears.preset.speed_up',
    defaultLabel: 'Speed Up',
    gears: alignConnectedPhases([
      {
        id: 'p2-m',
        x: 360,
        y: 280,
        teeth: 24,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
      },
      {
        id: 'p2-2',
        x: 520,
        y: 280,
        teeth: 8,
        color: TOOL_PALETTE[1],
        angle: 0,
      },
    ]),
  },
  {
    id: 'slow_down',
    labelId: 'gears.preset.slow_down',
    defaultLabel: 'Slow Down',
    gears: alignConnectedPhases([
      {
        id: 'p3-m',
        x: 360,
        y: 280,
        teeth: 8,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
      },
      {
        id: 'p3-2',
        x: 520,
        y: 280,
        teeth: 24,
        color: TOOL_PALETTE[4],
        angle: 0,
      },
    ]),
  },
  {
    id: 'three_chain',
    labelId: 'gears.preset.three_chain',
    defaultLabel: '3-Gear Chain',
    gears: alignConnectedPhases([
      {
        id: 'p4-m',
        x: 280,
        y: 280,
        teeth: 12,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
      },
      {
        id: 'p4-2',
        x: 420,
        y: 280,
        teeth: 16,
        color: TOOL_PALETTE[6],
        angle: 0,
      },
      {
        id: 'p4-3',
        x: 560,
        y: 280,
        teeth: 12,
        color: TOOL_PALETTE[1],
        angle: 0,
      },
    ]),
  },
  {
    id: 'triangle_jam',
    labelId: 'gears.preset.triangle_jam',
    defaultLabel: 'Triangle Jam',
    gears: alignConnectedPhases([
      {
        id: 'p5-m',
        x: 390,
        y: 330,
        teeth: 12,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
      },
      {
        id: 'p5-2',
        x: 510,
        y: 330,
        teeth: 12,
        color: TOOL_PALETTE[0],
        angle: 0,
      },
      {
        id: 'p5-3',
        x: 450,
        y: 330 - 60 * Math.sqrt(3),
        teeth: 12,
        color: TOOL_PALETTE[5],
        angle: 0,
      },
    ]),
  },
];

export const GEAR_CHALLENGES: GearChallenge[] = [
  {
    id: 'connect',
    titleId: 'gears.challenge.connect.title',
    defaultTitle: 'Connect It',
    goalId: 'gears.challenge.connect.goal',
    defaultGoal: 'Make the star gear spin!',
    gears: alignConnectedPhases([
      {
        id: 'c1-motor',
        x: 310,
        y: 280,
        teeth: 16,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
        locked: true,
      },
      {
        id: 'c1-goal',
        x: 590,
        y: 280,
        teeth: 16,
        color: TOOL_PALETTE[1],
        angle: 0,
        isGoal: true,
        locked: true,
      },
    ]),
    checkSolved: (gears, solution) => {
      const goal = gears.find((g) => g.isGoal);
      if (!goal) return false;
      const state = solution.states[goal.id];
      return Boolean(state && state.isDriven && !state.isJammed);
    },
  },
  {
    id: 'same_way',
    titleId: 'gears.challenge.same_way.title',
    defaultTitle: 'Same Way',
    goalId: 'gears.challenge.same_way.goal',
    defaultGoal: 'Spin the star gear the same way as the motor!',
    gears: alignConnectedPhases([
      {
        id: 'c2-motor',
        x: 310,
        y: 280,
        teeth: 12,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
        locked: true,
      },
      {
        id: 'c2-goal',
        x: 590,
        y: 280,
        teeth: 12,
        color: TOOL_PALETTE[1],
        angle: 0,
        isGoal: true,
        locked: true,
      },
    ]),
    checkSolved: (gears, solution) => {
      const motor = gears.find((g) => g.isMotor);
      const goal = gears.find((g) => g.isGoal);
      if (!motor || !goal) return false;
      const mState = solution.states[motor.id];
      const gState = solution.states[goal.id];
      return Boolean(
        mState &&
          gState &&
          !solution.isAnyJammed &&
          mState.isDriven &&
          gState.isDriven &&
          gState.direction !== 0 &&
          gState.direction === mState.direction
      );
    },
  },
  {
    id: 'double_speed',
    titleId: 'gears.challenge.double_speed.title',
    defaultTitle: 'Twice as Fast',
    goalId: 'gears.challenge.double_speed.goal',
    defaultGoal: 'Add a gear that spins 2× faster!',
    gears: alignConnectedPhases([
      {
        id: 'c3-motor',
        x: 400,
        y: 280,
        teeth: 16,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
        locked: true,
      },
    ]),
    checkSolved: (gears, solution) => {
      if (solution.isAnyJammed) return false;
      return gears.some((g) => {
        if (g.isMotor) return false;
        const state = solution.states[g.id];
        return Boolean(state && state.isDriven && Math.abs(state.ratio - 2) < 0.02);
      });
    },
  },
  {
    id: 'half_speed',
    titleId: 'gears.challenge.half_speed.title',
    defaultTitle: 'Half Speed',
    goalId: 'gears.challenge.half_speed.goal',
    defaultGoal: 'Add a gear that spins at 0.5× speed!',
    gears: alignConnectedPhases([
      {
        id: 'c4-motor',
        x: 380,
        y: 280,
        teeth: 12,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
        locked: true,
      },
    ]),
    checkSolved: (gears, solution) => {
      if (solution.isAnyJammed) return false;
      return gears.some((g) => {
        if (g.isMotor) return false;
        const state = solution.states[g.id];
        return Boolean(state && state.isDriven && Math.abs(state.ratio - 0.5) < 0.02);
      });
    },
  },
  {
    id: 'triple_same',
    titleId: 'gears.challenge.triple_same.title',
    defaultTitle: '3× Same Way',
    goalId: 'gears.challenge.triple_same.goal',
    defaultGoal: 'Make a gear spin 3× faster the same way!',
    gears: alignConnectedPhases([
      {
        id: 'c5-motor',
        x: 300,
        y: 280,
        teeth: 24,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
        locked: true,
      },
    ]),
    checkSolved: (gears, solution) => {
      if (solution.isAnyJammed) return false;
      const motor = gears.find((g) => g.isMotor);
      if (!motor) return false;
      const mState = solution.states[motor.id];
      if (!mState || mState.direction === 0) return false;
      return gears.some((g) => {
        if (g.isMotor) return false;
        const state = solution.states[g.id];
        return Boolean(
          state &&
            state.isDriven &&
            Math.abs(state.ratio - 3) < 0.02 &&
            state.direction === mState.direction
        );
      });
    },
  },
  {
    id: 'unjam',
    titleId: 'gears.challenge.unjam.title',
    defaultTitle: 'Fix the Jam',
    goalId: 'gears.challenge.unjam.goal',
    defaultGoal: 'Unjam the gears so the star gear spins!',
    gears: alignConnectedPhases([
      {
        id: 'c6-motor',
        x: 390,
        y: 330,
        teeth: 12,
        color: TOOL_PALETTE[2],
        angle: 0,
        isMotor: true,
        locked: true,
      },
      {
        id: 'c6-goal',
        x: 510,
        y: 330,
        teeth: 12,
        color: TOOL_PALETTE[1],
        angle: 0,
        isGoal: true,
        locked: true,
      },
      {
        id: 'c6-jammer',
        x: 450,
        y: 330 - 60 * Math.sqrt(3),
        teeth: 12,
        color: TOOL_PALETTE[5],
        angle: 0,
      },
    ]),
    checkSolved: (gears, solution) => {
      if (solution.isAnyJammed) return false;
      const goal = gears.find((g) => g.isGoal);
      if (!goal) return false;
      const state = solution.states[goal.id];
      return Boolean(state && state.isDriven && !state.isJammed);
    },
  },
];
