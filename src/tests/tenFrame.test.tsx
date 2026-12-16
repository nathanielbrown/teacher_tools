import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { TenFrame } from '../components/tools/math/TenFrame';
import {
  applyTenFrameQuickDelta,
  createDefaultTenFrameState,
  getRekenrekCounts,
  getTenFrameCounts,
  setRekenrekRowFromBeadClick,
} from '../components/tools/math/TenFrame/math';

const renderTenFrame = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <TenFrame />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('TenFrame helpers', () => {
  it('tracks red/yellow ten-frame counts and authentic Rekenrek bead slides', () => {
    const state = createDefaultTenFrameState();
    expect(getTenFrameCounts(state.cells, 1)).toEqual({
      red: 3,
      yellow: 2,
      total: 5,
      empty: 5,
    });

    const added = applyTenFrameQuickDelta(state.cells, 1, 1, 'yellow');
    expect(getTenFrameCounts(added, 1).total).toBe(6);

    expect(setRekenrekRowFromBeadClick(5, 7)).toBe(8);
    expect(setRekenrekRowFromBeadClick(5, 2)).toBe(2);
    expect(getRekenrekCounts([6, 4], 2)).toEqual({
      top: 6,
      bottom: 4,
      total: 10,
      remaining: 10,
    });
  });
});

describe('TenFrame component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('toggles cells, switches to Rekenrek mode and 20-frame, and hides/shows total', () => {
    renderTenFrame();

    expect(screen.getByTestId('tenframe-total')).toHaveTextContent('5');
    expect(screen.getByTestId('tenframe-equation')).toHaveTextContent('3 + 2 = 5');

    // Add a red counter in cell 6 (index 5)
    fireEvent.click(screen.getByTestId('tenframe-cell-5'));
    expect(screen.getByTestId('tenframe-total')).toHaveTextContent('6');

    // Switch to 20
    fireEvent.click(screen.getByRole('button', { name: '20' }));
    expect(screen.getByTestId('ten-frame-grid-1')).toBeInTheDocument();

    // Hide Total
    fireEvent.click(screen.getByRole('button', { name: 'Hide Total' }));
    expect(screen.getByTestId('tenframe-total')).toHaveTextContent('?');

    // Switch to Rekenrek mode
    fireEvent.click(screen.getByRole('button', { name: 'Show Total' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rekenrek' }));
    expect(screen.getByTestId('rekenrek-rod-0')).toBeInTheDocument();
    expect(screen.getByTestId('rekenrek-rod-1')).toBeInTheDocument();

    // Click bead 8 on rod 0 (index 7 -> 8 beads on left)
    fireEvent.click(screen.getByTestId('rekenrek-bead-0-7'));
    expect(screen.getByTestId('tenframe-total')).toHaveTextContent('8');
  });
});
