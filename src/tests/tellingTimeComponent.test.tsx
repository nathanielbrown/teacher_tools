import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { TellingTime } from '../components/tools/math/TellingTime';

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

describe('TellingTime component', () => {
  beforeEach(() => storage.clear());

  it('starts Read the Clock mode, records an answer, and advances to the next question', () => {
    renderWithProviders(<TellingTime />);

    expect(screen.getByText('Telling Time Practice')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start Practice/i }));

    expect(screen.getByText('What time is on the clock?')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('time-choice-0'));
    expect(screen.getByTestId('time-feedback-banner')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.queryByTestId('time-feedback-banner')).not.toBeInTheDocument();
  });

  it('runs Set the Clock mode, adjusts hands via steppers, shows ghost hands on wrong check, and resets cleanly', async () => {
    const { getHeader } = renderWithProviders(<TellingTime />);

    fireEvent.click(screen.getByRole('button', { name: /Set the Clock/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Practice/i }));

    const clock = screen.getByTestId('practice-clock');
    expect(clock).toHaveAttribute('data-hours', '12');
    expect(clock).toHaveAttribute('data-minutes', '0');

    // Step +1h and +15m (default level is Quarter Hours)
    fireEvent.click(screen.getByRole('button', { name: '+1h' }));
    fireEvent.click(screen.getByRole('button', { name: '+15m' }));
    expect(clock).toHaveAttribute('data-hours', '13');
    expect(clock).toHaveAttribute('data-minutes', '15');

    // Submit check and verify feedback banner (and ghost hands if incorrect)
    fireEvent.click(screen.getByRole('button', { name: /Check Time/i }));
    const banner = screen.getByTestId('time-feedback-banner');
    expect(banner).toBeInTheDocument();
    if (banner.textContent?.includes('Almost!')) {
      expect(screen.getByTestId('clock-ghost-hands')).toBeInTheDocument();
    }

    // Header reset returns to menu
    await act(async () => {
      getHeader()?.onReset?.();
    });
    expect(screen.getByRole('button', { name: /Start Practice/i })).toBeInTheDocument();
  });

  it('runs Elapsed Time mode with mini start clock and jump badge', () => {
    renderWithProviders(<TellingTime />);

    fireEvent.click(screen.getByRole('button', { name: /Elapsed Time/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Practice/i }));

    expect(screen.getByTestId('practice-clock-mini')).toBeInTheDocument();
    expect(screen.getByTestId('elapsed-jump-badge')).toBeInTheDocument();
    expect(screen.getByTestId('practice-clock')).toBeInTheDocument();
  });
});
