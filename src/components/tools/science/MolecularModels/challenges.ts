import type { MoleculeChallenge } from './types';

export const MOLECULE_CHALLENGES: readonly MoleculeChallenge[] = [
  { id: 'water', targetMoleculeId: 'water', targetFormula: 'H2O', category: 'neutral' },
  {
    id: 'hydrogen_chloride',
    targetMoleculeId: 'hydrogen_chloride',
    targetFormula: 'HCl',
    category: 'acid',
  },
  {
    id: 'sodium_chloride',
    targetMoleculeId: 'sodium_chloride',
    targetFormula: 'NaCl',
    category: 'salt',
  },
  {
    id: 'sodium_hydroxide',
    targetMoleculeId: 'sodium_hydroxide',
    targetFormula: 'NaOH',
    category: 'base',
  },
  {
    id: 'carbon_dioxide',
    targetMoleculeId: 'carbon_dioxide',
    targetFormula: 'CO2',
    category: 'gas',
  },
  {
    id: 'ammonia',
    targetMoleculeId: 'ammonia',
    targetFormula: 'NH3',
    category: 'base',
  },
  {
    id: 'methane',
    targetMoleculeId: 'methane',
    targetFormula: 'CH4',
    category: 'fuel',
  },
  {
    id: 'magnesium_chloride',
    targetMoleculeId: 'magnesium_chloride',
    targetFormula: 'MgCl2',
    category: 'salt',
  },
  {
    id: 'formaldehyde',
    targetMoleculeId: 'formaldehyde',
    targetFormula: 'CH2O',
    category: 'reactive',
  },
  {
    id: 'ethanol',
    targetMoleculeId: 'ethanol',
    targetFormula: 'C2H6O',
    category: 'fuel',
  },
];
