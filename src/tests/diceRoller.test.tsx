import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { DiceRoller } from '../components/tools/games/DiceRoller';
import { storage } from '@utils';

const renderDiceRoller = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <DiceRoller />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('DiceRoller', () => {
  beforeEach(() => {
    storage.clear();
    MotionGlobalConfig.skipAnimations = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    MotionGlobalConfig.skipAnimations = false;
  });

  it('starts with a pipped D6, adds/removes polyhedral dice, rolls, and records breakdown history', () => {
    renderDiceRoller();

    expect(screen.getByTestId('diceroller-formula')).toHaveTextContent('1×D6');
    expect(screen.getAllByTestId('d6-pips').length).toBeGreaterThanOrEqual(1);

    // Add a D20
    fireEvent.click(screen.getByRole('button', { name: 'Add D20' }));
    expect(screen.getByTestId('diceroller-formula')).toHaveTextContent('1×D6 + 1×D20');

    // Roll both dice
    const rollBtn = screen.getByRole('button', { name: /Roll Dice/i });
    fireEvent.click(rollBtn);
    expect(rollBtn).toBeDisabled();

    act(() => {
      vi.advanceTimersByTime(650);
    });

    const total = Number(screen.getByTestId('diceroller-total').textContent);
    expect(total).toBeGreaterThanOrEqual(2);
    expect(total).toBeLessThanOrEqual(26);
    expect(screen.queryByText('No rolls yet')).not.toBeInTheDocument();

    // Remove D20 via its dedicated remove button
    fireEvent.click(screen.getByRole('button', { name: 'Remove D20' }));
    expect(screen.getByTestId('diceroller-formula')).toHaveTextContent('1×D6');
  });
});
