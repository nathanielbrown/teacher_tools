import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { MolecularModels } from '../components/tools/science/MolecularModels';
import { storage } from '@utils';
import enMessages from '../i18n/en.json';

const HeaderActionsMirror: React.FC = () => {
  const { headerActions } = useHeader();
  return <div data-testid="header-actions">{headerActions}</div>;
};

const renderTool = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderActionsMirror />
          <MolecularModels />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('MolecularModels component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('switches between 3D and 2D views and updates available controls', () => {
    renderTool();

    // Starts in 3D with camera presets visible
    expect(screen.getByRole('button', { name: 'Front' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Top' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Side' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Move' })).not.toBeInTheDocument();

    // Switch to 2D: camera rotation presets disappear; Move & Auto-Fit appear
    fireEvent.click(screen.getByRole('button', { name: '2D' }));
    expect(screen.queryByRole('button', { name: 'Front' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Top' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Move' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Auto-Fit' })).toBeInTheDocument();
  });

  it('builds NaCl from the palette and displays Sodium Chloride and Salt badge', () => {
    renderTool();

    // Clear Water preset first
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear' })[0]);
    expect(
      screen.getByText('Tap an atom below to start building a molecule!')
    ).toBeInTheDocument();

    // Add Sodium (shows Unstable), then Chlorine (completes NaCl salt!)
    fireEvent.click(screen.getByRole('button', { name: /Na\s*Sodium/i }));
    expect(screen.getByText('Unstable (1 open)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cl\s*Chlorine/i }));
    expect(screen.getByText('Sodium Chloride')).toBeInTheDocument();
    expect(screen.getAllByText('Salt').length).toBeGreaterThanOrEqual(2); // badge + legend
  });

  it('enters Challenges mode and detects completing the Water challenge', () => {
    renderTool();

    fireEvent.click(screen.getByRole('button', { name: 'Challenges' }));
    expect(screen.getByText('Build Water')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /O\s*Oxygen/i }));
    fireEvent.click(screen.getByRole('button', { name: /H\s*Hydrogen/i }));
    fireEvent.click(screen.getByRole('button', { name: /H\s*Hydrogen/i }));

    expect(screen.getByRole('button', { name: /Solved! Next/i })).toBeInTheDocument();
    expect(screen.getByText('1 / 10')).toBeInTheDocument();
  });
});
