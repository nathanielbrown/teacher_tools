import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { FoldingNets } from '../components/tools/math/FoldingNets';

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

describe('FoldingNets component', () => {
  beforeEach(() => storage.clear());

  it('displays exact Euler stats across Cube, Square Pyramid, and Octahedron and switches cube net variants', () => {
    renderWithProviders(<FoldingNets />);

    expect(screen.getByTestId('folding-net-viewport')).toBeInTheDocument();
    expect(screen.getByTestId('stat-faces')).toHaveTextContent('6');
    expect(screen.getByTestId('stat-edges')).toHaveTextContent('12');
    expect(screen.getByTestId('stat-vertices')).toHaveTextContent('8');

    fireEvent.click(screen.getByRole('button', { name: 'Stairs' }));
    expect(screen.getByTestId('stat-faces')).toHaveTextContent('6');

    fireEvent.click(screen.getByTestId('shape-btn-squarePyramid'));
    expect(screen.getByTestId('stat-faces')).toHaveTextContent('5');
    expect(screen.getByTestId('stat-edges')).toHaveTextContent('8');
    expect(screen.getByTestId('stat-vertices')).toHaveTextContent('5');

    fireEvent.click(screen.getByTestId('shape-btn-octahedron'));
    expect(screen.getByTestId('stat-faces')).toHaveTextContent('8');
    expect(screen.getByTestId('stat-edges')).toHaveTextContent('12');
    expect(screen.getByTestId('stat-vertices')).toHaveTextContent('6');
  });

  it('runs Will It Fold quiz mode, scores predictions, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<FoldingNets />);

    fireEvent.click(screen.getByRole('button', { name: /Will It Fold/i }));
    fireEvent.click(screen.getByRole('button', { name: /Makes a Cube/i }));

    expect(screen.getByTestId('folding-quiz-feedback')).toHaveTextContent('Valid net!');
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('1 / 1');

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('0 / 0');
  });
});
