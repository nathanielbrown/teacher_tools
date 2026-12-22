import type {
  CircuitChallenge,
  CircuitComponent,
  CircuitPresetId,
  CircuitSolution,
  CircuitsSettings,
  ComponentKind,
  ComponentSolution,
  EdgeOrientation,
} from './types';

export const GRID_COLS = 7;
export const GRID_ROWS = 5;

export const WIRE_RESISTANCE = 0.002;
export const BATTERY_INTERNAL_R = 0.02;
export const DEFAULT_BATTERY_V = 6;
export const DEFAULT_BULB_R = 12;
export const DEFAULT_BULB_MAX_V = 12;
export const DEFAULT_BUZZER_R = 20;
export const DEFAULT_RESISTOR_R = 10;
export const STANDARD_RESISTOR_VALUES = [
  10, 22, 47, 100, 220, 330, 470, 1000, 2200, 4700, 10000,
] as const;

const DIGIT_COLORS: Record<number, string> = {
  0: '#0f172a', // Black
  1: '#78350f', // Brown
  2: '#dc2626', // Red
  3: '#f97316', // Orange
  4: '#facc15', // Yellow
  5: '#16a34a', // Green
  6: '#2563eb', // Blue
  7: '#7c3aed', // Violet
  8: '#64748b', // Grey
  9: '#f8fafc', // White
};

const MULTIPLIER_COLORS: Record<number, string> = {
  [-1]: '#d4af37', // Gold (x0.1)
  0: '#0f172a',    // Black (x1)
  1: '#78350f',    // Brown (x10)
  2: '#dc2626',    // Red (x100)
  3: '#f97316',    // Orange (x1k)
  4: '#facc15',    // Yellow (x10k)
  5: '#16a34a',    // Green (x100k)
  6: '#2563eb',    // Blue (x1M)
};

/**
 * Returns the 4 IEC 60062 color bands [sig1, sig2, multiplier, tolerance]
 * for a resistor value in ohms (assuming ±5% gold tolerance band).
 */
export const getResistorBands = (ohms: number): [string, string, string, string] => {
  const safe = Math.max(1, Math.round(ohms));
  let exp = Math.floor(Math.log10(safe)) - 1;
  let sig = Math.round(safe / Math.pow(10, exp));
  if (sig >= 100) {
    sig = Math.round(sig / 10);
    exp += 1;
  } else if (sig < 10) {
    sig = safe * 10;
    exp = -1;
  }
  const d1 = Math.max(0, Math.min(9, Math.floor(sig / 10)));
  const d2 = Math.max(0, Math.min(9, sig % 10));
  const multColor = MULTIPLIER_COLORS[exp] ?? '#0f172a';
  return [
    DIGIT_COLORS[d1],
    DIGIT_COLORS[d2],
    multColor,
    '#d4af37', // ±5% Gold tolerance
  ];
};

