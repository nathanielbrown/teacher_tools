import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { ClassPoll } from '../components/tools/classroom/ClassPoll';
import {
  buildPollExportRows,
  createDefaultPollState,
  getOptionPercent,
  getTallyGroups,
  getTotalVotes,
} from '../components/tools/classroom/ClassPoll/poll';

const renderClassPoll = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <ClassPoll />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('ClassPoll helpers', () => {
  it('computes vote totals, percentages, tally groups, and CSV export rows', () => {
    const state = createDefaultPollState();
    const options = state.options.map((o, idx) => ({ ...o, votes: idx === 0 ? 7 : 3 }));
    expect(getTotalVotes(options)).toBe(16);
    expect(getOptionPercent(7, 16)).toBe(44);
    expect(getTallyGroups(12)).toEqual({ fullGroups: 2, remainder: 2 });

    const rows = buildPollExportRows(state.question, options);
    expect(rows[0]).toEqual({
      Question: 'How did you get to school?',
      Option: 'Walk',
      Votes: 7,
      Percent: '44%',
    });
  });
});

describe('ClassPoll component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('votes +1/-1, switches between Bar Chart, Tally, and Pictograph, and hides results', () => {
    renderClassPoll();

    expect(screen.getByTestId('poll-total-votes')).toHaveTextContent('0 votes');

    fireEvent.click(screen.getByLabelText('Vote for Walk'));
    fireEvent.click(screen.getByLabelText('Vote for Walk'));
    expect(screen.getByTestId('poll-count-opt-1')).toHaveTextContent('2');
    expect(screen.getByTestId('poll-total-votes')).toHaveTextContent('2 votes');

    fireEvent.click(screen.getByRole('button', { name: 'Tally' }));
    expect(screen.getByTestId('poll-count-opt-1')).toHaveTextContent('2');

    fireEvent.click(screen.getByRole('button', { name: 'Pictograph' }));
    expect(screen.getByTestId('poll-count-opt-1')).toHaveTextContent('2');

    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.getByTestId('poll-count-opt-1')).toHaveTextContent('?');

    fireEvent.click(screen.getByRole('button', { name: 'Reveal' }));
    fireEvent.click(screen.getByLabelText('Remove vote for Walk'));
    expect(screen.getByTestId('poll-count-opt-1')).toHaveTextContent('1');
  });
});
