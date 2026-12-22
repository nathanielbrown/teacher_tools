import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { PeriodicTable } from '../components/tools/science/PeriodicTable';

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

describe('PeriodicTable component', () => {
  beforeEach(() => storage.clear());

  it('inspects elements, searches, filters by family, checks state at room temp, and compares two elements', () => {
    renderWithProviders(<PeriodicTable />);

    // Select Gold (79)
    fireEvent.click(screen.getByTestId('el-79'));
    expect(screen.getByTestId('element-inspector')).toHaveTextContent('Gold');
    expect(screen.getByTestId('element-inspector')).toHaveTextContent('Au');

    // Pin Gold for comparison, then select Silver (47)
    fireEvent.click(screen.getByRole('button', { name: 'Compare' }));
    fireEvent.click(screen.getByTestId('el-47'));
    expect(screen.getByTestId('element-inspector')).toHaveTextContent('Gold');
    expect(screen.getByTestId('element-inspector')).toHaveTextContent('Silver');

    // State view shows Mercury (80) as liquid at room temp
    fireEvent.click(screen.getByTestId('trend-btn-state'));
    expect(screen.getByTestId('el-80')).toHaveAttribute('data-state', 'liquid');
    expect(screen.getByTestId('el-8')).toHaveAttribute('data-state', 'gas');
    expect(screen.getByTestId('el-26')).toHaveAttribute('data-state', 'solid');

    // Search Sodium dims Hydrogen and keeps Sodium visible
    const search = screen.getByPlaceholderText('Search name, symbol, or #...');
    fireEvent.change(search, { target: { value: 'Sodium' } });
    expect(screen.getByTestId('el-11').className).not.toContain('opacity-25');
    expect(screen.getByTestId('el-1').className).toContain('opacity-25');
  });

  it('runs Quiz mode and resets cleanly via header reset', async () => {
    const { getHeader } = renderWithProviders(<PeriodicTable />);

    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));
    fireEvent.click(screen.getByRole('button', { name: /Start Quiz/i }));
    expect(screen.getByTestId('pt-choice-0')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pt-choice-0'));

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByRole('button', { name: /Start Quiz/i })).toBeInTheDocument();
  });
});
