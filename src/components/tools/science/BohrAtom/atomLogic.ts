import { getElementByNumber, type ElementInfo } from '@data/elements';
import type {
  AtomChallenge,
  AtomState,
  ChargeKind,
  CommonIonPreset,
  StabilityStatus,
  ValenceSummary,
} from './types';

export const MAX_PROTONS = 36;
export const MAX_NEUTRONS = 54;
export const MAX_ELECTRONS = 38;

export const SHELL_NAMES = ['K', 'L', 'M', 'N'] as const;
export const SHELL_CAPACITIES: [number, number, number, number] = [2, 8, 18, 18];

/** Naturally occurring stable neutron counts for elements Z = 1..36. */
export const STABLE_NEUTRONS: Record<number, number[]> = {
  1: [0, 1],
  2: [1, 2],
  3: [3, 4],
  4: [5],
  5: [5, 6],
  6: [6, 7],
  7: [7, 8],
  8: [8, 9, 10],
  9: [10],
  10: [10, 11, 12],
  11: [12],
  12: [12, 13, 14],
  13: [14],
  14: [14, 15, 16],
  15: [16],
  16: [16, 17, 18, 20],
  17: [18, 20],
  18: [18, 20, 22],
  19: [20, 22],
  20: [20, 22, 23, 24, 26],
  21: [24],
  22: [24, 25, 26, 27, 28],
  23: [28],
  24: [26, 28, 29, 30],
  25: [30],
  26: [28, 30, 31, 32],
  27: [32],
  28: [30, 32, 33, 34, 36],
  29: [34, 36],
  30: [34, 36, 37, 38, 40],
  31: [38, 40],
  32: [38, 40, 41, 42],
  33: [42],
  34: [40, 42, 43, 44, 46],
  35: [44, 46],
  36: [42, 44, 46, 47, 48, 50],
};

export const COMMON_ION_PRESETS: CommonIonPreset[] = [
  { id: 'li-plus', protons: 3, neutrons: 4, electrons: 2, label: 'Li⁺' },
  { id: 'o-2minus', protons: 8, neutrons: 8, electrons: 10, label: 'O²⁻' },
  { id: 'f-minus', protons: 9, neutrons: 10, electrons: 10, label: 'F⁻' },
  { id: 'na-plus', protons: 11, neutrons: 12, electrons: 10, label: 'Na⁺' },
  { id: 'mg-2plus', protons: 12, neutrons: 12, electrons: 10, label: 'Mg²⁺' },
  { id: 'al-3plus', protons: 13, neutrons: 14, electrons: 10, label: 'Al³⁺' },
  { id: 'cl-minus', protons: 17, neutrons: 18, electrons: 18, label: 'Cl⁻' },
  { id: 'k-plus', protons: 19, neutrons: 20, electrons: 18, label: 'K⁺' },
  { id: 'ca-2plus', protons: 20, neutrons: 20, electrons: 18, label: 'Ca²⁺' },
];

