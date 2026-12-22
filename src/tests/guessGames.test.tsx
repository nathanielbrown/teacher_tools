import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { GuessTime } from '../components/tools/games/GuessTime';
import { GuessAngle } from '../components/tools/games/GuessAngle';
import {
  computeGuessColumns,
  findClosestGuessIds,
  generateRandomAngle,
  generateRandomDuration,
  GuessEntry,
  sortGuesses,
} from '../components/tools/games/guessShared/guessUtils';

const ConfigOpener: React.FC = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen(true)}>
      Open Config
    </button>
  );
};

const renderWithProviders = (ui: React.ReactElement) =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <ConfigOpener />
          {ui}
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('guessUtils', () => {
  it('generates durations strictly > 1s and < maxSeconds for 10, 30, and 60', () => {
    ([10, 30, 60] as const).forEach((maxSec) => {
      for (let i = 0; i < 40; i++) {
        const d = generateRandomDuration(maxSec);
        expect(d).toBeGreaterThan(1);
        expect(d).toBeLessThan(maxSec);
      }
    });
  });

  it('generates angles within range for 90, 180, and 360', () => {
    ([90, 180, 360] as const).forEach((maxDeg) => {
      for (let i = 0; i < 40; i++) {
        const deg = generateRandomAngle(maxDeg);
        expect(deg).toBeGreaterThanOrEqual(5);
        expect(deg).toBeLessThanOrEqual(maxDeg);
      }
    });
  });

  it('finds closest guess IDs including ties', () => {
    const entries: GuessEntry[] = [
      { id: 'g1', order: 1, value: 3 },
      { id: 'g2', order: 2, value: 7 },
      { id: 'g3', order: 3, value: 5.5 },
    ];
    expect(Array.from(findClosestGuessIds(entries, 5.2))).toEqual(['g3']);

    const tied: GuessEntry[] = [
      { id: 'a', order: 1, value: 4 },
      { id: 'b', order: 2, value: 6 },
    ];
    expect(Array.from(findClosestGuessIds(tied, 5))).toEqual(['a', 'b']);
  });

  it('sorts guesses by order or numeric value', () => {
    const entries: GuessEntry[] = [
      { id: 'g1', order: 1, value: 8.5 },
      { id: 'g2', order: 2, value: 2.1 },
      { id: 'g3', order: 3, value: 5.0 },
    ];
    expect(sortGuesses(entries, 'order').map((e) => e.id)).toEqual(['g1', 'g2', 'g3']);
    expect(sortGuesses(entries, 'value').map((e) => e.id)).toEqual(['g2', 'g3', 'g1']);
  });

  it('computes 1, 2, or 3 columns based on count and available space', () => {
    // 420px tall -> 6 rows per column; 900px wide -> up to 3 columns
    expect(computeGuessColumns(4, 420, 900)).toBe(1);
    expect(computeGuessColumns(8, 420, 900)).toBe(2);
    expect(computeGuessColumns(15, 420, 900)).toBe(3);
    // Narrow screen width caps columns so cards stay readable
    expect(computeGuessColumns(15, 420, 320)).toBe(1);
    expect(computeGuessColumns(15, 420, 480)).toBe(2);
  });
});

