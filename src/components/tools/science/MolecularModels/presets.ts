import { relaxMoleculeToEquilibrium } from './geometry3d';
import type {
  AtomNode,
  BondEdge,
  BondOrder,
  ElementSymbol,
  MoleculeCategory,
  MoleculeState,
  PresetMolecule,
} from './types';

interface RawPresetSpec {
  id: string;
  formula: string;
  category: MoleculeCategory;
  atoms: readonly { element: ElementSymbol; x: number; y: number; z: number }[];
  bonds: readonly [number, number, BondOrder][];
}

const buildPreset = (spec: RawPresetSpec): PresetMolecule => {
  const atoms: AtomNode[] = spec.atoms.map((a, idx) => ({
    id: `${spec.id}_a${idx}`,
    element: a.element,
    x: a.x,
    y: a.y,
    z: a.z,
  }));
  const bonds: BondEdge[] = spec.bonds.map(([from, to, order], idx) => ({
    id: `${spec.id}_b${idx}`,
    from: `${spec.id}_a${from}`,
    to: `${spec.id}_a${to}`,
    order,
  }));

  return {
    id: spec.id,
    formula: spec.formula,
    category: spec.category,
    state: relaxMoleculeToEquilibrium({ atoms, bonds }, 140),
  };
};

export const PRESET_MOLECULES: readonly PresetMolecule[] = [
  buildPreset({
    id: 'water',
    formula: 'H2O',
    category: 'neutral',
    atoms: [
      { element: 'O', x: 0, y: 0.25, z: 0 },
      { element: 'H', x: -0.82, y: -0.37, z: 0 },
      { element: 'H', x: 0.82, y: -0.37, z: 0 },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  }),
  buildPreset({
    id: 'hydrogen_chloride',
    formula: 'HCl',
    category: 'acid',
    atoms: [
      { element: 'H', x: -0.68, y: 0, z: 0 },
      { element: 'Cl', x: 0.68, y: 0, z: 0 },
    ],
    bonds: [[0, 1, 1]],
  }),
  buildPreset({
    id: 'acetic_acid',
    formula: 'CH3COOH',
    category: 'acid',
    atoms: [
      { element: 'C', x: -1.1, y: 0, z: 0 },
      { element: 'C', x: 0.4, y: 0, z: 0 },
      { element: 'O', x: 1.0, y: 1.1, z: 0 },
      { element: 'O', x: 1.15, y: -1.05, z: 0 },
      { element: 'H', x: -1.5, y: 0.95, z: 0 },
      { element: 'H', x: -1.5, y: -0.5, z: 0.85 },
      { element: 'H', x: -1.5, y: -0.5, z: -0.85 },
      { element: 'H', x: 2.1, y: -0.9, z: 0 },
    ],
    bonds: [
      [0, 1, 1],
      [1, 2, 2],
      [1, 3, 1],
      [0, 4, 1],
      [0, 5, 1],
      [0, 6, 1],
      [3, 7, 1],
    ],
  }),
  buildPreset({
    id: 'carbonic_acid',
    formula: 'H2CO3',
    category: 'acid',
    atoms: [
      { element: 'C', x: 0, y: 0, z: 0 },
      { element: 'O', x: 0, y: 1.25, z: 0 },
      { element: 'O', x: -1.18, y: -0.68, z: 0 },
      { element: 'O', x: 1.18, y: -0.68, z: 0 },
      { element: 'H', x: -1.95, y: -0.1, z: 0 },
      { element: 'H', x: 1.95, y: -0.1, z: 0 },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 1],
      [0, 3, 1],
      [2, 4, 1],
      [3, 5, 1],
    ],
  }),
  buildPreset({
    id: 'sodium_hydroxide',
    formula: 'NaOH',
    category: 'base',
    atoms: [
      { element: 'Na', x: -1.45, y: 0, z: 0 },
      { element: 'O', x: 0.45, y: 0.15, z: 0 },
      { element: 'H', x: 1.35, y: -0.35, z: 0 },
    ],
    bonds: [
      [0, 1, 1],
      [1, 2, 1],
    ],
  }),
  buildPreset({
    id: 'ammonia',
    formula: 'NH3',
    category: 'base',
    atoms: [
      { element: 'N', x: 0, y: 0.35, z: 0 },
      { element: 'H', x: 0.96, y: -0.25, z: 0 },
      { element: 'H', x: -0.48, y: -0.25, z: 0.83 },
      { element: 'H', x: -0.48, y: -0.25, z: -0.83 },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
    ],
  }),
  buildPreset({
    id: 'sodium_chloride',
    formula: 'NaCl',
    category: 'salt',
    atoms: [
      { element: 'Na', x: -1.15, y: 0, z: 0 },
      { element: 'Cl', x: 1.15, y: 0, z: 0 },
    ],
    bonds: [[0, 1, 1]],
  }),
  buildPreset({
    id: 'magnesium_chloride',
    formula: 'MgCl2',
    category: 'salt',
    atoms: [
      { element: 'Mg', x: 0, y: 0, z: 0 },
      { element: 'Cl', x: -2.2, y: 0, z: 0 },
      { element: 'Cl', x: 2.2, y: 0, z: 0 },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  }),
  buildPreset({
    id: 'carbon_dioxide',
    formula: 'CO2',
    category: 'gas',
    atoms: [
      { element: 'C', x: 0, y: 0, z: 0 },
      { element: 'O', x: -1.24, y: 0, z: 0 },
      { element: 'O', x: 1.24, y: 0, z: 0 },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 2],
    ],
  }),
  buildPreset({
    id: 'methane',
    formula: 'CH4',
    category: 'fuel',
    atoms: [
      { element: 'C', x: 0, y: 0, z: 0 },
      { element: 'H', x: 0.66, y: 0.66, z: 0.66 },
      { element: 'H', x: -0.66, y: -0.66, z: 0.66 },
      { element: 'H', x: -0.66, y: 0.66, z: -0.66 },
      { element: 'H', x: 0.66, y: -0.66, z: -0.66 },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
    ],
  }),
  buildPreset({
    id: 'ethanol',
    formula: 'C2H6O',
    category: 'fuel',
    atoms: [
      { element: 'C', x: -1.2, y: -0.2, z: 0 },
      { element: 'C', x: 0.3, y: 0.25, z: 0 },
      { element: 'O', x: 1.25, y: -0.6, z: 0 },
      { element: 'H', x: -1.9, y: 0.6, z: 0 },
      { element: 'H', x: -1.4, y: -0.8, z: 0.85 },
      { element: 'H', x: -1.4, y: -0.8, z: -0.85 },
      { element: 'H', x: 0.5, y: 0.85, z: 0.85 },
      { element: 'H', x: 0.5, y: 0.85, z: -0.85 },
      { element: 'H', x: 2.1, y: -0.2, z: 0 },
    ],
    bonds: [
      [0, 1, 1],
      [1, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
      [0, 5, 1],
      [1, 6, 1],
      [1, 7, 1],
      [2, 8, 1],
    ],
  }),
  buildPreset({
    id: 'hydrogen_peroxide',
    formula: 'H2O2',
    category: 'reactive',
    atoms: [
      { element: 'H', x: -1.1, y: 0.72, z: 0.35 },
      { element: 'O', x: -0.65, y: -0.1, z: 0 },
      { element: 'O', x: 0.65, y: 0.1, z: 0 },
      { element: 'H', x: 1.1, y: -0.72, z: 0.35 },
    ],
    bonds: [
      [0, 1, 1],
      [1, 2, 1],
      [2, 3, 1],
    ],
  }),
  buildPreset({
    id: 'oxygen',
    formula: 'O2',
    category: 'gas',
    atoms: [
      { element: 'O', x: -0.6, y: 0, z: 0 },
      { element: 'O', x: 0.6, y: 0, z: 0 },
    ],
    bonds: [[0, 1, 2]],
  }),
  buildPreset({
    id: 'nitrogen',
    formula: 'N2',
    category: 'gas',
    atoms: [
      { element: 'N', x: -0.56, y: 0, z: 0 },
      { element: 'N', x: 0.56, y: 0, z: 0 },
    ],
    bonds: [[0, 1, 3]],
  }),
  buildPreset({
    id: 'ethene',
    formula: 'C2H4',
    category: 'fuel',
    atoms: [
      { element: 'C', x: -0.67, y: 0, z: 0 },
      { element: 'C', x: 0.67, y: 0, z: 0 },
      { element: 'H', x: -1.24, y: 0.98, z: 0 },
      { element: 'H', x: -1.24, y: -0.98, z: 0 },
      { element: 'H', x: 1.24, y: 0.98, z: 0 },
      { element: 'H', x: 1.24, y: -0.98, z: 0 },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 1],
      [0, 3, 1],
      [1, 4, 1],
      [1, 5, 1],
    ],
  }),
  buildPreset({
    id: 'formaldehyde',
    formula: 'CH2O',
    category: 'reactive',
    atoms: [
      { element: 'C', x: -0.1, y: 0, z: 0 },
      { element: 'O', x: 1.15, y: 0, z: 0 },
      { element: 'H', x: -0.68, y: 0.98, z: 0 },
      { element: 'H', x: -0.68, y: -0.98, z: 0 },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 1],
      [0, 3, 1],
    ],
  }),
];

export const cloneMoleculeState = (state: MoleculeState): MoleculeState => ({
  atoms: state.atoms.map((a) => ({ ...a })),
  bonds: state.bonds.map((b) => ({ ...b })),
});
