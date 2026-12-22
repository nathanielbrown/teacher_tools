import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { GearSimulator } from '../components/tools/science/GearSimulator';

const renderGearSimulator = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <GearSimulator />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('GearSimulator component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders Sandbox mode, adds a gear from tray, and switches to Challenges mode', () => {
    renderGearSimulator();

    expect(screen.getByRole('button', { name: 'Sandbox' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Challenges' })).toBeInTheDocument();

    // Default 2 Gears preset shows two 16T · 1× labels
    expect(screen.getAllByText('16T · 1×')).toHaveLength(2);

    // Add an 8-tooth gear from the bottom tray
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    expect(screen.getByText('8T · 2×')).toBeInTheDocument();

    // Switch to Challenges mode and verify Challenge 1 appears
    fireEvent.click(screen.getByRole('button', { name: 'Challenges' }));
    expect(screen.getByText('Connect It')).toBeInTheDocument();
    expect(screen.getByText('Make the star gear spin!')).toBeInTheDocument();
  });

  it('solves Twice as Fast (Challenge 3) and Fix the Jam (Challenge 6)', () => {
    renderGearSimulator();

    fireEvent.click(screen.getByRole('button', { name: 'Challenges' }));

    // Select Challenge 3: Twice as Fast (16T motor)
    fireEvent.click(screen.getByRole('button', { name: 'Twice as Fast' }));
    expect(screen.getByText('Add a gear that spins 2× faster!')).toBeInTheDocument();
    expect(screen.queryByText('Solved!')).not.toBeInTheDocument();

    // Adding an 8-tooth gear auto-snaps onto the 16T motor and solves the challenge
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    expect(screen.getByText('Solved!')).toBeInTheDocument();

    // Select Challenge 6: Fix the Jam
    fireEvent.click(screen.getByRole('button', { name: 'Fix the Jam' }));
    expect(screen.getByText('Unjam the gears so the star gear spins!')).toBeInTheDocument();

    // Clearing unlocked gears removes the jamming gear and solves the challenge
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('Solved!')).toBeInTheDocument();
  });
});
