import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { CircuitsBuilder } from '../components/tools/science/CircuitsBuilder';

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

describe('CircuitsBuilder component', () => {
  beforeEach(() => storage.clear());

  it('starts with a lit simple loop and toggles the bulb when clicking the switch', () => {
    renderWithProviders(<CircuitsBuilder />);

    expect(screen.getByTestId('lit-bulbs-count')).toHaveTextContent('Lit Bulbs: 1');

    const switchEl = document.querySelector('[data-kind="switch"] [data-testid^="flip-hit-"]')!;
    fireEvent.pointerDown(switchEl, { pointerId: 1 });
    expect(screen.getByTestId('lit-bulbs-count')).toHaveTextContent('Lit Bulbs: 0');

    fireEvent.pointerDown(switchEl, { pointerId: 2 });
    expect(screen.getByTestId('lit-bulbs-count')).toHaveTextContent('Lit Bulbs: 1');
  });

  it('exposes Resistor, Ammeter, LED, Motor, Voltmeter, and Fuse plus flip-on-click and pegboard dots', () => {
    renderWithProviders(<CircuitsBuilder />);

    expect(screen.getByTestId('palette-resistor')).toBeInTheDocument();
    expect(screen.getByTestId('palette-ammeter')).toBeInTheDocument();
    expect(screen.getByTestId('palette-led')).toBeInTheDocument();
    expect(screen.getByTestId('palette-motor')).toBeInTheDocument();
    expect(screen.getByTestId('palette-voltmeter')).toBeInTheDocument();
    expect(screen.getByTestId('palette-fuse')).toBeInTheDocument();
    expect(screen.getByTestId('pegboard-dots').children.length).toBeGreaterThan(20);

    // Clicking battery inner hitbox flips polarity
    const batteryGroup = document.querySelector('[data-kind="battery"]')!;
    expect(batteryGroup.getAttribute('data-reversed')).toBe('false');
    const flipHit = batteryGroup.querySelector('[data-testid^="flip-hit-"]')!;
    fireEvent.pointerDown(flipHit, { pointerId: 3 });
    expect(batteryGroup.getAttribute('data-reversed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Advanced' }));
    expect(screen.getByTestId('total-current-readout')).toBeInTheDocument();
  });

  it('replaces a wire on click with the active component and deletes selected item with Delete key', () => {
    renderWithProviders(<CircuitsBuilder />);
    const initialWires = document.querySelectorAll('[data-kind="wire"]').length;

    // Pick resistor and click a wire to replace it
    fireEvent.click(screen.getByTestId('palette-resistor'));
    const wireHit = document.querySelector('[data-kind="wire"] [data-testid^="flip-hit-"]')!;
    fireEvent.pointerDown(wireHit, { pointerId: 4 });

    expect(document.querySelectorAll('[data-kind="wire"]').length).toBe(initialWires - 1);
    expect(document.querySelectorAll('[data-kind="resistor"]').length).toBe(1);
    expect(screen.getByRole('button', { name: '470 Ω' })).toBeInTheDocument();

    // Press Delete to remove the selected resistor
    fireEvent.keyDown(window, { key: 'Delete' });
    expect(document.querySelectorAll('[data-kind="resistor"]').length).toBe(0);
  });

  it('loads Parallel preset, switches to Challenges, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<CircuitsBuilder />);

    fireEvent.click(screen.getByRole('button', { name: 'Parallel' }));
    expect(screen.getByTestId('lit-bulbs-count')).toHaveTextContent('Lit Bulbs: 2');

    fireEvent.click(screen.getByRole('button', { name: 'Challenges' }));
    expect(screen.getByTestId('lit-bulbs-count')).toHaveTextContent('Lit Bulbs: 0');

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByTestId('lit-bulbs-count')).toHaveTextContent('Lit Bulbs: 0');
  });
});
