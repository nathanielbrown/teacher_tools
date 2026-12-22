import { describe, it, expect } from 'vitest';
import {
  ELEMENTS,
  formatTemperature,
  getElectronConfiguration,
  getElementByNumber,
  getElementBySymbol,
  getMatterState,
  getTrendNormalized,
} from '../data/elements';

describe('Shared 118-element dataset (src/data/elements.ts)', () => {
  it('contains all 118 elements with unique symbols, names, valid grid positions, and exact shell sums', () => {
    expect(ELEMENTS).toHaveLength(118);

    const symbols = new Set<string>();
    const names = new Set<string>();
    const positions = new Set<string>();

    for (let z = 1; z <= 118; z++) {
      const el = getElementByNumber(z);
      expect(el, `Missing element Z=${z}`).toBeDefined();
      expect(symbols.has(el!.symbol), `Duplicate symbol ${el!.symbol}`).toBe(false);
      expect(names.has(el!.name), `Duplicate name ${el!.name}`).toBe(false);
      symbols.add(el!.symbol);
      names.add(el!.name);

      const posKey = `${el!.gridRow},${el!.gridCol}`;
      expect(positions.has(posKey), `Overlapping grid pos ${posKey} for ${el!.symbol}`).toBe(false);
      positions.add(posKey);

      expect(el!.gridRow).toBeGreaterThanOrEqual(1);
      expect(el!.gridRow).toBeLessThanOrEqual(10);
      expect(el!.gridCol).toBeGreaterThanOrEqual(1);
      expect(el!.gridCol).toBeLessThanOrEqual(18);
      expect(el!.commonMassNumber).toBeGreaterThanOrEqual(el!.number);

      const shellSum = el!.shells.reduce((s, c) => s + c, 0);
      expect(shellSum, `${el!.symbol} (Z=${z}) shells sum`).toBe(z);
    }
  });

  it('computes accurate states of matter at room temp and extreme temperatures', () => {
    const hg = getElementBySymbol('Hg')!;
    const br = getElementBySymbol('Br')!;
    const o = getElementBySymbol('O')!;
    const fe = getElementBySymbol('Fe')!;
    const w = getElementBySymbol('W')!;
    const he = getElementBySymbol('He')!;

    expect(getMatterState(hg, 293)).toBe('liquid');
    expect(getMatterState(br, 293)).toBe('liquid');
    expect(getMatterState(o, 293)).toBe('gas');
    expect(getMatterState(he, 293)).toBe('gas');
    expect(getMatterState(fe, 293)).toBe('solid');
    expect(getMatterState(w, 293)).toBe('solid');

    expect(getMatterState(fe, 3500)).toBe('gas');
    expect(getMatterState(w, 3500)).toBe('solid');
    expect(formatTemperature(293.15, 'C')).toBe('20 °C');
    expect(formatTemperature(293.15, 'K')).toBe('293 K');
  });

  it('generates exact electron configurations and normalized periodic trends', () => {
    expect(getElectronConfiguration(1)).toBe('1s¹');
    expect(getElectronConfiguration(6)).toBe('1s² 2s² 2p²');
    expect(getElectronConfiguration(11)).toBe('1s² 2s² 2p⁶ 3s¹');
    expect(getElectronConfiguration(18)).toBe('1s² 2s² 2p⁶ 3s² 3p⁶');

    const f = getElementBySymbol('F')!;
    expect(getTrendNormalized(f, 'electronegativity')).toBeCloseTo(1, 2);
  });
});
