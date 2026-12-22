import type {
  AtomNode,
  BondEdge,
  BondOrder,
  ElementDef,
  ElementSymbol,
  GeometryShapeId,
  MoleculeAnalysis,
  MoleculeCategory,
  MoleculeState,
  RecognizedMolecule,
} from './types';

export const MAX_ATOMS = 24;

export const ELEMENT_ORDER: readonly ElementSymbol[] = [
  'H',
  'C',
  'N',
  'O',
  'F',
  'Cl',
  'S',
  'P',
  'Na',
  'Mg',
];

export const ELEMENTS: Record<ElementSymbol, ElementDef> = {
  H: {
    symbol: 'H',
    atomicNumber: 1,
    maxValence: 1,
    valenceElectrons: 1,
    lonePairs: 0,
    covalentRadius: 0.37,
    vdwRadius: 1.1,
    color: '#f1f5f9',
    highlightColor: '#ffffff',
    strokeColor: '#64748b',
    textColor: '#0f172a',
    isMetal: false,
  },
  C: {
    symbol: 'C',
    atomicNumber: 6,
    maxValence: 4,
    valenceElectrons: 4,
    lonePairs: 0,
    covalentRadius: 0.77,
    vdwRadius: 1.55,
    color: '#334155',
    highlightColor: '#94a3b8',
    strokeColor: '#0f172a',
    textColor: '#ffffff',
    isMetal: false,
  },
  N: {
    symbol: 'N',
    atomicNumber: 7,
    maxValence: 3,
    valenceElectrons: 5,
    lonePairs: 1,
    covalentRadius: 0.71,
    vdwRadius: 1.45,
    color: '#2563eb',
    highlightColor: '#93c5fd',
    strokeColor: '#1e3a8a',
    textColor: '#ffffff',
    isMetal: false,
  },
  O: {
    symbol: 'O',
    atomicNumber: 8,
    maxValence: 2,
    valenceElectrons: 6,
    lonePairs: 2,
    covalentRadius: 0.66,
    vdwRadius: 1.4,
    color: '#ef4444',
    highlightColor: '#fca5a5',
    strokeColor: '#991b1b',
    textColor: '#ffffff',
    isMetal: false,
  },
  F: {
    symbol: 'F',
    atomicNumber: 9,
    maxValence: 1,
    valenceElectrons: 7,
    lonePairs: 3,
    covalentRadius: 0.64,
    vdwRadius: 1.35,
    color: '#22c55e',
    highlightColor: '#bbf7d0',
    strokeColor: '#166534',
    textColor: '#ffffff',
    isMetal: false,
  },
  Cl: {
    symbol: 'Cl',
    atomicNumber: 17,
    maxValence: 1,
    valenceElectrons: 7,
    lonePairs: 3,
    covalentRadius: 0.99,
    vdwRadius: 1.65,
    color: '#10b981',
    highlightColor: '#a7f3d0',
    strokeColor: '#065f46',
    textColor: '#ffffff',
    isMetal: false,
  },
  S: {
    symbol: 'S',
    atomicNumber: 16,
    maxValence: 2,
    valenceElectrons: 6,
    lonePairs: 2,
    covalentRadius: 1.04,
    vdwRadius: 1.7,
    color: '#eab308',
    highlightColor: '#fef08a',
    strokeColor: '#854d0e',
    textColor: '#0f172a',
    isMetal: false,
  },
  P: {
    symbol: 'P',
    atomicNumber: 15,
    maxValence: 3,
    valenceElectrons: 5,
    lonePairs: 1,
    covalentRadius: 1.07,
    vdwRadius: 1.72,
    color: '#f97316',
    highlightColor: '#fed7aa',
    strokeColor: '#9a3412',
    textColor: '#ffffff',
    isMetal: false,
  },
  Na: {
    symbol: 'Na',
    atomicNumber: 11,
    maxValence: 1,
    valenceElectrons: 1,
    lonePairs: 0,
    covalentRadius: 1.35,
    vdwRadius: 1.85,
    color: '#a855f7',
    highlightColor: '#e9d5ff',
    strokeColor: '#581c87',
    textColor: '#ffffff',
    isMetal: true,
  },
  Mg: {
    symbol: 'Mg',
    atomicNumber: 12,
    maxValence: 2,
    valenceElectrons: 2,
    lonePairs: 0,
    covalentRadius: 1.25,
    vdwRadius: 1.75,
    color: '#14b8a6',
    highlightColor: '#99f6e4',
    strokeColor: '#115e59',
    textColor: '#ffffff',
    isMetal: true,
  },
};

