import { describe, it, expect } from 'vitest';
import {
  OPTIMAL_CROSSINGS,
  createInitialCrossingState,
  toggleCarry,
  checkConflict,
  crossBridge,
  isCrossingVictory,
  getCrossingHint,
} from '../components/tools/games/BridgeCrossing/logic';

describe('BridgeCrossing logic', () => {
  it('allows carrying only passengers on the farmer side', () => {
    const start = createInitialCrossingState();
    const withChicken = toggleCarry(start, 'chicken');
    expect(withChicken.carrying).toBe('chicken');

    // Tapping the carried item again drops it
    expect(toggleCarry(withChicken, 'chicken').carrying).toBeNull();

    // Cross chicken to right bank
    const { nextState, conflict } = crossBridge(withChicken);
    expect(conflict).toBeNull();
    expect(nextState.farmer).toBe('right');
    expect(nextState.locations.chicken).toBe('right');
    expect(nextState.carrying).toBeNull();

    // Farmer on right cannot pick up fox still on left
    expect(toggleCarry(nextState, 'fox').carrying).toBeNull();
  });

  it('detects fox_chicken and chicken_food conflicts when left unattended', () => {
    expect(
      checkConflict({ fox: 'left', chicken: 'left', food: 'right' }, 'right')
    ).toBe('fox_chicken');

    expect(
      checkConflict({ fox: 'right', chicken: 'left', food: 'left' }, 'right')
    ).toBe('chicken_food');

    // Safe if farmer is on the same bank
    expect(
      checkConflict({ fox: 'left', chicken: 'left', food: 'right' }, 'left')
    ).toBeNull();
  });

  it('replays BFS hints from initial state to win in exactly 7 safe crossings', () => {
    let state = createInitialCrossingState();
    let trips = 0;

    while (!isCrossingVictory(state) && trips < 20) {
      const hint = getCrossingHint(state);
      expect(hint).not.toBeNull();

      const prepared = hint!.carrying ? toggleCarry(state, hint!.carrying) : state;
      const result = crossBridge(prepared);
      expect(result.conflict).toBeNull();
      state = result.nextState;
      trips += 1;
    }

    expect(isCrossingVictory(state)).toBe(true);
    expect(trips).toBe(OPTIMAL_CROSSINGS);
    expect(getCrossingHint(state)).toBeNull();
  });
});
