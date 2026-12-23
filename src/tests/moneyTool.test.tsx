import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { MoneyTool } from '../components/tools/math/MoneyTool';
import { storage } from '@utils';

const renderMoneyTool = () => {
  const HeaderProbe = () => {
    const header = useHeader();
    return <>{header.headerActions}</>;
  };

  return render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderProbe />
          <MoneyTool />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );
};

describe('MoneyTool', () => {
  beforeEach(() => {
    storage.clear();
    // Target amount = (Math.floor(0.05 * 2000) + 1) * 0.05 = 101 * 0.05 = 5.05
    vi.spyOn(Math, 'random').mockReturnValue(0.05);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows running total and auto-completes in Practice mode', () => {
    renderMoneyTool();

    const runningTotal = screen.getByTestId('moneytool-running-total');
    expect(runningTotal).toHaveTextContent('$0.00');

    fireEvent.click(screen.getByRole('button', { name: '$5' }));
    expect(runningTotal).toHaveTextContent('$5.00');

    fireEvent.click(screen.getByRole('button', { name: '5c' }));
    expect(runningTotal).toHaveTextContent('$5.05');
    expect(screen.getByText('WELL DONE!')).toBeInTheDocument();
  });

  it('hides running total and live hints in Quiz mode until Check is pressed', () => {
    renderMoneyTool();

    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));

    expect(screen.queryByTestId('moneytool-running-total')).not.toBeInTheDocument();
    expect(screen.getByTestId('moneytool-quiz-panel')).toBeInTheDocument();
    expect(screen.getByText('Total Hidden')).toBeInTheDocument();
    expect(screen.getByText(/Score:\s*0 \/ 0/)).toBeInTheDocument();

    // Wrong amount does not show live Too much / Need more hints
    fireEvent.click(screen.getByRole('button', { name: '$10' }));
    expect(screen.queryByText(/Too much/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Need more/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId('moneytool-running-total')).not.toBeInTheDocument();

    // Checking wrong amount shows Try again and updates score to 0 / 1
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Not quite! Try again')).toBeInTheDocument();
    expect(screen.getByText(/Score:\s*0 \/ 1/)).toBeInTheDocument();
    expect(screen.queryByTestId('moneytool-running-total')).not.toBeInTheDocument();

    // Remove $10 from the table (rendered before the Bank button in DOM)
    const tenButtons = screen.getAllByRole('button', { name: '$10' });
    expect(tenButtons).toHaveLength(2);
    fireEvent.click(tenButtons[0]);
    expect(screen.getAllByRole('button', { name: '$10' })).toHaveLength(1);

    // Add exact target ($5 + 5c) — should NOT auto-complete before pressing Check
    fireEvent.click(screen.getByRole('button', { name: '$5' }));
    fireEvent.click(screen.getByRole('button', { name: '5c' }));
    expect(screen.queryByText('WELL DONE!')).not.toBeInTheDocument();

    // Check confirms correct answer and updates score to 1 / 2
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('WELL DONE!')).toBeInTheDocument();
    expect(screen.getByText(/Score:\s*1 \/ 2/)).toBeInTheDocument();

    // Next Goal clears the table and disables Check until money is added again
    fireEvent.click(screen.getByRole('button', { name: 'Next Goal' }));
    expect(screen.queryByText('WELL DONE!')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
  });
});
