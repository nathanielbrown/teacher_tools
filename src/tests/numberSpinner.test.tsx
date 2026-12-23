import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import { MotionGlobalConfig } from 'framer-motion';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { NumberSpinner } from '../components/tools/games/NumberSpinner';
import { storage } from '@utils';

const ConfigToggleButton = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen((prev) => !prev)}>
      Toggle Config
    </button>
  );
};

const renderNumberSpinner = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <ConfigToggleButton />
          <NumberSpinner />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('NumberSpinner', () => {
  beforeEach(() => {
    storage.clear();
    MotionGlobalConfig.skipAnimations = true;
  });

  it('moves min/max into config sidebar, removes inner white stage background, and switches Wheel/List modes', async () => {
    renderNumberSpinner();

    // Min/max controls are tucked inside config (closed by default)
    expect(screen.queryByRole('button', { name: 'Increase minimum' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Increase maximum' })).not.toBeInTheDocument();

    // Main stage has no opaque bg-surface box
    const stage = screen.getByTestId('numberspinner-stage');
    expect(stage.className.split(/\s+/)).not.toContain('bg-surface');
    expect(screen.getByRole('button', { name: /Spin/i })).toBeInTheDocument();

    // Opening config reveals Min/Max controls and updates range
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Config' }));
    expect(screen.getByTestId('numberspinner-max-value')).toHaveTextContent('10');
    fireEvent.click(screen.getByRole('button', { name: 'Increase maximum' }));
    expect(screen.getByTestId('numberspinner-max-value')).toHaveTextContent('11');

    // Mode switcher toggles between Wheel and List views
    fireEvent.click(screen.getByRole('button', { name: 'List' }));
    await waitFor(() => {
      expect(screen.getByTestId('numberspinner-list')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Wheel' }));
    await waitFor(() => {
      expect(screen.queryByTestId('numberspinner-list')).not.toBeInTheDocument();
    });
  });
});
