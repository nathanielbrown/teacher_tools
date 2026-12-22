import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import {
  generateMissingAddition,
  generateMissingDivision,
  generateMissingMultiplication,
  generateMissingSubtraction,
  generateRandomMissingQuestion,
  storage,
} from '@utils';
import { MathTugOfWar } from '../components/tools/games/MathTugOfWar';

const ConfigOpener: React.FC = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen(true)}>
      Open Config
    </button>
  );
};

const renderMathTugOfWar = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <ConfigOpener />
          <MathTugOfWar />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

const solveRenderedEquation = (side: 'blue' | 'red'): number => {
  const eq = screen.getByTestId(`${side}-equation`);
  const tokens = Array.from(eq.children).map((el) => (el.textContent || '').trim());
  if (tokens.length !== 5) {
    throw new Error(`Unexpected equation tokens for ${side}: ${JSON.stringify(tokens)}`);
  }
  const [left, op, right, , result] = tokens;
  if (left === '?') {
    const r = parseInt(right, 10);
    const res = parseInt(result, 10);
    if (op === '+') return res - r;
    if (op === '-') return res + r;
    if (op === '×') return res / r;
    return res * r;
  }
  if (right === '?') {
    const l = parseInt(left, 10);
    const res = parseInt(result, 10);
    if (op === '+') return res - l;
    if (op === '-') return l - res;
    if (op === '×') return res / l;
    return l / res;
  }
  const l = parseInt(left, 10);
  const r = parseInt(right, 10);
  if (op === '+') return l + r;
  if (op === '-') return l - r;
  if (op === '×') return l * r;
  return l / r;
};

const enterDigitsAndSubmitWithPointer = (teamLabel: string, value: number) => {
  const digits = String(value).split('');
  for (const d of digits) {
    fireEvent.pointerDown(screen.getByRole('button', { name: `${teamLabel} ${d}` }));
  }
  fireEvent.pointerDown(screen.getByRole('button', { name: `${teamLabel} Check` }));
};

describe('missingMath generators', () => {
  it('generates valid missing addition questions for Easy (1-10) and Hard (1-100)', () => {
    for (let i = 0; i < 40; i++) {
      const easy = generateMissingAddition(10);
      expect(easy.a + easy.b).toBe(easy.c);
      expect(easy.c).toBeLessThanOrEqual(10);
      expect(easy.c).toBeGreaterThanOrEqual(2);
      expect(easy.a).toBeGreaterThanOrEqual(1);
      expect(easy.b).toBeGreaterThanOrEqual(1);
      expect(easy.answer).toBe([easy.a, easy.b, easy.c][easy.blankIndex]);

      const hard = generateMissingAddition(100);
      expect(hard.a + hard.b).toBe(hard.c);
      expect(hard.c).toBeLessThanOrEqual(100);
      expect(hard.answer).toBe([hard.a, hard.b, hard.c][hard.blankIndex]);
    }
  });

  it('generates valid missing subtraction questions for Easy and Hard', () => {
    for (let i = 0; i < 40; i++) {
      const easy = generateMissingSubtraction(10);
      expect(easy.a - easy.b).toBe(easy.c);
      expect(easy.a).toBeLessThanOrEqual(10);
      expect(easy.b).toBeGreaterThanOrEqual(1);
      expect(easy.c).toBeGreaterThanOrEqual(1);
      expect(easy.answer).toBe([easy.a, easy.b, easy.c][easy.blankIndex]);

      const hard = generateMissingSubtraction(100);
      expect(hard.a - hard.b).toBe(hard.c);
      expect(hard.a).toBeLessThanOrEqual(100);
      expect(hard.answer).toBe([hard.a, hard.b, hard.c][hard.blankIndex]);
    }
  });

  it('generates valid missing multiplication questions with 1-10 (Easy) and 1-12 (Hard) factors', () => {
    for (let i = 0; i < 40; i++) {
      const easy = generateMissingMultiplication(10);
      expect(easy.a * easy.b).toBe(easy.c);
      expect(easy.a).toBeGreaterThanOrEqual(1);
      expect(easy.a).toBeLessThanOrEqual(10);
      expect(easy.b).toBeLessThanOrEqual(10);
      expect(easy.answer).toBe([easy.a, easy.b, easy.c][easy.blankIndex]);

      const hard = generateMissingMultiplication(100);
      expect(hard.a * hard.b).toBe(hard.c);
      expect(hard.a).toBeLessThanOrEqual(12);
      expect(hard.b).toBeLessThanOrEqual(12);
      expect(hard.answer).toBe([hard.a, hard.b, hard.c][hard.blankIndex]);
    }
  });

  it('generates valid missing division questions with 1-10 (Easy) and 1-12 (Hard) factors', () => {
    for (let i = 0; i < 40; i++) {
      const easy = generateMissingDivision(10);
      expect(easy.b * easy.c).toBe(easy.a);
      expect(easy.b).toBeLessThanOrEqual(10);
      expect(easy.c).toBeLessThanOrEqual(10);
      expect(easy.answer).toBe([easy.a, easy.b, easy.c][easy.blankIndex]);

      const hard = generateMissingDivision(100);
      expect(hard.b * hard.c).toBe(hard.a);
      expect(hard.b).toBeLessThanOrEqual(12);
      expect(hard.c).toBeLessThanOrEqual(12);
      expect(hard.answer).toBe([hard.a, hard.b, hard.c][hard.blankIndex]);
    }
  });

  it('respects enabled operations and safely falls back when given an empty list', () => {
    for (let i = 0; i < 20; i++) {
      const mul = generateRandomMissingQuestion(['multiplication'], 'easy');
      expect(mul.operation).toBe('multiplication');
      expect(mul.operator).toBe('×');
    }

    const fallback = generateRandomMissingQuestion([], 'easy');
    expect(fallback.operation).toBe('addition');
    expect(fallback.operator).toBe('+');
  });
});