export const formatResistance = (ohms: number): string => {
  if (ohms >= 1000) {
    const k = ohms / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)} kΩ`;
  }
  return `${Math.round(ohms)} Ω`;
};
export const DEFAULT_MOTOR_R = 10;
export const DEFAULT_LED_R = 20;
export const LED_FORWARD_V = 1.8;
export const LED_MAX_CURRENT_A = 0.35;
export const LED_MAX_VOLTAGE_V = 5.0;
export const VOLTMETER_RESISTANCE = 1e6;
export const DEFAULT_FUSE_RATING_A = 3.0;
export const SHORT_CURRENT_THRESHOLD_A = 12.0;

export const DEFAULT_CIRCUITS_SETTINGS: CircuitsSettings = {
  level: 'simple',
  tabMode: 'build',
  visualStyle: 'illustrated',
  flowDirection: 'conventional',
  showValues: false,
  showCurrentFlow: true,
  activeChallengeId: 'lightBulb',
  solvedIds: [],
};

export const nodeKey = (col: number, row: number): string => `${col},${row}`;

export const edgeKey = (
  col: number,
  row: number,
  orientation: EdgeOrientation
): string => `${orientation}:${col},${row}`;

export const getComponentNodes = (comp: CircuitComponent): [string, string] => {
  const a = nodeKey(comp.col, comp.row);
  const b =
    comp.orientation === 'h'
      ? nodeKey(comp.col + 1, comp.row)
      : nodeKey(comp.col, comp.row + 1);
  return [a, b];
};

/**
 * Solves A * x = b using Gaussian elimination with partial pivoting.
 */
const solveLinearSystem = (matrix: number[][], rhs: number[]): number[] => {
  const n = rhs.length;
  const A = matrix.map((row) => [...row]);
  const b = [...rhs];

  for (let i = 0; i < n; i++) {
    let pivotRow = i;
    let maxVal = Math.abs(A[i][i]);
    for (let r = i + 1; r < n; r++) {
      const val = Math.abs(A[r][i]);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }

    if (pivotRow !== i) {
      [A[i], A[pivotRow]] = [A[pivotRow], A[i]];
      [b[i], b[pivotRow]] = [b[pivotRow], b[i]];
    }

    const pivot = A[i][i];
    if (Math.abs(pivot) < 1e-14) continue;

    for (let r = i + 1; r < n; r++) {
      const factor = A[r][i] / pivot;
      if (factor === 0) continue;
      for (let c = i; c < n; c++) {
        A[r][c] -= factor * A[i][c];
      }
      b[r] -= factor * b[i];
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = b[i];
    for (let c = i + 1; c < n; c++) {
      sum -= A[i][c] * x[c];
    }
    x[i] = Math.abs(A[i][i]) < 1e-14 ? 0 : sum / A[i][i];
  }

  return x;
};

const solvePass = (
  components: CircuitComponent[],
  conductingLeds: Set<string>
): { nodeVoltages: Record<string, number> } => {
  const nodeIndex = new Map<string, number>();
  const registerNode = (key: string) => {
    if (!nodeIndex.has(key)) nodeIndex.set(key, nodeIndex.size);
  };

  for (const comp of components) {
    const [a, b] = getComponentNodes(comp);
    registerNode(a);
    registerNode(b);
  }

  const n = nodeIndex.size;
  const G: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const I: number[] = new Array<number>(n).fill(0);

  // Tiny leak conductance prevents singular matrices on isolated islands
  for (let i = 0; i < n; i++) {
    G[i][i] += 1e-9;
  }

  const firstBattery = components.find((c) => c.kind === 'battery');
  let groundIdx = 0;
  if (firstBattery) {
    const [a, b] = getComponentNodes(firstBattery);
    const negNode = firstBattery.reversed ? b : a;
    groundIdx = nodeIndex.get(negNode) ?? 0;
  }

  const stampConductance = (idxA: number, idxB: number, g: number) => {
    G[idxA][idxA] += g;
    G[idxB][idxB] += g;
    G[idxA][idxB] -= g;
    G[idxB][idxA] -= g;
  };

  for (const comp of components) {
    const [a, b] = getComponentNodes(comp);
    const idxA = nodeIndex.get(a)!;
    const idxB = nodeIndex.get(b)!;

    if (comp.kind === 'switch' && !comp.isClosed) continue;
    if (comp.kind === 'fuse' && comp.isBlown) continue;
    if ((comp.kind === 'bulb' || comp.kind === 'led') && comp.isBurnedOut) continue;

    if (comp.kind === 'battery') {
      const voltage = comp.voltage ?? DEFAULT_BATTERY_V;
      const g = 1 / BATTERY_INTERNAL_R;
      const iNorton = voltage / BATTERY_INTERNAL_R;
      stampConductance(idxA, idxB, g);
      if (comp.reversed) {
        I[idxA] += iNorton;
        I[idxB] -= iNorton;
      } else {
        I[idxB] += iNorton;
        I[idxA] -= iNorton;
      }
      continue;
    }

    if (comp.kind === 'led') {
      if (!conductingLeds.has(comp.id)) continue;
      // Forward diode model: series R with forward voltage drop Vf opposing forward flow
      const rLed = Math.max(1, comp.resistance ?? DEFAULT_LED_R);
      const g = 1 / rLed;
      const iDrop = LED_FORWARD_V / rLed;
      stampConductance(idxA, idxB, g);
      // Forward direction: nodeA -> nodeB unless reversed (nodeB -> nodeA)
      if (comp.reversed) {
        I[idxB] -= iDrop;
        I[idxA] += iDrop;
      } else {
        I[idxA] -= iDrop;
        I[idxB] += iDrop;
      }
      continue;
    }

    let r = WIRE_RESISTANCE;
    if (comp.kind === 'bulb') r = Math.max(0.5, comp.resistance ?? DEFAULT_BULB_R);
    else if (comp.kind === 'buzzer') r = Math.max(1, comp.resistance ?? DEFAULT_BUZZER_R);
    else if (comp.kind === 'resistor') r = Math.max(0.5, comp.resistance ?? DEFAULT_RESISTOR_R);
    else if (comp.kind === 'motor') r = Math.max(1, comp.resistance ?? DEFAULT_MOTOR_R);
    else if (comp.kind === 'voltmeter') r = VOLTMETER_RESISTANCE;

    stampConductance(idxA, idxB, 1 / r);
  }

  // Enforce V[groundIdx] = 0 strongly
  G[groundIdx][groundIdx] += 1e9;
  I[groundIdx] = 0;

  const solvedV = solveLinearSystem(G, I);
  const nodeVoltages: Record<string, number> = {};
  nodeIndex.forEach((idx, key) => {
    nodeVoltages[key] = solvedV[idx];
  });

  return { nodeVoltages };
};

/**
 * Pure DC Nodal Analysis solver using Norton equivalents for batteries and
 * a 2-pass piecewise linear diode check for LEDs.
 */
export const solveCircuit = (components: CircuitComponent[]): CircuitSolution => {
  if (components.length === 0) {
    return {
      nodeVoltages: {},
      byId: {},
      hasShortCircuit: false,
      totalBatteryCurrentA: 0,
      newlyBlownIds: [],
      newlyBurnedOutIds: [],
    };
  }

  // Pass 1: assume all intact LEDs can conduct, then drop any that are reverse-biased
  const conductingLeds = new Set<string>(
    components
      .filter((c) => c.kind === 'led' && !c.isBurnedOut)
      .map((c) => c.id)
  );

  let { nodeVoltages } = solvePass(components, conductingLeds);

  if (conductingLeds.size > 0) {
    let changed = false;
    for (const comp of components) {
      if (comp.kind !== 'led' || !conductingLeds.has(comp.id)) continue;
      const [a, b] = getComponentNodes(comp);
      const dv = (nodeVoltages[a] ?? 0) - (nodeVoltages[b] ?? 0);
      const forwardDv = comp.reversed ? -dv : dv;
      const rLed = Math.max(1, comp.resistance ?? DEFAULT_LED_R);
      const forwardI = (forwardDv - LED_FORWARD_V) / rLed;
      if (forwardI <= 0.001) {
        conductingLeds.delete(comp.id);
        changed = true;
      }
    }
    if (changed) {
      ({ nodeVoltages } = solvePass(components, conductingLeds));
    }
  }

  const byId: Record<string, ComponentSolution> = {};
  let hasShortCircuit = false;
  let totalBatteryCurrentA = 0;
  const newlyBlownIds: string[] = [];
  const newlyBurnedOutIds: string[] = [];

  for (const comp of components) {
    const [a, b] = getComponentNodes(comp);
    const vA = nodeVoltages[a] ?? 0;
    const vB = nodeVoltages[b] ?? 0;
    const dv = vA - vB;
    const absV = Math.abs(dv);

    if (
      (comp.kind === 'switch' && !comp.isClosed) ||
      (comp.kind === 'fuse' && comp.isBlown) ||
      ((comp.kind === 'bulb' || comp.kind === 'led') && comp.isBurnedOut)
    ) {
      byId[comp.id] = {
        id: comp.id,
        currentA: 0,
        voltageDropV: dv,
        powerW: 0,
        brightness: 0,
        isActive: false,
        isShorted: false,
      };
      continue;
    }

    if (comp.kind === 'battery') {
      const voltage = comp.voltage ?? DEFAULT_BATTERY_V;
      const e = comp.reversed ? -voltage : voltage;
      const currentA = (dv + e) / BATTERY_INTERNAL_R;
      const absI = Math.abs(currentA);
      const isShorted = absI >= SHORT_CURRENT_THRESHOLD_A;
      if (isShorted) hasShortCircuit = true;
      totalBatteryCurrentA += absI;

      byId[comp.id] = {
        id: comp.id,
        currentA,
        voltageDropV: Math.abs(vB - vA),
        powerW: Math.abs(currentA * (vB - vA)),
        brightness: 0,
        isActive: absI >= 0.02,
        isShorted,
      };
      continue;
    }

    if (comp.kind === 'led') {
      if (!conductingLeds.has(comp.id)) {
        byId[comp.id] = {
          id: comp.id,
          currentA: 0,
          voltageDropV: dv,
          powerW: 0,
          brightness: 0,
          isActive: false,
          isShorted: false,
        };
        continue;
      }

      const rLed = Math.max(1, comp.resistance ?? DEFAULT_LED_R);
      const forwardDv = comp.reversed ? -dv : dv;
      const forwardI = Math.max(0, (forwardDv - LED_FORWARD_V) / rLed);
      const currentA = comp.reversed ? -forwardI : forwardI;
      const powerW = forwardI * forwardDv;

      if (forwardI > LED_MAX_CURRENT_A || forwardDv > LED_MAX_VOLTAGE_V) {
        newlyBurnedOutIds.push(comp.id);
      }

      const brightness = Math.min(1.5, forwardI / 0.08);
      byId[comp.id] = {
        id: comp.id,
        currentA,
        voltageDropV: dv,
        powerW,
        brightness,
        isActive: forwardI >= 0.01,
        isShorted: false,
      };
      continue;
    }

    let r = WIRE_RESISTANCE;
    if (comp.kind === 'bulb') r = Math.max(0.5, comp.resistance ?? DEFAULT_BULB_R);
    else if (comp.kind === 'buzzer') r = Math.max(1, comp.resistance ?? DEFAULT_BUZZER_R);
    else if (comp.kind === 'resistor') r = Math.max(0.5, comp.resistance ?? DEFAULT_RESISTOR_R);
    else if (comp.kind === 'motor') r = Math.max(1, comp.resistance ?? DEFAULT_MOTOR_R);
    else if (comp.kind === 'voltmeter') r = VOLTMETER_RESISTANCE;

    const currentA = dv / r;
    const absI = Math.abs(currentA);
    const powerW = absI * absI * r;
    const isShorted = comp.kind !== 'voltmeter' && absI >= SHORT_CURRENT_THRESHOLD_A;
    if (isShorted) hasShortCircuit = true;

    let isActive = comp.kind === 'voltmeter' ? absV >= 0.05 : absI >= 0.02;
    let brightness = 0;

    if (comp.kind === 'bulb') {
      const maxV = comp.maxVoltageV ?? DEFAULT_BULB_MAX_V;
      if (absV > maxV) {
        newlyBurnedOutIds.push(comp.id);
      }
      // Smooth voltage-based brightness: 1.5V faint, 3V dim, 6V nominal (1.0), 12V blazing (1.5)
      if (absV >= 0.6) {
        brightness = Math.min(1.5, Math.pow(absV / 6, 1.35));
      }
      isActive = absV >= 0.8;
    } else if (comp.kind === 'buzzer' || comp.kind === 'motor') {
      isActive = absI >= 0.05;
    } else if (comp.kind === 'fuse') {
      const rating = comp.fuseRatingA ?? DEFAULT_FUSE_RATING_A;
      if (absI > rating) {
        newlyBlownIds.push(comp.id);
      }
    }

    byId[comp.id] = {
      id: comp.id,
      currentA,
      voltageDropV: dv,
      powerW,
      brightness,
      isActive,
      isShorted,
    };
  }

  return {
    nodeVoltages,
    byId,
    hasShortCircuit,
    totalBatteryCurrentA,
    newlyBlownIds,
    newlyBurnedOutIds,
  };
};

let componentSeq = 1;

export const makeComponent = (
  kind: ComponentKind,
  col: number,
  row: number,
  orientation: EdgeOrientation,
  overrides: Partial<CircuitComponent> = {}
): CircuitComponent => {
  const base: CircuitComponent = {
    id: `${kind}-${componentSeq++}`,
    kind,
    col,
    row,
    orientation,
  };

  if (kind === 'battery') {
    base.voltage = DEFAULT_BATTERY_V;
    base.reversed = false;
  } else if (kind === 'bulb') {
    base.resistance = DEFAULT_BULB_R;
    base.maxVoltageV = DEFAULT_BULB_MAX_V;
    base.isBurnedOut = false;
  } else if (kind === 'led') {
    base.resistance = DEFAULT_LED_R;
    base.reversed = false;
    base.isBurnedOut = false;
  } else if (kind === 'motor') {
    base.resistance = DEFAULT_MOTOR_R;
  } else if (kind === 'buzzer') {
    base.resistance = DEFAULT_BUZZER_R;
  } else if (kind === 'resistor') {
    base.resistance = DEFAULT_RESISTOR_R;
  } else if (kind === 'switch') {
    base.isClosed = true;
  } else if (kind === 'fuse') {
    base.fuseRatingA = DEFAULT_FUSE_RATING_A;
    base.isBlown = false;
  }

  return { ...base, ...overrides };
};

export const createPresetCircuit = (preset: CircuitPresetId): CircuitComponent[] => {
  if (preset === 'simple') {
    return [
      makeComponent('battery', 2, 3, 'h', { voltage: 6 }),
      makeComponent('wire', 1, 3, 'h'),
      makeComponent('wire', 3, 3, 'h'),
      makeComponent('wire', 1, 1, 'v'),
      makeComponent('wire', 1, 2, 'v'),
      makeComponent('wire', 1, 1, 'h'),
      makeComponent('bulb', 2, 1, 'h'),
      makeComponent('wire', 3, 1, 'h'),
      makeComponent('switch', 4, 1, 'v', { isClosed: true }),
      makeComponent('wire', 4, 2, 'v'),
    ];
  }

  if (preset === 'series') {
    return [
      makeComponent('battery', 2, 3, 'h', { voltage: 6 }),
      makeComponent('wire', 1, 3, 'h'),
      makeComponent('wire', 3, 3, 'h'),
      makeComponent('wire', 4, 3, 'h'),
      makeComponent('wire', 1, 1, 'v'),
      makeComponent('wire', 1, 2, 'v'),
      makeComponent('wire', 1, 1, 'h'),
      makeComponent('bulb', 2, 1, 'h'),
      makeComponent('wire', 3, 1, 'h'),
      makeComponent('bulb', 4, 1, 'h'),
      makeComponent('wire', 5, 1, 'v'),
      makeComponent('wire', 5, 2, 'v'),
    ];
  }

  if (preset === 'parallel') {
    return [
      makeComponent('battery', 2, 3, 'h', { voltage: 6 }),
      makeComponent('wire', 1, 3, 'h'),
      makeComponent('wire', 3, 3, 'h'),
      makeComponent('wire', 4, 3, 'h'),
      makeComponent('wire', 1, 1, 'v'),
      makeComponent('wire', 1, 2, 'v'),
      makeComponent('wire', 5, 1, 'v'),
      makeComponent('wire', 5, 2, 'v'),
      makeComponent('wire', 1, 1, 'h'),
      makeComponent('bulb', 2, 1, 'h'),
      makeComponent('wire', 3, 1, 'h'),
      makeComponent('wire', 4, 1, 'h'),
      makeComponent('wire', 1, 2, 'h'),
      makeComponent('bulb', 2, 2, 'h'),
      makeComponent('wire', 3, 2, 'h'),
      makeComponent('wire', 4, 2, 'h'),
    ];
  }

  if (preset === 'divider') {
    return [
      makeComponent('battery', 2, 3, 'h', { voltage: 12 }),
      makeComponent('wire', 1, 3, 'h'),
      makeComponent('wire', 3, 3, 'h'),
      makeComponent('ammeter', 4, 3, 'h'),
      makeComponent('wire', 1, 1, 'v'),
      makeComponent('wire', 1, 2, 'v'),
      makeComponent('wire', 1, 1, 'h'),
      makeComponent('resistor', 2, 1, 'h', { resistance: 10 }),
      makeComponent('wire', 3, 1, 'h'),
      makeComponent('resistor', 4, 1, 'h', { resistance: 20 }),
      makeComponent('wire', 5, 1, 'v'),
      makeComponent('wire', 5, 2, 'v'),
    ];
  }

  return [
    makeComponent('battery', 2, 3, 'h', { voltage: 6 }),
    makeComponent('fuse', 1, 3, 'h', { fuseRatingA: 3, isBlown: false }),
    makeComponent('wire', 3, 3, 'h'),
    makeComponent('ammeter', 4, 3, 'h'),
    makeComponent('wire', 1, 1, 'v'),
    makeComponent('wire', 1, 2, 'v'),
    makeComponent('wire', 1, 1, 'h'),
    makeComponent('bulb', 2, 1, 'h', { resistance: 12 }),
    makeComponent('wire', 3, 1, 'h'),
    makeComponent('switch', 4, 1, 'h', { isClosed: true }),
    makeComponent('wire', 5, 1, 'v'),
    makeComponent('wire', 5, 2, 'v'),
  ];
};

export const CIRCUIT_CHALLENGES: CircuitChallenge[] = [
  {
    id: 'lightBulb',
    check: (comps, sol) =>
      !sol.hasShortCircuit &&
      comps.some((c) => c.kind === 'bulb' && sol.byId[c.id]?.isActive),
  },
  {
    id: 'useSwitch',
    check: (comps, sol) =>
      !sol.hasShortCircuit &&
      comps.some(
        (c) =>
          c.kind === 'switch' &&
          c.isClosed &&
          Math.abs(sol.byId[c.id]?.currentA ?? 0) >= 0.05
      ) &&
      comps.some((c) => c.kind === 'bulb' && sol.byId[c.id]?.isActive),
  },
  {
    id: 'seriesTwo',
    check: (comps, sol) => {
      if (sol.hasShortCircuit) return false;
      const litBulbs = comps.filter((c) => c.kind === 'bulb' && sol.byId[c.id]?.isActive);
      if (litBulbs.length < 2) return false;
      const currents = litBulbs.map((b) => Math.abs(sol.byId[b.id]?.currentA ?? 0));
      const sameCurrent = Math.abs(currents[0] - currents[1]) < 0.03;
      const battery = comps.find((c) => c.kind === 'battery');
      const batI = battery ? Math.abs(sol.byId[battery.id]?.currentA ?? 0) : 0;
      return sameCurrent && Math.abs(batI - currents[0]) < 0.04;
    },
  },
  {
    id: 'parallelTwo',
    check: (comps, sol) => {
      if (sol.hasShortCircuit) return false;
      const litBulbs = comps.filter((c) => c.kind === 'bulb' && sol.byId[c.id]?.isActive);
      if (litBulbs.length < 2) return false;
      const maxBulbI = Math.max(
        ...litBulbs.map((b) => Math.abs(sol.byId[b.id]?.currentA ?? 0))
      );
      return sol.totalBatteryCurrentA >= maxBulbI * 1.7;
    },
  },
  {
    id: 'targetCurrent',
    advanced: true,
    check: (comps, sol) =>
      !sol.hasShortCircuit &&
      comps.some((c) => {
        if (c.kind !== 'bulb' && c.kind !== 'ammeter') return false;
        const i = Math.abs(sol.byId[c.id]?.currentA ?? 0);
        return i >= 0.45 && i <= 0.55;
      }),
  },
  {
    id: 'safeFuse',
    advanced: true,
    check: (comps, sol) =>
      !sol.hasShortCircuit &&
      comps.some(
        (c) =>
          c.kind === 'fuse' &&
          !c.isBlown &&
          Math.abs(sol.byId[c.id]?.currentA ?? 0) >= 0.05
      ) &&
      comps.some((c) => c.kind === 'bulb' && sol.byId[c.id]?.isActive),
  },
];

export const getChallengeById = (id: string): CircuitChallenge =>
  CIRCUIT_CHALLENGES.find((ch) => ch.id === id) ?? CIRCUIT_CHALLENGES[0];
