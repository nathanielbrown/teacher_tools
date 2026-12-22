import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { TangramBuilder } from '../components/tools/math/TangramBuilder';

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

describe('TangramBuilder component', () => {
  beforeEach(() => storage.clear());

  it('renders puzzle mode, selects a piece, rotates/flips it, undoes, and toggles hint', () => {
    renderWithProviders(<TangramBuilder />);

    expect(screen.getByTestId('tangram-canvas')).toBeInTheDocument();
    expect(screen.getByTestId('tangram-silhouette')).toBeInTheDocument();

    // Select parallelogram and verify math fraction pill
    const para = screen.getByTestId('tangram-piece-para');
    fireEvent.pointerDown(para, { clientX: 700, clientY: 320, pointerId: 1 });
    expect(screen.getByText('Parallelogram')).toBeInTheDocument();
    expect(screen.getByText('1/8 of square')).toBeInTheDocument();

    // Rotate right (+45°) and flip
    fireEvent.click(screen.getByRole('button', { name: 'Rotate Right' }));
    expect(screen.getByTestId('tangram-piece-para')).toHaveAttribute('data-rotation', '45');

    fireEvent.click(screen.getByRole('button', { name: /Flip/i }));
    expect(screen.getByTestId('tangram-piece-para')).toHaveAttribute('data-flipped', 'true');

    // Undo restores flipped state
    fireEvent.click(screen.getByRole('button', { name: /Undo/i }));
    expect(screen.getByTestId('tangram-piece-para')).toHaveAttribute('data-flipped', 'false');

    // Toggle 1-piece Hint outline
    fireEvent.click(screen.getByRole('button', { name: /Hint/i }));
    expect(screen.getByTestId('tangram-hint-outline')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Hint/i }));
    expect(screen.queryByTestId('tangram-hint-outline')).not.toBeInTheDocument();
  });

  it('switches puzzles, toggles Free Build mode with Export PNG, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<TangramBuilder />);

    fireEvent.click(screen.getByRole('button', { name: /Rocket/i }));
    expect(screen.getByTestId('tangram-silhouette')).toBeInTheDocument();

    // Switch to Free Build mode -> silhouette hidden, Export PNG shown
    fireEvent.click(screen.getByRole('button', { name: /Free Build/i }));
    expect(screen.queryByTestId('tangram-silhouette')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export PNG/i })).toBeInTheDocument();

    // Select & rotate a piece, then reset via header onReset
    const lt1 = screen.getByTestId('tangram-piece-lt1');
    fireEvent.pointerDown(lt1, { clientX: 400, clientY: 200, pointerId: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'Rotate Left' }));

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByTestId('tangram-piece-lt1')).toHaveAttribute('data-rotation', '180');
  });
});
