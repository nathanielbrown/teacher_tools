import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import { SettingsProvider } from '@contexts/SettingsContext';
import { HeaderProvider, useHeader } from '@contexts/HeaderContext';
import { Config } from '../components/tools/classroom/Config';
import { recordToolVisit, recordToolDuration, storage } from '@utils';
import { STORAGE_KEYS } from '@data/storageKeys';
import enMessages from '../i18n/en.json';

const HeaderHarness: React.FC = () => {
  const header = useHeader();
  return (
    <div>
      <div data-testid="header-actions">{header.headerActions}</div>
      {header.onReset && (
        <button type="button" data-testid="header-reset" onClick={header.onReset}>
          Header Reset
        </button>
      )}
    </div>
  );
};

const renderConfig = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderHarness />
          <Config />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('StatsDashboard inside Config', () => {
  beforeEach(() => {
    storage.clear();
    window.history.replaceState({}, '', '/config');
  });

  afterEach(() => {
    storage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('shows the Stats tab in Config and navigates to /config/stats', () => {
    renderConfig();

    const statsButtons = screen.getAllByRole('button', { name: /Stats/i });
    expect(statsButtons.length).toBeGreaterThan(0);

    fireEvent.click(statsButtons[0]);
    expect(window.location.pathname).toBe('/config/stats');
    expect(screen.getByText('Tools Used')).toBeInTheDocument();
    expect(screen.getByText('Classroom Snapshot')).toBeInTheDocument();
  });

  it('initializes directly on /config/stats and renders tracked stats & snapshot values', () => {
    window.history.replaceState({}, '', '/config/stats');

    const now = new Date();
    recordToolVisit('clock', now);
    recordToolVisit('clock', now);
    recordToolDuration('clock', 180, now);
    recordToolVisit('classrex', now);
    recordToolDuration('classrex', 60, now);

    storage.setItem(
      'star_chart_customizations',
      JSON.stringify({
        'class-demo': {
          'Student 1': { stars: 5, totalStars: 14, ownedBadges: ['badge_unicorn', 'badge_trex'] },
        },
      })
    );
    storage.setItem('marble_jar_count', JSON.stringify(6));
    storage.setItem('marble_jar_target', JSON.stringify(12));
    storage.setItem('class_rex_high_score', JSON.stringify(350));
    storage.setItem(
      'reaction_time_history',
      JSON.stringify([{ attempt: 1, ms: 275, failed: false }])
    );

    renderConfig();

    expect(screen.getByText('Most Used Tools')).toBeInTheDocument();
    expect(screen.getByText('Analogue Digital Clock')).toBeInTheDocument();
    expect(screen.getByText('14 stars · 2 badges')).toBeInTheDocument();
    expect(screen.getByText('6 / 12 marbles')).toBeInTheDocument();
    expect(screen.getByText('350')).toBeInTheDocument();
    expect(screen.getByText('275 ms')).toBeInTheDocument();
    expect(screen.getByText('4m')).toBeInTheDocument();
    expect(screen.getByText('3m')).toBeInTheDocument();
  });

  it('resets usage stats via confirmation modal while keeping classes & settings safe', () => {
    window.history.replaceState({}, '', '/config/stats');
    recordToolVisit('clock', new Date());
    storage.setItem(
      'star_chart_customizations',
      JSON.stringify({ 'class-demo': { 'Student 1': { totalStars: 10, ownedBadges: [] } } })
    );

    renderConfig();

    expect(screen.getByText('Analogue Digital Clock')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('header-reset'));

    const confirmBtn = screen.getByRole('button', { name: 'Reset Stats' });
    fireEvent.click(confirmBtn);

    expect(storage.getItem(STORAGE_KEYS.USAGE_STATS)).toBeNull();
    expect(screen.getByText('Open any tool to start seeing your favourites here.')).toBeInTheDocument();
    // Classroom data stays intact
    expect(screen.getByText('10 stars · 0 badges')).toBeInTheDocument();
  });
});