describe('MathTugOfWar component', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('renders both team stations and tug bar starting at 0', () => {
    renderMathTugOfWar();

    const meter = screen.getByRole('meter');
    expect(meter.getAttribute('data-rope-position')).toBe('0');

    expect(screen.getByRole('region', { name: 'Blue Team' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Red Team' })).toBeInTheDocument();
  });

  it('supports interleaved multi-touch pointerDown input on both teams without interference or double-firing', () => {
    renderMathTugOfWar();

    const blue1 = screen.getByRole('button', { name: 'Blue Team 1' });
    const red2 = screen.getByRole('button', { name: 'Red Team 2' });
    const blue3 = screen.getByRole('button', { name: 'Blue Team 3' });

    fireEvent.pointerDown(blue1);
    fireEvent.click(blue1); // Synthetic click immediately after pointerDown must be suppressed
    fireEvent.pointerDown(red2);
    fireEvent.pointerDown(blue3);

    expect(screen.getByTestId('blue-answer-slot')).toHaveTextContent('13');
    expect(screen.getByTestId('red-answer-slot')).toHaveTextContent('2');
  });

  it('moves the bar toward the answering team on correct answers and ignores wrong answers', () => {
    renderMathTugOfWar();

    const meter = screen.getByRole('meter');

    // Wrong answer for Blue clears input without moving bar
    const blueAnswer = solveRenderedEquation('blue');
    enterDigitsAndSubmitWithPointer('Blue Team', blueAnswer + 99);
    expect(meter.getAttribute('data-rope-position')).toBe('0');
    expect(screen.getByTestId('blue-answer-slot')).toHaveTextContent('?');

    // Correct answer for Blue pulls bar left (-1)
    enterDigitsAndSubmitWithPointer('Blue Team', blueAnswer);
    expect(meter.getAttribute('data-rope-position')).toBe('-1');

    // Correct answer for Red pulls bar right (back to 0)
    const redAnswer = solveRenderedEquation('red');
    enterDigitsAndSubmitWithPointer('Red Team', redAnswer);
    expect(meter.getAttribute('data-rope-position')).toBe('0');
  });

  it('declares a winner when reaching winSteps and resets cleanly on Play Again', () => {
    renderMathTugOfWar();

    for (let step = 0; step < 5; step++) {
      const answer = solveRenderedEquation('blue');
      enterDigitsAndSubmitWithPointer('Blue Team', answer);
    }

    expect(screen.getByRole('meter').getAttribute('data-rope-position')).toBe('-5');
    expect(screen.getByText('Blue Team Wins!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Blue Team 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Red Team 1' })).toBeDisabled();

    fireEvent.pointerDown(screen.getByRole('button', { name: /Play Again/i }));

    expect(screen.queryByText('Blue Team Wins!')).not.toBeInTheDocument();
    expect(screen.getByRole('meter').getAttribute('data-rope-position')).toBe('0');
    expect(screen.getByRole('button', { name: 'Blue Team 1' })).not.toBeDisabled();
  });

  it('allows configuring Easy/Hard and toggling question types while keeping at least one enabled', () => {
    renderMathTugOfWar();

    fireEvent.click(screen.getByRole('button', { name: 'Open Config' }));

    const hardBtn = screen.getByRole('button', { name: /Hard/i });
    fireEvent.click(hardBtn);
    expect(hardBtn).toHaveAttribute('aria-pressed', 'true');

    const additionBtn = screen.getByRole('button', { name: /Addition/i });
    const subtractionBtn = screen.getByRole('button', { name: /Subtraction/i });
    const multiplicationBtn = screen.getByRole('button', { name: /Multiplication/i });

    // Enable Multiplication
    fireEvent.click(multiplicationBtn);
    expect(multiplicationBtn).toHaveAttribute('aria-pressed', 'true');

    // Disable Addition and Subtraction so only Multiplication remains
    fireEvent.click(additionBtn);
    fireEvent.click(subtractionBtn);
    expect(additionBtn).toHaveAttribute('aria-pressed', 'false');
    expect(subtractionBtn).toHaveAttribute('aria-pressed', 'false');
    expect(multiplicationBtn).toHaveAttribute('aria-pressed', 'true');
    expect(multiplicationBtn).toBeDisabled();

    // Active equations now use ×
    const blueStation = screen.getByRole('region', { name: 'Blue Team' });
    const redStation = screen.getByRole('region', { name: 'Red Team' });
    expect(within(blueStation).getByText('×')).toBeInTheDocument();
    expect(within(redStation).getByText('×')).toBeInTheDocument();
  });
});
