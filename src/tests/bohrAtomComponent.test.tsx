import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { BohrAtom } from '../components/tools/science/BohrAtom';

const renderTool = () =>
  render(
    <IntlProvider locale="en" defaultLocale="en">
      <SettingsProvider>
        <HeaderProvider>
          <BohrAtom />
        </HeaderProvider>
      </SettingsProvider>
    </IntlProvider>
  );

describe('BohrAtom component', () => {
  it('starts on Carbon-12 and updates element/charge when particles change', () => {
    renderTool();

    expect(screen.getByText('Carbon-12')).toBeInTheDocument();
    expect(screen.getByText('1s² 2s² 2p²')).toBeInTheDocument();

    // Add 1 proton -> Nitrogen-13 (unstable, cation +1)
    fireEvent.click(screen.getByRole('button', { name: 'Add Protons' }));
    expect(screen.getByText('Nitrogen-13')).toBeInTheDocument();
    expect(screen.getByText(/Cation/)).toBeInTheDocument();

    // Balance charge to Neutral Nitrogen
    fireEvent.click(
      screen.getByRole('button', { name: /Balance Charge/i })
    );
    expect(screen.getByText(/Neutral \(0\)/)).toBeInTheDocument();
  });

  it('loads a common ion preset cleanly', () => {
    renderTool();
    fireEvent.click(screen.getByRole('button', { name: 'Na⁺' }));
    expect(screen.getByText('Sodium-23')).toBeInTheDocument();
    expect(screen.getByText(/Cation/)).toBeInTheDocument();
    expect(screen.getByText('1s² 2s² 2p⁶')).toBeInTheDocument();
  });
});
