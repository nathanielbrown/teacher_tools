import { describe, expect, it } from 'vitest';
import {
  ATOM_CHALLENGES,
  addElectronAuto,
  addElectronToShell,
  distributeElectrons,
  formatCharge,
  getCharge,
  getChargeKind,
  getElementIdentity,
  getIsotopeHalfLife,
  getPresetAtom,
  getStabilityStatus,
  getTotalElectrons,
  getValenceSummary,
  isChallengeSolved,
  removeElectronAuto,
  removeElectronFromShell,
} from '../components/tools/science/BohrAtom/atomLogic';

describe('BohrAtom logic', () => {
  it('identifies elements, mass numbers, and charges accurately', () => {
    const carbon = getElementIdentity(6);
    expect(carbon?.symbol).toBe('C');
    expect(carbon?.name).toBe('Carbon');
    expect(getElementIdentity(0)).toBeUndefined();
    expect(getElementIdentity(37)).toBeUndefined();

    expect(getCharge(11, 10)).toBe(1);
    expect(getChargeKind(1)).toBe('cation');
    expect(formatCharge(1)).toBe('⁺');
    expect(formatCharge(2)).toBe('²⁺');
    expect(formatCharge(-2)).toBe('²⁻');
    expect(getChargeKind(0)).toBe('neutral');
    expect(formatCharge(0)).toBe('');
  });

  it('distinguishes stable and radioactive isotopes', () => {
    expect(getStabilityStatus(0, 0)).toBe('empty');
    expect(getStabilityStatus(1, 0)).toBe('stable'); // H-1
    expect(getStabilityStatus(1, 2)).toBe('unstable'); // Tritium H-3
    expect(getStabilityStatus(6, 6)).toBe('stable'); // C-12
    expect(getStabilityStatus(6, 7)).toBe('stable'); // C-13
    expect(getStabilityStatus(6, 8)).toBe('unstable'); // C-14
    expect(getStabilityStatus(11, 12)).toBe('stable'); // Na-23
    expect(getStabilityStatus(17, 18)).toBe('stable'); // Cl-35
    expect(getIsotopeHalfLife(6, 8)).toBe('5,730 years'); // C-14
    expect(getIsotopeHalfLife(1, 2)).toBe('12.32 years'); // H-3
    expect(getIsotopeHalfLife(6, 6)).toBeNull(); // C-12 stable
  });

  it('distributes electrons into Bohr shells accurately for atoms and ions', () => {
    expect(distributeElectrons(6, 6)).toEqual([2, 4, 0, 0]);
    expect(distributeElectrons(11, 11)).toEqual([2, 8, 1, 0]);
    expect(distributeElectrons(19, 19)).toEqual([2, 8, 8, 1]);
    expect(distributeElectrons(20, 20)).toEqual([2, 8, 8, 2]);
    // Copper ground state matches @data/elements [2, 8, 18, 1]
    expect(distributeElectrons(29, 29)).toEqual([2, 8, 18, 1]);

    // Shell add/remove respect capacities
    let shells: [number, number, number, number] = [2, 0, 0, 0];
    shells = addElectronToShell(shells, 0); // K already full at 2
    expect(shells).toEqual([2, 0, 0, 0]);
    shells = addElectronToShell(shells, 1);
    expect(shells).toEqual([2, 1, 0, 0]);
    shells = removeElectronFromShell(shells, 1);
    expect(shells).toEqual([2, 0, 0, 0]);

    expect(addElectronAuto([2, 8, 8, 0])).toEqual([2, 8, 8, 1]);
    expect(removeElectronAuto([2, 8, 1, 0])).toEqual([2, 8, 0, 0]);
  });

  it('evaluates valence shell fullness and challenge completion', () => {
    const neon = getPresetAtom(10);
    expect(getValenceSummary(neon.shells, neon.protons).isFullShell).toBe(true);
    expect(getValenceSummary(neon.shells, neon.protons).valenceElectrons).toBe(8);

    const sodium = getPresetAtom(11);
    expect(getValenceSummary(sodium.shells, sodium.protons).isFullShell).toBe(false);
    expect(getValenceSummary(sodium.shells, sodium.protons).valenceElectrons).toBe(1);

    const o2Minus = ATOM_CHALLENGES.find((c) => c.id === 'o-2minus');
    expect(o2Minus).toBeDefined();
    if (o2Minus) {
      const target = getPresetAtom(
        o2Minus.targetProtons,
        o2Minus.targetNeutrons,
        o2Minus.targetElectrons
      );
      expect(getTotalElectrons(target.shells)).toBe(10);
      expect(isChallengeSolved(target, o2Minus)).toBe(true);
      expect(isChallengeSolved(getPresetAtom(8), o2Minus)).toBe(false);
    }
  });
});
