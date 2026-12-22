import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { ChemicalFireworks } from '../components/tools/science/ChemicalFireworks';
import { wavelengthToRgb } from '../components/tools/science/ChemicalFireworks/chemicalData';
import { ThermalConduction } from '../components/tools/science/ThermalConduction';
import {
  createInitialBlocks,
  createThermalItem,
  getShapeCells,
  getAvgEnergy,
  touchBlocksTogether,
  stepThermalSimulation,
} from '../components/tools/science/ThermalConduction/simulation';
import { StandingWaveSynthesis } from '../components/tools/science/StandingWaveSynthesis';
import {
  calculateStandingWaveMetrics,
  getHarmonicFrequency,
} from '../components/tools/science/StandingWaveSynthesis/simulation';

const renderWithProviders = (ui: React.ReactElement) => {
  const headerRef: { current: ReturnType<typeof useHeader> | null } = { current: null };
  const HeaderProbe = () => {
    const header = useHeader();
    headerRef.current = header;
    return <>{header.headerActions}</>;
  };

  const view = render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderProbe />
          {ui}
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

  return { ...view, getHeader: () => headerRef.current };
};

describe('ChemicalFireworks', () => {
  beforeEach(() => storage.clear());

  it('maps visible wavelengths to distinct RGB colors', () => {
    expect(wavelengthToRgb(450)).toMatch(/^rgb\(0,\s*\d+,\s*255\)$/);
    expect(wavelengthToRgb(671)).toMatch(/^rgb\(255,\s*0,\s*0\)$/);
  });

  it('switches chemicals, drops pellets into the flame, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<ChemicalFireworks />);

    expect(screen.getByText('589 nm, 590 nm', { exact: false })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Copper Chloride/i }));
    expect(screen.getByText('Blue-Green', { exact: false })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Drop in Flame/i }));
    await act(async () => {
      getHeader()?.onReset?.();
    });
  });
});

describe('ThermalConduction', () => {
  beforeEach(() => storage.clear());

  it('supports distinct shape lattices including hollow rings and rods', () => {
    const ring = getShapeCells('ring');
    const rod = getShapeCells('rod');
    const circle = getShapeCells('circle');
    const lshape = getShapeCells('lshape');

    expect(rod.rows).toBe(3);
    expect(rod.cols).toBe(10);
    expect(ring.cells.some((c) => c.r === 3 && c.c === 3)).toBe(false);
    expect(circle.cells.length).toBeGreaterThan(25);
    expect(lshape.cells.some((c) => c.r === 0 && c.c === 6)).toBe(false);
  });

  it('conducts heat faster through copper than wood while conserving energy across shapes', () => {
    const runTrial = (material: 'copper' | 'wood') => {
      const b1 = createThermalItem(1, 'square', 'copper', 100, 100, 100);
      const b2 = createThermalItem(2, 'ring', material, 0, 200, 100);
      const blocks = touchBlocksTogether([b1, b2], 700, 420, 20);
      const initialTotal =
        blocks[0].particles.reduce((s, p) => s + p.energy, 0) +
        blocks[1].particles.reduce((s, p) => s + p.energy, 0);

      for (let i = 0; i < 60; i++) {
        stepThermalSimulation(blocks, 16.67, 20, true);
      }

      const finalTotal =
        blocks[0].particles.reduce((s, p) => s + p.energy, 0) +
        blocks[1].particles.reduce((s, p) => s + p.energy, 0);
      expect(finalTotal).toBeCloseTo(initialTotal, 4);
      return getAvgEnergy(blocks[1]);
    };

    const copperRingAvg = runTrial('copper');
    const woodRingAvg = runTrial('wood');
    expect(copperRingAvg).toBeGreaterThan(woodRingAvg);
    expect(createInitialBlocks(700, 420)).toHaveLength(2);
  });

  it('adds new shapes, removes items, toggles touching, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<ThermalConduction />);

    // Initially 2 items -> Touch Blocks works
    fireEvent.click(screen.getByRole('button', { name: /Touch Blocks/i }));
    expect(screen.getByRole('button', { name: /Separate/i })).toBeInTheDocument();

    // Select Ring shape + Wood material and Add Item
    fireEvent.click(screen.getByRole('button', { name: 'Ring' }));
    fireEvent.click(screen.getByRole('button', { name: /Wood \(Slow\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Item/i }));

    // Chip for the newly added Wood item appears
    expect(screen.getByText(/Wood • 80°C/i)).toBeInTheDocument();

    // Remove the selected item (Wood)
    fireEvent.click(screen.getByRole('button', { name: /^Remove$/i }));
    expect(screen.queryByText(/Wood • 80°C/i)).not.toBeInTheDocument();

    // Reset restores the 2 default blocks separated
    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByRole('button', { name: /Touch Blocks/i })).toBeInTheDocument();
  });
});

describe('StandingWaveSynthesis', () => {
  beforeEach(() => storage.clear());

  it('computes exact harmonic resonance and node positions', () => {
    const f3 = getHarmonicFrequency(3, 2.0, 1.0);
    expect(f3).toBeCloseTo(3.0, 5);

    const metrics = calculateStandingWaveMetrics({
      frequency: f3,
      waveSpeed: 2.0,
      stringLengthMeters: 1.0,
    });
    expect(metrics.isResonant).toBe(true);
    expect(metrics.nearestHarmonic).toBe(3);
    expect(metrics.nodePositionsM).toHaveLength(4);
    expect(metrics.nodePositionsM[0]).toBeCloseTo(0, 3);
    expect(metrics.nodePositionsM[3]).toBeCloseTo(1.0, 3);
  });

  it('switches harmonics via preset buttons, toggles play/freeze, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<StandingWaveSynthesis />);

    expect(screen.getByText(/Resonance!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'n=3' }));
    expect(screen.getAllByText('3.0 Hz').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Freeze/i }));
    expect(screen.getByRole('button', { name: /Live/i })).toBeInTheDocument();

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getAllByText('2.0 Hz').length).toBeGreaterThanOrEqual(1);
  });
});
