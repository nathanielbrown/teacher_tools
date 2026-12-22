import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { RoomConvection } from '../components/tools/science/RoomConvection';

const renderRoomConvection = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <RoomConvection />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('RoomConvection component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders zone readouts, quick toggles, and switches presets', () => {
    renderRoomConvection();

    expect(screen.getByText('Top')).toBeInTheDocument();
    expect(screen.getByText('Mid')).toBeInTheDocument();
    expect(screen.getByText('Floor')).toBeInTheDocument();
    expect(screen.getAllByText('32°C').length).toBeGreaterThanOrEqual(3);

    const acToggle = screen.getByRole('button', { name: /AC:/i });
    const stoveToggle = screen.getByRole('button', { name: /Stove:/i });
    expect(acToggle).toHaveTextContent('On');
    expect(stoveToggle).toHaveTextContent('Off');

    // Quick toggle AC off and Stove on
    fireEvent.click(acToggle);
    expect(acToggle).toHaveTextContent('Off');
    fireEvent.click(stoveToggle);
    expect(stoveToggle).toHaveTextContent('On');

    // Switch to Stove Low preset (room starts at 12°C, Stove On, AC Off)
    fireEvent.click(screen.getByRole('button', { name: 'Stove Low' }));
    expect(acToggle).toHaveTextContent('Off');
    expect(stoveToggle).toHaveTextContent('On');
    expect(screen.getAllByText('12°C').length).toBeGreaterThanOrEqual(3);

    // Switch to Both On preset (room starts at 22°C, both On)
    fireEvent.click(screen.getByRole('button', { name: 'Both On' }));
    expect(acToggle).toHaveTextContent('On');
    expect(stoveToggle).toHaveTextContent('On');
    expect(screen.getAllByText('22°C').length).toBeGreaterThanOrEqual(3);
  });
});