export const isIonicBond = (elA: ElementSymbol, elB: ElementSymbol): boolean =>
  ELEMENTS[elA].isMetal !== ELEMENTS[elB].isMetal;

export const getAtomChargeLabel = (
  state: MoleculeState,
  atomId: string
): string | null => {
  const atom = state.atoms.find((a) => a.id === atomId);
  if (!atom) return null;

  const neighbors = getAtomNeighbors(state, atomId);
  let ionicOrder = 0;
  for (const { atom: other, bond } of neighbors) {
    if (isIonicBond(atom.element, other.element)) {
      ionicOrder += bond.order;
    }
  }
  if (ionicOrder === 0) return null;

  if (ELEMENTS[atom.element].isMetal) {
    return ionicOrder === 1 ? '+' : `${ionicOrder}+`;
  }
  return ionicOrder === 1 ? '−' : `${ionicOrder}−`;
};

export const idealBondLength = (
  elA: ElementSymbol,
  elB: ElementSymbol,
  order: BondOrder = 1
): number => {
  const factor = order === 1 ? 1.0 : order === 2 ? 0.87 : 0.78;
  return Math.max(
    0.95,
    (ELEMENTS[elA].covalentRadius + ELEMENTS[elB].covalentRadius) * factor
  );
};

export const getAtomBondOrderSum = (state: MoleculeState, atomId: string): number => {
  let sum = 0;
  for (const bond of state.bonds) {
    if (bond.from === atomId || bond.to === atomId) {
      sum += bond.order;
    }
  }
  return sum;
};

export const getAtomOpenValence = (state: MoleculeState, atomId: string): number => {
  const atom = state.atoms.find((a) => a.id === atomId);
  if (!atom) return 0;
  const used = getAtomBondOrderSum(state, atomId);
  return Math.max(0, ELEMENTS[atom.element].maxValence - used);
};

export const getUnstableAtomIds = (state: MoleculeState): string[] =>
  state.atoms
    .filter((atom) => getAtomOpenValence(state, atom.id) > 0)
    .map((atom) => atom.id);

export const getAtomNeighbors = (
  state: MoleculeState,
  atomId: string
): { atom: AtomNode; bond: BondEdge }[] => {
  const atomById = new Map(state.atoms.map((a) => [a.id, a]));
  const neighbors: { atom: AtomNode; bond: BondEdge }[] = [];
  for (const bond of state.bonds) {
    if (bond.from === atomId) {
      const other = atomById.get(bond.to);
      if (other) neighbors.push({ atom: other, bond });
    } else if (bond.to === atomId) {
      const other = atomById.get(bond.from);
      if (other) neighbors.push({ atom: other, bond });
    }
  }
  return neighbors;
};

export const findBondBetween = (
  state: MoleculeState,
  atomAId: string,
  atomBId: string
): BondEdge | undefined =>
  state.bonds.find(
    (b) =>
      (b.from === atomAId && b.to === atomBId) ||
      (b.from === atomBId && b.to === atomAId)
  );

export const canIncreaseBond = (
  state: MoleculeState,
  atomAId: string,
  atomBId: string
): boolean => {
  if (atomAId === atomBId) return false;
  const existing = findBondBetween(state, atomAId, atomBId);
  if (existing && existing.order >= 3) return false;
  return (
    getAtomOpenValence(state, atomAId) >= 1 &&
    getAtomOpenValence(state, atomBId) >= 1
  );
};

const normalizeVec = (
  x: number,
  y: number,
  z: number
): { x: number; y: number; z: number } => {
  const len = Math.hypot(x, y, z);
  if (len < 1e-6) return { x: 1, y: 0, z: 0 };
  return { x: x / len, y: y / len, z: z / len };
};