describe('GuessTime component', () => {
  beforeEach(() => {
    storage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs a hidden timer > 1s, stops, collects and sorts multiple guesses, and highlights closest on reveal', () => {
    renderWithProviders(<GuessTime />);

    fireEvent.click(screen.getByRole('button', { name: /Start/i }));
    expect(screen.getByText('Count...')).toBeInTheDocument();
    expect(screen.getByTestId('guesstime-color-stage')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(10500);
    });

    expect(screen.getByText('Stop!')).toBeInTheDocument();

    const input = screen.getByRole('spinbutton');
    const addBtn = screen.getByRole('button', { name: /Add/i });

    fireEvent.change(input, { target: { value: '9.5' } });
    fireEvent.click(addBtn);

    fireEvent.change(input, { target: { value: '1.5' } });
    fireEvent.click(addBtn);

    fireEvent.change(input, { target: { value: '5.2' } });
    fireEvent.click(addBtn);

    expect(screen.getByText('Guess 1')).toBeInTheDocument();
    expect(screen.getByText('Guess 2')).toBeInTheDocument();
    expect(screen.getByText('Guess 3')).toBeInTheDocument();

    // Sort by Time Order places 1.5s before 9.5s
    fireEvent.click(screen.getByRole('button', { name: /Time Order/i }));
    const guessLabels = screen.getAllByText(/^Guess \d$/).map((el) => el.textContent);
    expect(guessLabels).toEqual(['Guess 2', 'Guess 3', 'Guess 1']);

    // Show Answer reveals actual time and highlights at least one closest guess
    fireEvent.click(screen.getByRole('button', { name: /Show Answer/i }));
    expect(screen.getByTestId('guesstime-actual-answer')).toBeInTheDocument();
    const closestRows = document.querySelectorAll('[data-closest="true"]');
    expect(closestRows.length).toBeGreaterThanOrEqual(1);

    // Play Again starts next round
    fireEvent.click(screen.getByRole('button', { name: /Play Again/i }));
    expect(screen.getByText('Count...')).toBeInTheDocument();
  });

  it('allows configuring max duration (10s, 30s, 60s)', () => {
    renderWithProviders(<GuessTime />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Config' }));
    const btn30 = screen.getByRole('button', { name: /Less than 30s/i });
    fireEvent.click(btn30);
    expect(btn30).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('GuessAngle component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders an angle SVG, collects guesses, sorts by angle order, and reveals actual angle', () => {
    renderWithProviders(<GuessAngle />);

    expect(screen.getByRole('img', { name: 'Angle to guess' })).toBeInTheDocument();

    const input = screen.getByRole('spinbutton');
    const addBtn = screen.getByRole('button', { name: /Add/i });

    fireEvent.change(input, { target: { value: '120' } });
    fireEvent.click(addBtn);

    fireEvent.change(input, { target: { value: '45' } });
    fireEvent.click(addBtn);

    expect(screen.getByText('Guess 1')).toBeInTheDocument();
    expect(screen.getByText('Guess 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Angle Order/i }));
    const guessLabels = screen.getAllByText(/^Guess \d$/).map((el) => el.textContent);
    expect(guessLabels).toEqual(['Guess 2', 'Guess 1']);

    fireEvent.click(screen.getByRole('button', { name: /Show Answer/i }));
    expect(screen.getByTestId('guessangle-actual-answer')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-closest="true"]').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /New Angle/i }));
    expect(screen.queryByTestId('guessangle-actual-answer')).not.toBeInTheDocument();
  });

  it('allows changing max angle in Settings', () => {
    renderWithProviders(<GuessAngle />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Config' }));
    const btn360 = screen.getByRole('button', { name: '360°' });
    fireEvent.click(btn360);
    expect(btn360).toHaveAttribute('aria-pressed', 'true');
  });

  it('expands guess list from 1 to 2 to 3 columns as more guesses are added', () => {
    renderWithProviders(<GuessAngle />);

    const input = screen.getByRole('spinbutton');
    const addBtn = screen.getByRole('button', { name: /Add/i });

    const addGuesses = (start: number, end: number) => {
      for (let i = start; i <= end; i++) {
        fireEvent.change(input, { target: { value: String(10 + i * 5) } });
        fireEvent.click(addBtn);
      }
    };

    // 4 guesses -> 1 column
    addGuesses(1, 4);
    expect(screen.getByTestId('guess-list-grid').getAttribute('data-columns')).toBe('1');

    // 10 guesses -> 2 columns
    addGuesses(5, 10);
    expect(screen.getByTestId('guess-list-grid').getAttribute('data-columns')).toBe('2');

    // 16 guesses -> 3 columns
    addGuesses(11, 16);
    expect(screen.getByTestId('guess-list-grid').getAttribute('data-columns')).toBe('3');
    expect(screen.getByText('Guess 16')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show Answer/i }));
    expect(document.querySelectorAll('[data-closest="true"]').length).toBeGreaterThanOrEqual(1);
  });
});
