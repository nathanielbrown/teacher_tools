import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { Geoboard } from '../components/tools/math/Geoboard';
import {
  buildPegs,
  computeBandMetrics,
  formatMetricValue,
  insertPegOnEdge,
  moveVertex,
  removeVertex,
} from '../components/tools/math/Geoboard/geometry';
import type { RubberBand } from '../components/tools/math/Geoboard/types';

const renderGeoboard = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <Geoboard />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('Geoboard geometry helpers', () => {
  it('builds expected peg counts for square grids and circular board', () => {
    expect(buildPegs('square', 5)).toHaveLength(25);
    expect(buildPegs('square', 7)).toHaveLength(49);
    expect(buildPegs('square', 10)).toHaveLength(100);
    expect(buildPegs('circle', 5)).toHaveLength(13);
  });

  it('computes exact area, perimeter, and polygon type for square, rectangle, and 3-4-5 triangle', () => {
    const pegs = buildPegs('square', 5);

    // 2x2 square: (0,4)->(2,4)->(2,2)->(0,2) in 5x5 indices
    const squareBand: RubberBand = { id: 'sq', pegs: [0, 2, 12, 10], color: '#6366f1' };
    expect(computeBandMetrics(squareBand, pegs, 'square', 5)).toEqual({
      kind: 'square',
      area: 4,
      perimeter: 8,
      sides: 4,
      isCrossed: false,
    });

    // 3x1 rectangle: indices 0 -> 3 -> 8 -> 5
    const rectBand: RubberBand = { id: 'rect', pegs: [0, 3, 8, 5], color: '#10b981' };
    expect(computeBandMetrics(rectBand, pegs, 'square', 5)).toEqual({
      kind: 'rectangle',
      area: 3,
      perimeter: 8,
      sides: 4,
      isCrossed: false,
    });

    // 3-4-5 right triangle: (0,4), (3,4), (0,0) -> indices 0, 3, 20
    const triBand: RubberBand = { id: 'tri', pegs: [0, 3, 20], color: '#f59e0b' };
    expect(computeBandMetrics(triBand, pegs, 'square', 5)).toEqual({
      kind: 'triangle',
      area: 6,
      perimeter: 12,
      sides: 3,
      isCrossed: false,
    });
  });

  it('detects self-intersecting bowtie shapes and simplifies collinear pegs', () => {
    const pegs = buildPegs('square', 5);

    // Bowtie crossing: 0 -> 12 -> 2 -> 10
    const bowtie: RubberBand = { id: 'cross', pegs: [0, 12, 2, 10], color: '#ef4444' };
    const crossedMetrics = computeBandMetrics(bowtie, pegs, 'square', 5);
    expect(crossedMetrics.isCrossed).toBe(true);
    expect(crossedMetrics.kind).toBe('crossed');
    expect(crossedMetrics.area).toBeNull();

    // Square with an extra collinear midpoint peg (index 1) along top edge
    const squareWithMidpoint: RubberBand = { id: 'sq-mid', pegs: [0, 1, 2, 12, 10], color: '#6366f1' };
    const sqMetrics = computeBandMetrics(squareWithMidpoint, pegs, 'square', 5);
    expect(sqMetrics.kind).toBe('square');
    expect(sqMetrics.area).toBe(4);
    expect(sqMetrics.perimeter).toBe(8);
  });

  it('inserts, moves, and removes vertices while collapsing duplicate pegs', () => {
    expect(insertPegOnEdge([0, 2], 0, 1)).toEqual([0, 1, 2]);
    expect(insertPegOnEdge([0, 2], 0, 0)).toEqual([0, 2]);
    expect(moveVertex([0, 2, 12], 1, 3)).toEqual([0, 3, 12]);
    expect(moveVertex([0, 2, 12], 1, 0)).toEqual([0, 12]);
    expect(removeVertex([0, 2, 12, 10], 2)).toEqual([0, 2, 10]);
    expect(removeVertex([0, 2], 0)).toEqual([0, 2]);
    expect(formatMetricValue(4)).toBe('4');
    expect(formatMetricValue(6.5)).toBe('6.5');
  });
});

describe('Geoboard component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders starter shape measurements, adds/deletes bands, and toggles answers', () => {
    renderGeoboard();

    expect(screen.getByTestId('geoboard-svg')).toBeInTheDocument();
    expect(screen.getByTestId('geoboard-shape-name')).toHaveTextContent('Triangle');
    expect(screen.getByTestId('geoboard-area')).toHaveTextContent('2');

    // Add a second band -> creates a line band and selects it
    fireEvent.click(screen.getByRole('button', { name: 'Add Band' }));
    expect(screen.getByTestId('geoboard-shape-name')).toHaveTextContent('Line');

    // Hide measurements and reveal them again
    fireEvent.click(screen.getByRole('button', { name: 'Hide Answers' }));
    expect(screen.queryByTestId('geoboard-area')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show Area & Perimeter' }));
    expect(screen.getByTestId('geoboard-area')).toBeInTheDocument();

    // Delete the added band -> falls back to starter triangle
    fireEvent.click(screen.getByLabelText('Delete band'));
    expect(screen.getByTestId('geoboard-shape-name')).toHaveTextContent('Triangle');
  });
});