const computeAttachPosition = (
  state: MoleculeState,
  anchor: AtomNode,
  newElement: ElementSymbol
): { x: number; y: number; z: number } => {
  const bondLen = idealBondLength(anchor.element, newElement, 1);
  const neighbors = getAtomNeighbors(state, anchor.id);
  const seed = state.atoms.length * 2.399963229728653;

  if (neighbors.length === 0) {
    return {
      x: anchor.x + bondLen,
      y: anchor.y,
      z: anchor.z,
    };
  }

  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (const { atom: n } of neighbors) {
    const dir = normalizeVec(n.x - anchor.x, n.y - anchor.y, n.z - anchor.z);
    sumX += dir.x;
    sumY += dir.y;
    sumZ += dir.z;
  }

  let dirX = -sumX;
  let dirY = -sumY;
  let dirZ = -sumZ;

  if (Math.hypot(dirX, dirY, dirZ) < 0.25) {
    dirX = Math.cos(seed);
    dirY = Math.sin(seed) * 0.7;
    dirZ = Math.sin(seed * 1.7) * 0.9;
  } else if (neighbors.length === 1) {
    const lonePairs = ELEMENTS[anchor.element].lonePairs;
    const bend = lonePairs > 0 ? 0.65 : 0.35;
    dirY += Math.sin(seed) * bend;
    dirZ += Math.cos(seed) * bend;
  } else if (neighbors.length >= 2) {
    dirZ += (state.atoms.length % 2 === 0 ? 1 : -1) * 0.32;
  }

  const unit = normalizeVec(dirX, dirY, dirZ);
  return {
    x: anchor.x + unit.x * bondLen,
    y: anchor.y + unit.y * bondLen,
    z: anchor.z + unit.z * bondLen,
  };
};

const computeFreePosition = (state: MoleculeState): { x: number; y: number; z: number } => {
  if (state.atoms.length === 0) {
    return { x: 0, y: 0, z: 0 };
  }
  let maxX = -Infinity;
  for (const atom of state.atoms) {
    if (atom.x > maxX) maxX = atom.x;
  }
  const offset = (state.atoms.length % 3 - 1) * 0.45;
  return {
    x: maxX + 2.2,
    y: offset,
    z: 0,
  };
};

export interface AddAtomResult {
  nextState: MoleculeState;
  newAtomId: string | null;
  attached: boolean;
}

export const addAtomToMolecule = (
  state: MoleculeState,
  element: ElementSymbol,
  attachToAtomId: string | null,
  nextIdFn: (prefix: string) => string
): AddAtomResult => {
  if (state.atoms.length >= MAX_ATOMS) {
    return { nextState: state, newAtomId: null, attached: false };
  }

  const anchor = attachToAtomId
    ? state.atoms.find((a) => a.id === attachToAtomId)
    : undefined;
  const canAttach = Boolean(
    anchor && getAtomOpenValence(state, anchor.id) >= 1
  );

  const pos =
    canAttach && anchor
      ? computeAttachPosition(state, anchor, element)
      : computeFreePosition(state);

  const newAtomId = nextIdFn('a');
  const newAtom: AtomNode = {
    id: newAtomId,
    element,
    x: pos.x,
    y: pos.y,
    z: pos.z,
  };

  const nextBonds =
    canAttach && anchor
      ? [
          ...state.bonds,
          {
            id: nextIdFn('b'),
            from: anchor.id,
            to: newAtomId,
            order: 1 as BondOrder,
          },
        ]
      : state.bonds;

  return {
    nextState: {
      atoms: [...state.atoms, newAtom],
      bonds: nextBonds,
    },
    newAtomId,
    attached: canAttach,
  };
};

export interface BondActionResult {
  nextState: MoleculeState;
  action: 'created' | 'upgraded' | 'removed' | 'blocked';
}

