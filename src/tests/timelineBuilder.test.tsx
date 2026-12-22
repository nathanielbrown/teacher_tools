import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { TimelineBuilder } from '../components/tools/creative/TimelineBuilder';

const renderTimelineBuilder = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <TimelineBuilder />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('TimelineBuilder component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('shows uniform century labels in Collapsed mode with fixed-height card deck navigation', () => {
    renderTimelineBuilder();

    fireEvent.click(screen.getByRole('button', { name: 'Collapsed' }));

    // Default World History uses century grouping uniformly across all entries
    expect(screen.getByText('1600s')).toBeInTheDocument();
    expect(screen.getByText('1800s')).toBeInTheDocument();
    expect(screen.getByText('1900s')).toBeInTheDocument();
    expect(screen.getByText('2000s')).toBeInTheDocument();
    expect(screen.getByText('3 events')).toBeInTheDocument();
    expect(screen.getByText('1 event')).toBeInTheDocument();
    expect(screen.queryByText('First Moon Landing')).not.toBeInTheDocument();

    // Clicking 1900s opens the fixed-height card deck above it
    const chip1900s = screen.getByText('1900s').closest('button');
    expect(chip1900s).not.toBeNull();
    fireEvent.click(chip1900s!);

    const counter = screen.getByText('1 / 3');
    expect(counter).toBeInTheDocument();
    expect(screen.getByText('World War I')).toBeInTheDocument();

    // Fixed-size card container (h-[216px]) does not change height across cards
    const deckBox = counter.closest('.rounded-2xl');
    expect(deckBox?.className).toContain('h-[216px]');

    fireEvent.click(screen.getByLabelText('Next event on date'));
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    expect(screen.getByText('First Moon Landing')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Next event on date'));
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(screen.getByText('World Wide Web invented')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Close'));
    expect(screen.queryByText('World Wide Web invented')).not.toBeInTheDocument();
  });

  it('renders a fixed-height card in Present mode and navigates across events', () => {
    renderTimelineBuilder();

    fireEvent.click(screen.getByRole('button', { name: 'Present' }));

    const counter = screen.getByText(/^1 \/ \d+$/);
    expect(counter).toBeInTheDocument();

    // Card uses fixed height classes so stepping does not resize it
    const card = counter.closest('.rounded-3xl');
    expect(card?.className).toContain('h-[360px]');

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByText(/^2 \/ \d+$/)).toBeInTheDocument();
  });
});
