import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { AreaPerimeterGrid } from '../components/tools/math/AreaPerimeterGrid';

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

describe('AreaPerimeterGrid component', () => {
  beforeEach(() => storage.clear());

  it('renders starter 4x3 rectangle, toggles cells, hides answers, undoes, and clears', () => {
    renderWithProviders(<AreaPerimeterGrid />);

    expect(screen.getByTestId('readout-area')).toHaveTextContent('12 u²');
    expect(screen.getByTestId('readout-perimeter')).toHaveTextContent('14 u');

    // Click an empty cell to paint -> area increases to 13
    fireEvent.pointerDown(screen.getByTestId('grid-cell-0-0'), { pointerId: 1 });
    expect(screen.getByTestId('readout-area')).toHaveTextContent('13 u²');

    // Hide Answers masks readouts
    fireEvent.click(screen.getByRole('button', { name: /Hide/i }));
    expect(screen.getByTestId('readout-area')).toHaveTextContent('?');
    fireEvent.click(screen.getByRole('button', { name: /Show/i }));
    expect(screen.getByTestId('readout-area')).toHaveTextContent('13 u²');

    // Undo restores 12
    fireEvent.click(screen.getByRole('button', { name: /Undo/i }));
    expect(screen.getByTestId('readout-area')).toHaveTextContent('12 u²');

    // Clear resets to 0
    fireEvent.click(screen.getByRole('button', { name: /Clear/i }));
    expect(screen.getByTestId('readout-area')).toHaveTextContent('0 u²');
  });

  it('switches to Challenges and Arrays modes and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<AreaPerimeterGrid />);

    fireEvent.click(screen.getByRole('button', { name: /Challenges/i }));
    expect(screen.getByTestId('challenge-banner')).toHaveTextContent('Area = 12');

    // Switch to Arrays mode and verify live distributive equation
    fireEvent.click(screen.getByRole('button', { name: /Arrays/i }));
    expect(screen.getByTestId('distributive-equation')).toHaveTextContent('4 × 7');
    expect(screen.getByTestId('distributive-equation')).toHaveTextContent('20 + 8 = 28');

    // Reset restores default array params
    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByTestId('distributive-equation')).toHaveTextContent('4 × 7');
  });
});