export const connectOrUpgradeBond = (
  state: MoleculeState,
  atomAId: string,
  atomBId: string,
  nextIdFn: (prefix: string) => string
): BondActionResult => {
  if (atomAId === atomBId) {
    return { nextState: state, action: 'blocked' };
  }
  const hasA = state.atoms.some((a) => a.id === atomAId);
  const hasB = state.atoms.some((a) => a.id === atomBId);
  if (!hasA || !hasB) {
    return { nextState: state, action: 'blocked' };
  }

  const existing = findBondBetween(state, atomAId, atomBId);
  if (!existing) {
    if (
      getAtomOpenValence(state, atomAId) < 1 ||
      getAtomOpenValence(state, atomBId) < 1
    ) {
      return { nextState: state, action: 'blocked' };
    }
    return {
      nextState: {
        atoms: state.atoms,
        bonds: [
          ...state.bonds,
          { id: nextIdFn('b'), from: atomAId, to: atomBId, order: 1 },
        ],
      },
      action: 'created',
    };
  }

  if (existing.order >= 3 || !canIncreaseBond(state, atomAId, atomBId)) {
    return { nextState: state, action: 'blocked' };
  }

  const nextOrder = (existing.order + 1) as BondOrder;
  return {
    nextState: {
      atoms: state.atoms,
      bonds: state.bonds.map((b) =>
        b.id === existing.id ? { ...b, order: nextOrder } : b
      ),
    },
    action: 'upgraded',
  };
};

export const cycleBondOrder = (
  state: MoleculeState,
  bondId: string
): BondActionResult => {
  const existing = state.bonds.find((b) => b.id === bondId);
  if (!existing) {
    return { nextState: state, action: 'blocked' };
  }

  if (
    existing.order < 3 &&
    canIncreaseBond(state, existing.from, existing.to)
  ) {
    const nextOrder = (existing.order + 1) as BondOrder;
    return {
      nextState: {
        atoms: state.atoms,
        bonds: state.bonds.map((b) =>
          b.id === bondId ? { ...b, order: nextOrder } : b
        ),
      },
      action: 'upgraded',
    };
  }

  return {
    nextState: {
      atoms: state.atoms,
      bonds: state.bonds.filter((b) => b.id !== bondId),
    },
    action: 'removed',
  };
};

export const connectOrCycleBond = (
  state: MoleculeState,
  atomAId: string,
  atomBId: string,
  nextBondIdFn: () => string
): BondActionResult => {
  const existing = findBondBetween(state, atomAId, atomBId);
  if (!existing) {
    return connectOrUpgradeBond(state, atomAId, atomBId, () => nextBondIdFn());
  }
  return cycleBondOrder(state, existing.id);
};

export const removeAtom = (
  state: MoleculeState,
  atomId: string
): MoleculeState => ({
  atoms: state.atoms.filter((a) => a.id !== atomId),
  bonds: state.bonds.filter((b) => b.from !== atomId && b.to !== atomId),
});

export const removeBond = (
  state: MoleculeState,
  bondId: string
): MoleculeState => ({
  atoms: state.atoms,
  bonds: state.bonds.filter((b) => b.id !== bondId),
});

export const fillOpenBondsWithHydrogen = (
  state: MoleculeState,
  nextIdFn: (prefix: string) => string
): MoleculeState => {
  let current: MoleculeState = {
    atoms: [...state.atoms],
    bonds: [...state.bonds],
  };

  const originalIds = state.atoms.map((a) => a.id);
  for (const atomId of originalIds) {
    let open = getAtomOpenValence(current, atomId);
    while (open > 0 && current.atoms.length < MAX_ATOMS) {
      const result = addAtomToMolecule(current, 'H', atomId, nextIdFn);
      if (!result.attached) break;
      current = result.nextState;
      open -= 1;
    }
  }

  return current;
};

export const computeHillFormula = (atoms: readonly AtomNode[]): string => {
  if (atoms.length === 0) return '';
  const counts = new Map<ElementSymbol, number>();
  for (const atom of atoms) {
    counts.set(atom.element, (counts.get(atom.element) ?? 0) + 1);
  }

  const ordered: ElementSymbol[] = [];
  if (counts.has('C')) {
    ordered.push('C');
    if (counts.has('H')) ordered.push('H');
    const rest = Array.from(counts.keys())
      .filter((el) => el !== 'C' && el !== 'H')
      .sort((a, b) => a.localeCompare(b));
    ordered.push(...rest);
  } else {
    const all = Array.from(counts.keys()).sort((a, b) => a.localeCompare(b));
    ordered.push(...all);
  }

  return ordered
    .map((el) => {
      const count = counts.get(el) ?? 0;
      return count === 1 ? el : `${el}${count}`;
    })
    .join('');
};

