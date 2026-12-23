import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { Tournaments } from '../components/tools/classroom/Tournaments';
import { storage } from '../utils/storage';

const renderTournaments = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <Tournaments />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('Tournaments component usability flows', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('creates a tournament, adds players inline, runs Single Elimination with List view, champion banner, and reset modal', () => {
    renderTournaments();

    // Empty state CTA
    fireEvent.click(screen.getByRole('button', { name: /create tournament/i }));

    // Switch ClassPanel to (Blank) so inline quick-add is visible
    const selects = screen.getAllByRole('combobox');
    const classSelect = selects.find((el) =>
      Array.from(el.querySelectorAll('option')).some((o) => o.value === 'blank')
    );
    if (classSelect) {
      fireEvent.change(classSelect, { target: { value: 'blank' } });
    }

    // Add 3 players via quick-add input
    const addInput = screen.getByLabelText(/add player name/i);
    fireEvent.change(addInput, { target: { value: 'Alice, Bob, Cara' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));

    // Turn off Randomize Order for deterministic bracket assertions
    const randomizeBtn = screen.getByRole('button', { name: /randomize order/i });
    if (randomizeBtn.getAttribute('aria-pressed') === 'true') {
      fireEvent.click(randomizeBtn);
    }

    // Start tournament
    fireEvent.click(screen.getByRole('button', { name: /^start$/i }));

    // Switch to List View for clean match verification
    fireEvent.click(screen.getByRole('button', { name: /list view/i }));
    expect(screen.getByRole('heading', { name: /up next/i })).toBeInTheDocument();

    // Decide Round 1 (Alice vs Bob) — pick Alice inside the Up Next card
    const aliceButtons = screen.getAllByRole('button', { name: /alice/i });
    fireEvent.click(aliceButtons[0]);

    // Decide Final (Alice vs Cara) — pick Cara
    const caraButtons = screen.getAllByRole('button', { name: /cara/i });
    fireEvent.click(caraButtons[0]);

    // Champion banner appears
    expect(screen.getByText(/champion: cara/i)).toBeInTheDocument();

    // Undo Cara by clicking the winning button again
    const winningCaraBtn = screen.getAllByTitle(/click again to undo winner/i)[0];
    fireEvent.click(winningCaraBtn);
    expect(screen.queryByText(/champion:/i)).not.toBeInTheDocument();

    // Reset bracket via confirmation modal
    fireEvent.click(screen.getByRole('button', { name: /^reset bracket$/i }));
    expect(screen.getByText(/reset progress\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^reset$/i }));

    // Back on setup screen with players preserved
    expect(screen.getByRole('button', { name: /^start$/i })).toBeInTheDocument();
  });

  it('supports Elo Ranking mode with suggested matchup, search filter, and undo', () => {
    renderTournaments();

    fireEvent.click(screen.getByRole('button', { name: /create tournament/i }));

    // Choose Ranking (Elo) format
    fireEvent.click(screen.getByRole('button', { name: /ranking/i }));

    // Switch to blank and add 3 players
    const selects = screen.getAllByRole('combobox');
    const classSelect = selects.find((el) =>
      Array.from(el.querySelectorAll('option')).some((o) => o.value === 'blank')
    );
    if (classSelect) {
      fireEvent.change(classSelect, { target: { value: 'blank' } });
    }

    const addInput = screen.getByLabelText(/add player name/i);
    fireEvent.change(addInput, { target: { value: 'Maya, Leo, Zoe' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));

    fireEvent.click(screen.getByRole('button', { name: /^start$/i }));

    // Suggest a balanced matchup and record Maya Won
    fireEvent.click(screen.getByRole('button', { name: /suggest matchup/i }));
    expect(screen.getByText(/suggested:/i)).toBeInTheDocument();

    const wonBtn = screen.getAllByRole('button', { name: /won$/i })[0];
    fireEvent.click(wonBtn);

    expect(screen.getByText(/1 matches/i)).toBeInTheDocument();

    // Filter leaderboard by search query
    const searchInput = screen.getByLabelText(/search players/i);
    fireEvent.change(searchInput, { target: { value: 'zoe' } });
    expect(screen.getByRole('button', { name: /zoe/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /maya/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /clear search/i }));

    // Undo last match
    fireEvent.click(screen.getByRole('button', { name: /undo last match/i }));
    expect(screen.getByText(/0 matches/i)).toBeInTheDocument();
  });
});
