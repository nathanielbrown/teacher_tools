import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { MathMatch } from '../components/tools/games/MathMatch';
import { buildMathMatchDeck } from '../components/tools/games/MathMatch/deck';

const evaluateExpression = (expr: string): number => {
  const match = expr.match(/^(\d+)\s*([+\-×÷])\s*(\d+)$/);
  if (!match) throw new Error(`Invalid expression: ${expr}`);
  const left = parseInt(match[1], 10);
  const op = match[2];
  const right = parseInt(match[3], 10);
  if (op === '+') return left + right;
  if (op === '-') return left - right;
  if (op === '×') return left * right;
  return left / right;
};

const renderMathMatch = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <MathMatch />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('buildMathMatchDeck', () => {
  it('produces exact card counts (8, 16, 36) with unique pair answers and valid calculations', () => {
    (
      [
        ['easy', 8],
        ['medium', 16],
        ['hard', 36],
      ] as const
    ).forEach(([lvl, expectedCount]) => {
      const deck = buildMathMatchDeck(lvl, ['addition', 'subtraction', 'multiplication', 'division']);
      expect(deck).toHaveLength(expectedCount);

      const exprCards = deck.filter((c) => c.kind === 'expression');
      const ansCards = deck.filter((c) => c.kind === 'answer');
      expect(exprCards).toHaveLength(expectedCount / 2);
      expect(ansCards).toHaveLength(expectedCount / 2);

      const uniqueValues = new Set(ansCards.map((c) => c.value));
      expect(uniqueValues.size).toBe(expectedCount / 2);

      exprCards.forEach((expr) => {
        expect(evaluateExpression(expr.text)).toBe(expr.value);
        const partner = ansCards.find((a) => a.pairId === expr.pairId);
        expect(partner).toBeDefined();
        expect(partner?.value).toBe(expr.value);
      });
    });
  });

  it('handles division-only hard decks cleanly with 18 unique quotients', () => {
    const deck = buildMathMatchDeck('hard', ['division']);
    expect(deck).toHaveLength(36);
    const ansCards = deck.filter((c) => c.kind === 'answer');
    expect(new Set(ansCards.map((c) => c.value)).size).toBe(18);
  });
});

describe('MathMatch component', () => {
  beforeEach(() => {
    storage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('matches calculation cards with answer cards and reaches Winner screen', () => {
    renderMathMatch();

    fireEvent.click(screen.getByRole('button', { name: /Easy/i }));

    const allCardButtons = screen.getAllByRole('button', { name: /^Card \d+$/ });
    expect(allCardButtons).toHaveLength(8);

    // Group buttons by their data-pair-id attribute
    const pairMap = new Map<string, HTMLElement[]>();
    allCardButtons.forEach((btn) => {
      const pairId = btn.getAttribute('data-pair-id')!;
      const list = pairMap.get(pairId) ?? [];
      list.push(btn);
      pairMap.set(pairId, list);
    });
    expect(pairMap.size).toBe(4);

    const pairs = Array.from(pairMap.values());

    // Try a mismatch first (card from pair 0 + card from pair 1)
    fireEvent.click(pairs[0][0]);
    fireEvent.click(pairs[1][0]);

    act(() => {
      vi.advanceTimersByTime(850);
    });
    expect(pairs[0][0]).not.toBeDisabled();
    expect(pairs[1][0]).not.toBeDisabled();

    // Now match all 4 pairs
    pairs.forEach(([cardA, cardB]) => {
      fireEvent.click(cardA);
      fireEvent.click(cardB);
      act(() => {
        vi.advanceTimersByTime(600);
      });
    });

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByText('Winner!')).toBeInTheDocument();

    // Play Again starts a fresh game
    fireEvent.click(screen.getByRole('button', { name: /Play Again/i }));
    expect(screen.getAllByRole('button', { name: /^Card \d+$/ })).toHaveLength(8);
  });
});