export const countConnectedComponents = (state: MoleculeState): number => {
  if (state.atoms.length === 0) return 0;
  const adjacency = new Map<string, string[]>();
  for (const atom of state.atoms) {
    adjacency.set(atom.id, []);
  }
  for (const bond of state.bonds) {
    adjacency.get(bond.from)?.push(bond.to);
    adjacency.get(bond.to)?.push(bond.from);
  }

  const visited = new Set<string>();
  let components = 0;

  for (const atom of state.atoms) {
    if (visited.has(atom.id)) continue;
    components += 1;
    const queue = [atom.id];
    visited.add(atom.id);
    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) continue;
      for (const nextId of adjacency.get(current) ?? []) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push(nextId);
        }
      }
    }
  }

  return components;
};

export const getAtomGeometryShape = (
  state: MoleculeState,
  atomId: string
): GeometryShapeId | null => {
  const atom = state.atoms.find((a) => a.id === atomId);
  if (!atom) return null;
  const neighbors = getAtomNeighbors(state, atomId);
  if (neighbors.length < 2) return null;

  const lonePairs = ELEMENTS[atom.element].lonePairs;
  const stericNumber = neighbors.length + lonePairs;

  if (neighbors.length === 2) {
    return lonePairs === 0 ? 'linear' : 'bent';
  }
  if (neighbors.length === 3) {
    return stericNumber >= 4 ? 'trigonal_pyramidal' : 'trigonal_planar';
  }
  if (neighbors.length === 4) {
    return 'tetrahedral';
  }
  return null;
};

export const computeCanonicalSignature = (state: MoleculeState): string => {
  const atomById = new Map(state.atoms.map((a) => [a.id, a]));
  const descriptors: string[] = state.atoms.map((atom) => {
    const incident: string[] = [];
    for (const bond of state.bonds) {
      if (bond.from === atom.id) {
        const other = atomById.get(bond.to);
        if (other) incident.push(`${bond.order}${other.element}`);
      } else if (bond.to === atom.id) {
        const other = atomById.get(bond.from);
        if (other) incident.push(`${bond.order}${other.element}`);
      }
    }
    incident.sort();
    return `${atom.element}:(${incident.join(',')})`;
  });
  descriptors.sort();
  return descriptors.join('|');
};

interface KnownMoleculeDef extends RecognizedMolecule {
  signature: string;
}

const sigFromSpec = (
  elements: readonly ElementSymbol[],
  bonds: readonly [number, number, BondOrder][]
): string => {
  const atoms: AtomNode[] = elements.map((el, i) => ({
    id: `m${i}`,
    element: el,
    x: 0,
    y: 0,
    z: 0,
  }));
  const edges: BondEdge[] = bonds.map(([a, b, order], i) => ({
    id: `e${i}`,
    from: `m${a}`,
    to: `m${b}`,
    order,
  }));
  return computeCanonicalSignature({ atoms, bonds: edges });
};

