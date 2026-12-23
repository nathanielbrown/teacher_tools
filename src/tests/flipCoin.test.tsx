import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { FlipCoin } from '../components/tools/games/FlipCoin';
import { storage } from '@utils';

const renderFlipCoin = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <FlipCoin />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('FlipCoin', () => {
  beforeEach(() => {
    storage.clear();
    MotionGlobalConfig.skipAnimations = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    MotionGlobalConfig.skipAnimations = false;
  });

  it('renders gold Heads and silver Tails SVG coin faces, balance bar, and flips cleanly', () => {
    renderFlipCoin();

    expect(document.querySelector('[data-coin-face="heads"] svg')).not.toBeNull();
    expect(document.querySelector('[data-coin-face="tails"] svg')).not.toBeNull();
    expect(screen.getByTestId('flipcoin-balance-bar')).toBeInTheDocument();
    expect(screen.getByTestId('flipcoin-total')).toHaveTextContent('0');

    const flipBtn = screen.getByRole('button', { name: /Flip Coin/i });
    fireEvent.click(flipBtn);
    expect(flipBtn).toBeDisabled();
    expect(flipBtn).toHaveTextContent(/Flipping/i);

    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByTestId('flipcoin-total')).toHaveTextContent('1');
    expect(flipBtn).not.toBeDisabled();
    expect(screen.queryByText('No flips yet')).not.toBeInTheDocument();
  });
});
