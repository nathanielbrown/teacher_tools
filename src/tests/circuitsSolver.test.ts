import { describe, it, expect } from 'vitest';
import {
  CIRCUIT_CHALLENGES,
  createPresetCircuit,
  formatResistance,
  getResistorBands,
  makeComponent,
  solveCircuit,
} from '../components/tools/science/CircuitsBuilder/solver';

describe('CircuitsBuilder DC nodal solver', () => {
  it('solves simple loop accurately according to Ohm law (6V / 12Ω = 0.5A)', () => {
    const circuit = createPresetCircuit('simple');
    const sol = solveCircuit(circuit);
    expect(sol.hasShortCircuit).toBe(false);

    const bulb = circuit.find((c) => c.kind === 'bulb')!;
    const bulbSol = sol.byId[bulb.id];
    expect(bulbSol.isActive).toBe(true);
    expect(Math.abs(bulbSol.currentA)).toBeCloseTo(0.5, 1);
    expect(bulbSol.powerW).toBeCloseTo(3.0, 0);
  });

  it('cuts current to zero when a switch is opened', () => {
    const circuit = createPresetCircuit('simple').map((c) =>
      c.kind === 'switch' ? { ...c, isClosed: false } : c
    );
    const sol = solveCircuit(circuit);
    const bulb = circuit.find((c) => c.kind === 'bulb')!;
    expect(sol.byId[bulb.id].isActive).toBe(false);
    expect(Math.abs(sol.byId[bulb.id].currentA)).toBeLessThan(0.001);
  });

  it('shows series bulbs dimmer than parallel bulbs', () => {
    const series = createPresetCircuit('series');
    const seriesSol = solveCircuit(series);
    const sBulbs = series.filter((c) => c.kind === 'bulb');
    expect(Math.abs(seriesSol.byId[sBulbs[0].id].currentA)).toBeCloseTo(0.25, 1);
    expect(Math.abs(seriesSol.byId[sBulbs[1].id].currentA)).toBeCloseTo(0.25, 1);

    const parallel = createPresetCircuit('parallel');
    const parallelSol = solveCircuit(parallel);
    const pBulbs = parallel.filter((c) => c.kind === 'bulb');
    expect(Math.abs(parallelSol.byId[pBulbs[0].id].currentA)).toBeCloseTo(0.5, 1);
    expect(Math.abs(parallelSol.byId[pBulbs[1].id].currentA)).toBeCloseTo(0.5, 1);
    expect(parallelSol.totalBatteryCurrentA).toBeCloseTo(1.0, 1);
    expect(parallelSol.byId[pBulbs[0].id].powerW).toBeGreaterThan(
      seriesSol.byId[sBulbs[0].id].powerW * 3
    );
  });

  it('solves 12V voltage divider (10Ω + 20Ω -> 4V, 8V, 0.4A)', () => {
    const divider = createPresetCircuit('divider');
    const sol = solveCircuit(divider);
    const resistors = divider.filter((c) => c.kind === 'resistor');
    const ammeter = divider.find((c) => c.kind === 'ammeter')!;

    expect(Math.abs(sol.byId[ammeter.id].currentA)).toBeCloseTo(0.4, 1);
    expect(Math.abs(sol.byId[resistors[0].id].voltageDropV)).toBeCloseTo(4.0, 0);
    expect(Math.abs(sol.byId[resistors[1].id].voltageDropV)).toBeCloseTo(8.0, 0);
  });

  it('detects short circuits and trips overloaded fuses', () => {
    const shortLoop = [
      makeComponent('battery', 1, 2, 'h', { voltage: 6 }),
      makeComponent('fuse', 1, 1, 'h', { fuseRatingA: 3, isBlown: false }),
      makeComponent('wire', 1, 1, 'v'),
      makeComponent('wire', 2, 1, 'v'),
    ];
    const sol = solveCircuit(shortLoop);
    expect(sol.hasShortCircuit).toBe(true);
    expect(sol.newlyBlownIds).toHaveLength(1);
  });

  it('validates all 6 circuit challenges against presets and rejects empty boards', () => {
    const emptySol = solveCircuit([]);
    const solutions: Record<string, ReturnType<typeof createPresetCircuit>> = {
      lightBulb: createPresetCircuit('simple'),
      useSwitch: createPresetCircuit('simple'),
      seriesTwo: createPresetCircuit('series'),
      parallelTwo: createPresetCircuit('parallel'),
      targetCurrent: createPresetCircuit('simple'),
      safeFuse: createPresetCircuit('fuse'),
    };

    for (const ch of CIRCUIT_CHALLENGES) {
      expect(ch.check([], emptySol), `${ch.id} should reject empty`).toBe(false);
      const comps = solutions[ch.id];
      expect(ch.check(comps, solveCircuit(comps)), `${ch.id} should pass`).toBe(true);
    }
  });

  it('scales bulb brightness with voltage and burns out overloaded bulbs', () => {
    const build = (v: number) => [
      makeComponent('battery', 1, 2, 'h', { voltage: v }),
      makeComponent('bulb', 1, 1, 'h', { resistance: 12, maxVoltageV: 12 }),
      makeComponent('wire', 1, 1, 'v'),
      makeComponent('wire', 2, 1, 'v'),
    ];
    const dim = build(3);
    const nom = build(6);
    const over = build(18);
    const dimSol = solveCircuit(dim);
    const nomSol = solveCircuit(nom);
    const overSol = solveCircuit(over);

    expect(nomSol.byId[nom[1].id].brightness).toBeGreaterThan(
      dimSol.byId[dim[1].id].brightness
    );
    expect(overSol.newlyBurnedOutIds).toContain(over[1].id);
  });

  it('respects LED polarity and blocks reverse current', () => {
    const loop = (reversed: boolean) => [
      makeComponent('battery', 1, 2, 'h', { voltage: 3 }),
      makeComponent('led', 1, 1, 'h', { reversed, resistance: 20 }),
      makeComponent('wire', 1, 1, 'v'),
      makeComponent('wire', 2, 1, 'v'),
    ];
    // Battery at (1,2) h has + at (2,2) -> flows (2,2)->(2,1)->(1,1)->(1,2) (so B->A on top edge)
    const revSol = solveCircuit(loop(true));
    const fwdSol = solveCircuit(loop(false));
    expect(revSol.byId[loop(true)[1].id]?.isActive ?? false).toBe(false);
    expect(Object.values(revSol.byId).find((s) => s.id.startsWith('led-'))?.isActive).toBe(true);
    expect(Object.values(fwdSol.byId).find((s) => s.id.startsWith('led-'))?.isActive).toBe(false);
  });

  it('computes accurate IEC 4-band resistor color codes and labels', () => {
    // 10Ω -> Brown, Black, Black, Gold
    expect(getResistorBands(10)).toEqual(['#78350f', '#0f172a', '#0f172a', '#d4af37']);
    // 470Ω -> Yellow, Violet, Brown, Gold
    expect(getResistorBands(470)).toEqual(['#facc15', '#7c3aed', '#78350f', '#d4af37']);
    // 1kΩ -> Brown, Black, Red, Gold
    expect(getResistorBands(1000)).toEqual(['#78350f', '#0f172a', '#dc2626', '#d4af37']);
    expect(formatResistance(470)).toBe('470 Ω');
    expect(formatResistance(4700)).toBe('4.7 kΩ');
  });
});