export const KNOWN_MOLECULES: readonly KnownMoleculeDef[] = [
  // Neutral
  {
    id: 'water',
    formula: 'H2O',
    category: 'neutral',
    signature: sigFromSpec(['O', 'H', 'H'], [[0, 1, 1], [0, 2, 1]]),
  },
  // Acids
  {
    id: 'hydrogen_chloride',
    formula: 'HCl',
    category: 'acid',
    signature: sigFromSpec(['H', 'Cl'], [[0, 1, 1]]),
  },
  {
    id: 'hydrogen_fluoride',
    formula: 'HF',
    category: 'acid',
    signature: sigFromSpec(['H', 'F'], [[0, 1, 1]]),
  },
  {
    id: 'hydrogen_sulfide',
    formula: 'H2S',
    category: 'acid',
    signature: sigFromSpec(['S', 'H', 'H'], [[0, 1, 1], [0, 2, 1]]),
  },
  {
    id: 'carbonic_acid',
    formula: 'H2CO3',
    category: 'acid',
    signature: sigFromSpec(
      ['C', 'O', 'O', 'O', 'H', 'H'],
      [[0, 1, 2], [0, 2, 1], [0, 3, 1], [2, 4, 1], [3, 5, 1]]
    ),
  },
  {
    id: 'acetic_acid',
    formula: 'CH3COOH',
    category: 'acid',
    signature: sigFromSpec(
      ['C', 'C', 'O', 'O', 'H', 'H', 'H', 'H'],
      [[0, 1, 1], [1, 2, 2], [1, 3, 1], [0, 4, 1], [0, 5, 1], [0, 6, 1], [3, 7, 1]]
    ),
  },
  // Bases
  {
    id: 'ammonia',
    formula: 'NH3',
    category: 'base',
    signature: sigFromSpec(['N', 'H', 'H', 'H'], [[0, 1, 1], [0, 2, 1], [0, 3, 1]]),
  },
  {
    id: 'sodium_hydroxide',
    formula: 'NaOH',
    category: 'base',
    signature: sigFromSpec(['Na', 'O', 'H'], [[0, 1, 1], [1, 2, 1]]),
  },
  {
    id: 'magnesium_hydroxide',
    formula: 'Mg(OH)2',
    category: 'base',
    signature: sigFromSpec(
      ['Mg', 'O', 'O', 'H', 'H'],
      [[0, 1, 1], [0, 2, 1], [1, 3, 1], [2, 4, 1]]
    ),
  },
  // Salts
  {
    id: 'sodium_chloride',
    formula: 'NaCl',
    category: 'salt',
    signature: sigFromSpec(['Na', 'Cl'], [[0, 1, 1]]),
  },
  {
    id: 'sodium_fluoride',
    formula: 'NaF',
    category: 'salt',
    signature: sigFromSpec(['Na', 'F'], [[0, 1, 1]]),
  },
  {
    id: 'magnesium_chloride',
    formula: 'MgCl2',
    category: 'salt',
    signature: sigFromSpec(['Mg', 'Cl', 'Cl'], [[0, 1, 1], [0, 2, 1]]),
  },
  {
    id: 'magnesium_oxide',
    formula: 'MgO',
    category: 'salt',
    signature: sigFromSpec(['Mg', 'O'], [[0, 1, 2]]),
  },
  {
    id: 'sodium_oxide',
    formula: 'Na2O',
    category: 'salt',
    signature: sigFromSpec(['Na', 'O', 'Na'], [[0, 1, 1], [1, 2, 1]]),
  },
  // Reactive / Unstable
  {
    id: 'hydrogen_peroxide',
    formula: 'H2O2',
    category: 'reactive',
    isUnstableMolecule: true,
    signature: sigFromSpec(['H', 'O', 'O', 'H'], [[0, 1, 1], [1, 2, 1], [2, 3, 1]]),
  },
  {
    id: 'formaldehyde',
    formula: 'CH2O',
    category: 'reactive',
    isUnstableMolecule: true,
    signature: sigFromSpec(['C', 'O', 'H', 'H'], [[0, 1, 2], [0, 2, 1], [0, 3, 1]]),
  },
  // Fuels
  {
    id: 'methane',
    formula: 'CH4',
    category: 'fuel',
    signature: sigFromSpec(
      ['C', 'H', 'H', 'H', 'H'],
      [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]]
    ),
  },
  {
    id: 'ethane',
    formula: 'C2H6',
    category: 'fuel',
    signature: sigFromSpec(
      ['C', 'C', 'H', 'H', 'H', 'H', 'H', 'H'],
      [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1], [1, 5, 1], [1, 6, 1], [1, 7, 1]]
    ),
  },
  {
    id: 'ethene',
    formula: 'C2H4',
    category: 'fuel',
    signature: sigFromSpec(
      ['C', 'C', 'H', 'H', 'H', 'H'],
      [[0, 1, 2], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1]]
    ),
  },
  {
    id: 'ethyne',
    formula: 'C2H2',
    category: 'fuel',
    signature: sigFromSpec(['C', 'C', 'H', 'H'], [[0, 1, 3], [0, 2, 1], [1, 3, 1]]),
  },
  {
    id: 'propane',
    formula: 'C3H8',
    category: 'fuel',
    signature: sigFromSpec(
      ['C', 'C', 'C', 'H', 'H', 'H', 'H', 'H', 'H', 'H', 'H'],
      [
        [0, 1, 1],
        [1, 2, 1],
        [0, 3, 1],
        [0, 4, 1],
        [0, 5, 1],
        [1, 6, 1],
        [1, 7, 1],
        [2, 8, 1],
        [2, 9, 1],
        [2, 10, 1],
      ]
    ),
  },
  {
    id: 'methanol',
    formula: 'CH4O',
    category: 'fuel',
    signature: sigFromSpec(
      ['C', 'O', 'H', 'H', 'H', 'H'],
      [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1], [1, 5, 1]]
    ),
  },
  {
    id: 'ethanol',
    formula: 'C2H6O',
    category: 'fuel',
    signature: sigFromSpec(
      ['C', 'C', 'O', 'H', 'H', 'H', 'H', 'H', 'H'],
      [[0, 1, 1], [1, 2, 1], [0, 3, 1], [0, 4, 1], [0, 5, 1], [1, 6, 1], [1, 7, 1], [2, 8, 1]]
    ),
  },
  {
    id: 'dimethyl_ether',
    formula: 'C2H6O',
    category: 'fuel',
    signature: sigFromSpec(
      ['C', 'O', 'C', 'H', 'H', 'H', 'H', 'H', 'H'],
      [[0, 1, 1], [1, 2, 1], [0, 3, 1], [0, 4, 1], [0, 5, 1], [2, 6, 1], [2, 7, 1], [2, 8, 1]]
    ),
  },
  {
    id: 'hydrogen',
    formula: 'H2',
    category: 'fuel',
    signature: sigFromSpec(['H', 'H'], [[0, 1, 1]]),
  },
  // Gases & others
  {
    id: 'carbon_dioxide',
    formula: 'CO2',
    category: 'gas',
    signature: sigFromSpec(['C', 'O', 'O'], [[0, 1, 2], [0, 2, 2]]),
  },
  {
    id: 'oxygen',
    formula: 'O2',
    category: 'gas',
    signature: sigFromSpec(['O', 'O'], [[0, 1, 2]]),
  },
  {
    id: 'nitrogen',
    formula: 'N2',
    category: 'gas',
    signature: sigFromSpec(['N', 'N'], [[0, 1, 3]]),
  },
  {
    id: 'chlorine',
    formula: 'Cl2',
    category: 'gas',
    signature: sigFromSpec(['Cl', 'Cl'], [[0, 1, 1]]),
  },
  {
    id: 'fluorine',
    formula: 'F2',
    category: 'gas',
    signature: sigFromSpec(['F', 'F'], [[0, 1, 1]]),
  },
  {
    id: 'phosphine',
    formula: 'PH3',
    category: 'gas',
    signature: sigFromSpec(['P', 'H', 'H', 'H'], [[0, 1, 1], [0, 2, 1], [0, 3, 1]]),
  },
  {
    id: 'hydrogen_cyanide',
    formula: 'HCN',
    category: 'gas',
    signature: sigFromSpec(['H', 'C', 'N'], [[0, 1, 1], [1, 2, 3]]),
  },
  {
    id: 'carbon_tetrachloride',
    formula: 'CCl4',
    category: 'gas',
    signature: sigFromSpec(
      ['C', 'Cl', 'Cl', 'Cl', 'Cl'],
      [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]]
    ),
  },
  {
    id: 'chloroform',
    formula: 'CHCl3',
    category: 'gas',
    signature: sigFromSpec(
      ['C', 'H', 'Cl', 'Cl', 'Cl'],
      [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]]
    ),
  },
];

