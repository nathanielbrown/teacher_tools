export type Side = 'left' | 'right';

export type PassengerId = 'fox' | 'chicken' | 'food';

export type ConflictType = 'fox_chicken' | 'chicken_food' | null;

export interface CrossingState {
  farmer: Side;
  locations: Record<PassengerId, Side>;
  carrying: PassengerId | null;
  moves: number;
}

export interface CrossingHint {
  carrying: PassengerId | null;
  to: Side;
}

export const PASSENGERS: readonly PassengerId[] = ['fox', 'chicken', 'food'];
export const OPTIMAL_CROSSINGS = 7;

const oppositeSide = (side: Side): Side => (side === 'left' ? 'right' : 'left');

/**
 * Creates the starting state with the farmer and all passengers on the left bank.
 */
export const createInitialCrossingState = (): CrossingState => ({
  farmer: 'left',
  locations: {
    fox: 'left',
    chicken: 'left',
    food: 'left',
  },
  carrying: null,
  moves: 0,
});

/**
 * Selects or unselects a passenger on the farmer's current side to carry across.
 */
export const toggleCarry = (state: CrossingState, item: PassengerId): CrossingState => {
  if (state.locations[item] !== state.farmer) {
    return state;
  }
  return {
    ...state,
    carrying: state.carrying === item ? null : item,
  };
};

/**
 * Checks if any dangerous pair is left unattended on the side opposite the farmer.
 */
export const checkConflict = (
  locations: Record<PassengerId, Side>,
  farmerSide: Side
): ConflictType => {
  const unattended = oppositeSide(farmerSide);
  if (locations.fox === unattended && locations.chicken === unattended) {
    return 'fox_chicken';
  }
  if (locations.chicken === unattended && locations.food === unattended) {
    return 'chicken_food';
  }
  return null;
};

/**
 * Checks if the farmer and all three items have safely reached the right bank.
 */
export const isCrossingVictory = (state: CrossingState): boolean =>
  state.farmer === 'right' &&
  state.locations.fox === 'right' &&
  state.locations.chicken === 'right' &&
  state.locations.food === 'right';

/**
 * Moves the farmer (and optional carried item) across the bridge and evaluates safety/win.
 */
export const crossBridge = (
  state: CrossingState
): { nextState: CrossingState; conflict: ConflictType; isVictory: boolean } => {
  const destination = oppositeSide(state.farmer);
  const nextLocations: Record<PassengerId, Side> = { ...state.locations };

  if (state.carrying && nextLocations[state.carrying] === state.farmer) {
    nextLocations[state.carrying] = destination;
  }

  const nextState: CrossingState = {
    farmer: destination,
    locations: nextLocations,
    carrying: null,
    moves: state.moves + 1,
  };

  const conflict = checkConflict(nextLocations, destination);
  const isVictory = conflict === null && isCrossingVictory(nextState);

  return { nextState, conflict, isVictory };
};

interface SearchNode {
  farmer: Side;
  locations: Record<PassengerId, Side>;
  firstStep: CrossingHint | null;
}

const encodeNode = (farmer: Side, locations: Record<PassengerId, Side>): string =>
  `${farmer}|${locations.fox}|${locations.chicken}|${locations.food}`;

/**
 * Finds the shortest safe next crossing using BFS over the 16-state puzzle graph.
 */
export const getCrossingHint = (state: CrossingState): CrossingHint | null => {
  if (isCrossingVictory(state)) return null;
  if (checkConflict(state.locations, state.farmer) !== null) return null;

  const startKey = encodeNode(state.farmer, state.locations);
  const visited = new Set<string>([startKey]);
  const queue: SearchNode[] = [
    {
      farmer: state.farmer,
      locations: { ...state.locations },
      firstStep: null,
    },
  ];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;

    const nextFarmer = oppositeSide(current.farmer);
    const candidates: Array<PassengerId | null> = [null];
    for (const passenger of PASSENGERS) {
      if (current.locations[passenger] === current.farmer) {
        candidates.push(passenger);
      }
    }

    for (const item of candidates) {
      const nextLocations: Record<PassengerId, Side> = { ...current.locations };
      if (item !== null) {
        nextLocations[item] = nextFarmer;
      }

      if (checkConflict(nextLocations, nextFarmer) !== null) {
        continue;
      }

      const step: CrossingHint = current.firstStep ?? {
        carrying: item,
        to: nextFarmer,
      };

      if (
        nextFarmer === 'right' &&
        nextLocations.fox === 'right' &&
        nextLocations.chicken === 'right' &&
        nextLocations.food === 'right'
      ) {
        return step;
      }

      const key = encodeNode(nextFarmer, nextLocations);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({
          farmer: nextFarmer,
          locations: nextLocations,
          firstStep: step,
        });
      }
    }
  }

  return null;
};
