import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { SinkOrFloat } from '../components/tools/science/SinkOrFloat';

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

describe('SinkOrFloat component', () => {
  beforeEach(() => storage.clear());

  it('stages an object, checks prediction, updates score and sorted results', () => {
    renderWithProviders(<SinkOrFloat />);

    fireEvent.click(screen.getByTestId('shelf-item-duck'));
    expect(screen.getByTestId('prediction-prompt')).toBeInTheDocument();
    expect(screen.getByTestId('staged-object')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Float' }));
    expect(screen.getByTestId('tank-body-duck')).toHaveAttribute('data-outcome', 'float');
    expect(screen.getByTestId('prediction-score')).toHaveTextContent('1 / 1');
    expect(screen.getByTestId('results-floated')).toHaveTextContent('1');
  });

  it('re-evaluates egg buoyancy when switching from Fresh Water to Salt Water', () => {
    renderWithProviders(<SinkOrFloat />);

    fireEvent.click(screen.getByTestId('shelf-item-egg'));
    fireEvent.click(screen.getByRole('button', { name: 'Sink' }));
    expect(screen.getByTestId('tank-body-egg')).toHaveAttribute('data-outcome', 'sink');

    fireEvent.click(screen.getByRole('button', { name: /Salt Water/i }));
    expect(screen.getByTestId('tank-body-egg')).toHaveAttribute('data-outcome', 'float');
  });

  it('supports Density Lab mode and resets cleanly via header reset', async () => {
    const { getHeader } = renderWithProviders(<SinkOrFloat />);

    fireEvent.click(screen.getByRole('button', { name: /Density Lab/i }));
    expect(screen.getByText('Build a Mystery Block')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Test Mystery Block/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Sink' }));
    expect(screen.getByTestId('sink-or-float-feedback')).toBeInTheDocument();

    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.queryByTestId('sink-or-float-feedback')).not.toBeInTheDocument();
  });
});
