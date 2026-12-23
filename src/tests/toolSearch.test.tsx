import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import React from 'react';
import { createIntl, createIntlCache, IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { tools } from '@data/tools';
import { searchTools, getRecentOrPopularTools } from '@utils/toolSearch';
import { ToolSearchModal } from '../components/layout/ToolSearchModal';
import { Layout } from '../components/Layout';
import { storage } from '@utils';

vi.mock('../assets/ClassRex_logo.png', () => ({ default: 'logo.png' }));
window.HTMLElement.prototype.scrollIntoView = vi.fn();

const intl = createIntl({ locale: 'en', messages: enMessages, defaultLocale: 'en' }, createIntlCache());

const wrap = (ui: React.ReactElement) =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          {ui}
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('toolSearch utilities', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('ranks exact name matches above synonym and description matches', () => {
    const results = searchTools({ tools, query: 'countdown', intl });
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].tool.id).toBe('countdown');
  });

  it('matches popular teacher synonyms across tabs', () => {
    expect(searchTools({ tools, query: 'wheel of names', intl })[0]?.tool.id).toBe('namepicker');
    expect(searchTools({ tools, query: 'noise meter', intl })[0]?.tool.id).toBe('soundlevel');
    expect(searchTools({ tools, query: 'base 10 blocks', intl })[0]?.tool.id).toBe('mabblocks');
  });

  it('respects tabFilter and yearFilter', () => {
    const gamesOnly = searchTools({
      tools,
      query: 'clock',
      intl,
      tabFilter: 'Classroom Games',
    });
    expect(gamesOnly.every((r) => r.tool.mainSection === 'Classroom Games')).toBe(true);

    const earlyYears = searchTools({
      tools,
      query: 'exam',
      intl,
      selectedYear: '1',
    });
    expect(earlyYears.some((r) => r.tool.id === 'examclock')).toBe(false);
  });

  it('returns popular tools when no usage history exists', () => {
    const res = getRecentOrPopularTools({ tools, intl, limit: 6 });
    expect(res.isRecent).toBe(false);
    expect(res.items).toHaveLength(6);
  });
});

describe('ToolSearchModal', () => {
  it('filters results by query & tab pill and supports keyboard navigation', () => {
    const onClose = vi.fn();
    const onNavigate = vi.fn();

    wrap(<ToolSearchModal isOpen onClose={onClose} onNavigate={onNavigate} isPrimary={false} />);

    const dialog = screen.getByRole('dialog');
    const input = within(dialog).getByRole('searchbox');

    fireEvent.change(input, { target: { value: 'dice' } });
    expect(within(dialog).getByRole('option', { name: /Dice Roller/i })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Classroom Games' }));
    expect(within(dialog).queryByRole('option', { name: /Dice Roller/i })).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'All' }));
    fireEvent.keyDown(dialog, { key: 'ArrowDown' });
    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('Layout global search', () => {
  it('opens the command palette via TopBar button and Ctrl+K', async () => {
    wrap(
      <Layout currentTool="home" activeTab="Teacher Tools" onNavigate={vi.fn()} onTabChange={vi.fn()}>
        <div>Stage</div>
      </Layout>
    );

    const searchBtn = screen.getByLabelText('Search tools (Ctrl+K)');
    fireEvent.click(searchBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('supports initialQuery in ToolSearchModal for ?q= deep links', () => {
    wrap(
      <ToolSearchModal
        isOpen
        initialQuery="periodic table"
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        isPrimary={false}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('searchbox')).toHaveValue('periodic table');
    expect(within(dialog).getByRole('option', { name: /Periodic Table/i })).toBeInTheDocument();
  });
});