const KNOWN_BY_SIGNATURE = new Map<string, RecognizedMolecule>(
  KNOWN_MOLECULES.map((m) => [
    m.signature,
    {
      id: m.id,
      formula: m.formula,
      category: m.category,
      ...(m.isUnstableMolecule ? { isUnstableMolecule: true } : {}),
    },
  ])
);

export const recognizeMolecule = (
  state: MoleculeState
): RecognizedMolecule | null => {
  if (state.atoms.length === 0) return null;
  if (countConnectedComponents(state) !== 1) return null;
  const open = state.atoms.reduce(
    (sum, a) => sum + getAtomOpenValence(state, a.id),
    0
  );
  if (open !== 0) return null;
  return KNOWN_BY_SIGNATURE.get(computeCanonicalSignature(state)) ?? null;
};

export const classifyUnrecognizedMolecule = (
  state: MoleculeState
): MoleculeCategory | null => {
  if (state.atoms.length === 0) return null;
  if (countConnectedComponents(state) !== 1) return null;
  const open = state.atoms.reduce(
    (sum, a) => sum + getAtomOpenValence(state, a.id),
    0
  );
  if (open !== 0) return null;

  const atomById = new Map(state.atoms.map((a) => [a.id, a]));
  const hasIonic = state.bonds.some((bond) => {
    const a = atomById.get(bond.from);
    const b = atomById.get(bond.to);
    return a && b ? isIonicBond(a.element, b.element) : false;
  });

  if (!hasIonic) return null;

  // Metal bonded to an -OH group behaves as a base (e.g. metal hydroxide)
  const hasMetalHydroxide = state.atoms.some((atom) => {
    if (!ELEMENTS[atom.element].isMetal) return false;
    return getAtomNeighbors(state, atom.id).some(({ atom: nb }) => {
      if (nb.element !== 'O') return false;
      return getAtomNeighbors(state, nb.id).some((onb) => onb.atom.element === 'H');
    });
  });

  return hasMetalHydroxide ? 'base' : 'salt';
};