export const ATOM_CHALLENGES: AtomChallenge[] = [
  {
    id: 'h-1',
    targetProtons: 1,
    targetNeutrons: 0,
    targetElectrons: 1,
    label: '¹H (Hydrogen-1)',
    difficulty: 'easy',
    hintKey: 'bohratom.hint.h1',
    hintDefault: '1 proton, 0 neutrons, and 1 electron in the K shell.',
  },
  {
    id: 'he-4',
    targetProtons: 2,
    targetNeutrons: 2,
    targetElectrons: 2,
    label: '⁴He (Helium-4)',
    difficulty: 'easy',
    hintKey: 'bohratom.hint.he4',
    hintDefault: 'Atomic number 2 with mass number 4 and a full K shell.',
  },
  {
    id: 'li-7',
    targetProtons: 3,
    targetNeutrons: 4,
    targetElectrons: 3,
    label: '⁷Li (Lithium-7)',
    difficulty: 'easy',
    hintKey: 'bohratom.hint.li7',
    hintDefault: '3 protons, 4 neutrons, and 3 electrons (2 in K, 1 in L).',
  },
  {
    id: 'c-12',
    targetProtons: 6,
    targetNeutrons: 6,
    targetElectrons: 6,
    label: '¹²C (Carbon-12)',
    difficulty: 'easy',
    hintKey: 'bohratom.hint.c12',
    hintDefault: '6 protons, 6 neutrons, and 6 electrons.',
  },
  {
    id: 'n-14',
    targetProtons: 7,
    targetNeutrons: 7,
    targetElectrons: 7,
    label: '¹⁴N (Nitrogen-14)',
    difficulty: 'medium',
    hintKey: 'bohratom.hint.n14',
    hintDefault: 'Atomic number 7, mass number 14, neutral charge.',
  },
  {
    id: 'o-16',
    targetProtons: 8,
    targetNeutrons: 8,
    targetElectrons: 8,
    label: '¹⁶O (Oxygen-16)',
    difficulty: 'medium',
    hintKey: 'bohratom.hint.o16',
    hintDefault: '8 protons, 8 neutrons, and 8 electrons.',
  },
  {
    id: 'c-14',
    targetProtons: 6,
    targetNeutrons: 8,
    targetElectrons: 6,
    label: '¹⁴C (Carbon-14 Isotope)',
    difficulty: 'medium',
    hintKey: 'bohratom.hint.c14',
    hintDefault: 'A radioactive isotope of carbon with mass number 14.',
  },
  {
    id: 'na-23',
    targetProtons: 11,
    targetNeutrons: 12,
    targetElectrons: 11,
    label: '²³Na (Sodium-23)',
    difficulty: 'medium',
    hintKey: 'bohratom.hint.na23',
    hintDefault: '11 protons, 12 neutrons, and 11 electrons (2, 8, 1).',
  },
  {
    id: 'o-2minus',
    targetProtons: 8,
    targetNeutrons: 8,
    targetElectrons: 10,
    label: '¹⁶O²⁻ (Oxide Ion)',
    difficulty: 'hard',
    hintKey: 'bohratom.hint.o2minus',
    hintDefault: 'Oxygen-16 that has gained 2 extra electrons for a full octet.',
  },
  {
    id: 'na-plus',
    targetProtons: 11,
    targetNeutrons: 12,
    targetElectrons: 10,
    label: '²³Na⁺ (Sodium Ion)',
    difficulty: 'hard',
    hintKey: 'bohratom.hint.naPlus',
    hintDefault: 'Sodium-23 after losing its 1 valence electron.',
  },
  {
    id: 'cl-minus',
    targetProtons: 17,
    targetNeutrons: 18,
    targetElectrons: 18,
    label: '³⁵Cl⁻ (Chloride Ion)',
    difficulty: 'hard',
    hintKey: 'bohratom.hint.clMinus',
    hintDefault: 'Chlorine-35 with 1 extra electron (charge 1−).',
  },
  {
    id: 'mg-2plus',
    targetProtons: 12,
    targetNeutrons: 12,
    targetElectrons: 10,
    label: '²⁴Mg²⁺ (Magnesium Ion)',
    difficulty: 'hard',
    hintKey: 'bohratom.hint.mg2Plus',
    hintDefault: 'Magnesium-24 after losing 2 valence electrons.',
  },
];

const SUPERSCRIPT_DIGITS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

export const toSuperscript = (value: number): string =>
  String(Math.abs(Math.round(value)))
    .split('')
    .map((ch) => SUPERSCRIPT_DIGITS[Number(ch)] ?? ch)
    .join('');

export const getTotalElectrons = (shells: readonly number[]): number =>
  shells.reduce((sum, n) => sum + n, 0);

export const getElementIdentity = (protons: number): ElementInfo | undefined =>
  protons >= 1 && protons <= MAX_PROTONS ? getElementByNumber(protons) : undefined;

export const getCharge = (protons: number, electrons: number): number =>
  protons - electrons;

export const getChargeKind = (charge: number): ChargeKind => {
  if (charge > 0) return 'cation';
  if (charge < 0) return 'anion';
  return 'neutral';
};

export const formatCharge = (charge: number): string => {
  if (charge === 0) return '';
  const magnitude = Math.abs(charge) === 1 ? '' : toSuperscript(charge);
  return `${magnitude}${charge > 0 ? '⁺' : '⁻'}`;
};

