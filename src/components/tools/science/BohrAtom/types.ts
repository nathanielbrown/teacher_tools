export type AtomMode = 'build' | 'challenge';

export type StabilityStatus = 'empty' | 'stable' | 'unstable';

export type ChargeKind = 'neutral' | 'cation' | 'anion';

export interface BohrAtomSettings {
  mode: AtomMode;
  animateOrbits: boolean;
  showShellLabels: boolean;
  showElectronCloud: boolean;
  showStableHint: boolean;
}

export interface AtomState {
  protons: number;
  neutrons: number;
  /** Number of electrons in each Bohr shell [K, L, M, N]. */
  shells: [number, number, number, number];
}

export interface AtomChallenge {
  id: string;
  targetProtons: number;
  targetNeutrons: number;
  targetElectrons: number;
  label: string;
  difficulty: 'easy' | 'medium' | 'hard';
  hintKey: string;
  hintDefault: string;
}

export interface CommonIonPreset {
  id: string;
  protons: number;
  neutrons: number;
  electrons: number;
  label: string;
}

export interface ValenceSummary {
  valenceElectrons: number;
  outerShellIndex: number;
  outerCapacity: number;
  isFullShell: boolean;
}

export interface BohrProgress {
  solvedIds: string[];
  streak: number;
}