const pickPrimaryCentralAtomId = (
  state: MoleculeState,
  selectedAtomId: string | null
): string | null => {
  if (selectedAtomId) {
    const selectedNeighbors = getAtomNeighbors(state, selectedAtomId);
    if (selectedNeighbors.length >= 2) return selectedAtomId;
  }

  let bestId: string | null = null;
  let bestDegree = 1;
  let bestIsCarbon = false;

  for (const atom of state.atoms) {
    const deg = getAtomNeighbors(state, atom.id).length;
    const isCarbon = atom.element === 'C';
    if (deg > bestDegree || (deg === bestDegree && isCarbon && !bestIsCarbon)) {
      bestId = atom.id;
      bestDegree = deg;
      bestIsCarbon = isCarbon;
    }
  }
  return bestId;
};

export const analyzeMolecule = (
  state: MoleculeState,
  selectedAtomId: string | null = null
): MoleculeAnalysis => {
  const atomCount = state.atoms.length;
  const bondCount = state.bonds.length;
  const unstableAtomIds = getUnstableAtomIds(state);
  const openValenceCount = state.atoms.reduce(
    (sum, a) => sum + getAtomOpenValence(state, a.id),
    0
  );
  const componentCount = countConnectedComponents(state);
  const isComplete = atomCount > 0 && componentCount === 1 && openValenceCount === 0;
  const recognized = isComplete ? recognizeMolecule(state) : null;
  const category = isComplete
    ? (recognized?.category ?? classifyUnrecognizedMolecule(state))
    : null;
  const isReactiveMolecule = Boolean(recognized?.isUnstableMolecule);
  const atomById = new Map(state.atoms.map((a) => [a.id, a]));
  const hasIonicBonds = state.bonds.some((b) => {
    const a = atomById.get(b.from);
    const c = atomById.get(b.to);
    return a && c ? isIonicBond(a.element, c.element) : false;
  });
  const centralId = pickPrimaryCentralAtomId(state, selectedAtomId);
  const geometryShape = centralId ? getAtomGeometryShape(state, centralId) : null;

  return {
    formula: computeHillFormula(state.atoms),
    atomCount,
    bondCount,
    openValenceCount,
    componentCount,
    isComplete,
    recognized,
    category,
    unstableAtomIds,
    hasUnstableAtoms: unstableAtomIds.length > 0,
    isReactiveMolecule,
    hasIonicBonds,
    geometryShape,
  };
};