export const getStabilityStatus = (
  protons: number,
  neutrons: number
): StabilityStatus => {
  if (protons <= 0) return 'empty';
  const stable = STABLE_NEUTRONS[protons];
  if (!stable) return 'unstable';
  return stable.includes(neutrons) ? 'stable' : 'unstable';
};

/**
 * Distribute electrons into Bohr shells [K, L, M, N] using the element's
 * ground-state shell pattern when neutral or simple Madelung/Bohr school filling
 * (2, 8, 8, 2 -> 2, 8, 18, 8) so K..Ca follow the octet rule cleanly.
 */
export const distributeElectrons = (
  electronCount: number,
  protons?: number
): [number, number, number, number] => {
  const count = Math.max(0, Math.min(MAX_ELECTRONS, Math.round(electronCount)));
  if (count === 0) return [0, 0, 0, 0];

  // For exact neutral ground state of a known element, match @data/elements shells.
  if (protons && protons === count) {
    const el = getElementByNumber(protons);
    if (el && el.shells.length <= 4) {
      return [
        el.shells[0] ?? 0,
        el.shells[1] ?? 0,
        el.shells[2] ?? 0,
        el.shells[3] ?? 0,
      ];
    }
  }

  // Standard introductory Bohr filling up to 20 (2, 8, 8, 2), then fill M up to 18, then N.
  const out: [number, number, number, number] = [0, 0, 0, 0];
  let rem = count;
  const fill = (idx: number, cap: number) => {
    if (rem <= 0) return;
    const take = Math.min(cap - out[idx], rem);
    out[idx] += take;
    rem -= take;
  };

  fill(0, 2); // K (max 2)
  fill(1, 8); // L (max 8)
  fill(2, 8); // M initial octet (8)
  fill(3, 2); // N (4s pair for K, Ca)
  fill(2, 18); // M transition block (3d up to 18)
  fill(3, 18); // N (4p and beyond)
  return out;
};

export const getPresetAtom = (
  protons: number,
  neutrons?: number,
  electrons?: number
): AtomState => {
  const clampedP = Math.max(0, Math.min(MAX_PROTONS, Math.round(protons)));
  const el = getElementIdentity(clampedP);
  const defaultN = el ? el.commonMassNumber - clampedP : 0;
  const finalN = Math.max(
    0,
    Math.min(MAX_NEUTRONS, Math.round(neutrons ?? defaultN))
  );
  const finalE = Math.max(
    0,
    Math.min(MAX_ELECTRONS, Math.round(electrons ?? clampedP))
  );
  return {
    protons: clampedP,
    neutrons: finalN,
    shells: distributeElectrons(finalE, clampedP),
  };
};

export const addElectronAuto = (
  shells: [number, number, number, number]
): [number, number, number, number] => {
  const total = getTotalElectrons(shells);
  if (total >= MAX_ELECTRONS) return shells;
  return distributeElectrons(total + 1);
};

export const removeElectronAuto = (
  shells: [number, number, number, number]
): [number, number, number, number] => {
  const next: [number, number, number, number] = [...shells];
  for (let i = next.length - 1; i >= 0; i--) {
    if (next[i] > 0) {
      next[i] -= 1;
      return next;
    }
  }
  return next;
};

export const addElectronToShell = (
  shells: [number, number, number, number],
  shellIdx: number
): [number, number, number, number] => {
  if (shellIdx < 0 || shellIdx > 3) return shells;
  if (getTotalElectrons(shells) >= MAX_ELECTRONS) return shells;
  if (shells[shellIdx] >= SHELL_CAPACITIES[shellIdx]) return shells;
  const next: [number, number, number, number] = [...shells];
  next[shellIdx] += 1;
  return next;
};

export const removeElectronFromShell = (
  shells: [number, number, number, number],
  shellIdx: number
): [number, number, number, number] => {
  if (shellIdx < 0 || shellIdx > 3) return shells;
  if (shells[shellIdx] <= 0) return shells;
  const next: [number, number, number, number] = [...shells];
  next[shellIdx] -= 1;
  return next;
};

export const getValenceSummary = (
  shells: readonly number[],
  protons: number
): ValenceSummary => {
  let outerIdx = -1;
  for (let i = shells.length - 1; i >= 0; i--) {
    if (shells[i] > 0) {
      outerIdx = i;
      break;
    }
  }
  if (outerIdx === -1) {
    return {
      valenceElectrons: 0,
      outerShellIndex: -1,
      outerCapacity: 2,
      isFullShell: false,
    };
  }
  const valence = shells[outerIdx];
  const outerCap = outerIdx === 0 ? 2 : outerIdx === 1 ? 8 : protons <= 20 ? 8 : SHELL_CAPACITIES[outerIdx];
  const isFull =
    (outerIdx === 0 && valence === 2) ||
    (outerIdx === 1 && valence === 8) ||
    (outerIdx === 2 && (valence === 8 || valence === 18)) ||
    (outerIdx === 3 && valence >= 8);
  return {
    valenceElectrons: valence,
    outerShellIndex: outerIdx,
    outerCapacity: outerCap,
    isFullShell: isFull,
  };
};

export const isChallengeSolved = (
  state: AtomState,
  challenge: AtomChallenge
): boolean =>
  state.protons === challenge.targetProtons &&
  state.neutrons === challenge.targetNeutrons &&
  getTotalElectrons(state.shells) === challenge.targetElectrons;

export const getShellElectronNotation = (shells: readonly number[]): string => {
  let lastNonZero = -1;
  for (let i = shells.length - 1; i >= 0; i--) {
    if (shells[i] > 0) {
      lastNonZero = i;
      break;
    }
  }
  if (lastNonZero === -1) return '0';
  return shells.slice(0, lastNonZero + 1).join(', ');
};

/** Well-known radioactive isotope half-lives keyed by `"protons-neutrons"`. */
export const ISOTOPE_HALF_LIVES: Record<string, string> = {
  '1-2': '12.32 years',
  '2-3': '7×10⁻²² s',
  '2-4': '0.807 s',
  '3-5': '0.84 s',
  '4-3': '53.2 days',
  '4-4': '8.2×10⁻¹⁷ s',
  '4-6': '1.39 million years',
  '5-3': '0.77 s',
  '6-4': '19.3 s',
  '6-5': '20.4 min',
  '6-8': '5,730 years',
  '7-6': '9.97 min',
  '7-9': '7.13 s',
  '8-7': '122.2 s',
  '8-11': '26.9 s',
  '9-9': '109.8 min',
  '9-11': '11.2 s',
  '10-9': '17.2 s',
  '10-13': '37.2 s',
  '11-11': '2.60 years',
  '11-13': '15.0 hours',
  '12-15': '9.46 min',
  '12-16': '20.9 hours',
  '13-13': '717,000 years',
  '13-15': '2.24 min',
  '14-17': '2.62 hours',
  '14-18': '153 years',
  '15-15': '2.50 min',
  '15-17': '14.3 days',
  '15-18': '25.3 days',
  '16-19': '87.5 days',
  '17-19': '301,000 years',
  '17-21': '37.2 min',
  '18-19': '35.0 days',
  '18-21': '269 years',
  '18-23': '1.83 hours',
  '19-21': '1.25 billion years',
  '19-23': '12.4 hours',
  '20-21': '102,000 years',
  '20-25': '4.54 days',
  '21-25': '83.8 days',
  '22-22': '60.0 years',
  '23-25': '16.0 days',
  '24-27': '27.7 days',
  '25-28': '3.7 million years',
  '25-29': '312 days',
  '26-29': '2.74 years',
  '26-33': '44.5 days',
  '27-30': '272 days',
  '27-31': '70.9 days',
  '27-33': '5.27 years',
  '28-31': '76,000 years',
  '28-35': '100.1 years',
  '29-35': '12.7 hours',
  '29-38': '61.8 hours',
  '30-35': '244 days',
  '31-36': '3.26 days',
  '32-36': '271 days',
  '33-39': '26.0 hours',
  '34-41': '120 days',
  '34-45': '327,000 years',
  '35-42': '57.0 hours',
  '35-47': '35.3 hours',
  '36-45': '229,000 years',
  '36-49': '10.76 years',
};

export const getIsotopeHalfLife = (
  protons: number,
  neutrons: number
): string | null => {
  if (protons <= 0) return null;
  if (getStabilityStatus(protons, neutrons) !== 'unstable') return null;
  return ISOTOPE_HALF_LIVES[`${protons}-${neutrons}`] ?? null;
};
