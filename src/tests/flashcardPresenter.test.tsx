import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider, useHeader } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { FlashcardPresenter } from '../components/tools/literacy/FlashcardPresenter';
import {
  buildDeck,
  formatCardText,
  getLetterBreakdown,
  parseFlashcardEntry,
} from '../components/tools/literacy/FlashcardPresenter/cards';

const speakMock = vi.fn();
const cancelMock = vi.fn();

Object.defineProperty(window, 'speechSynthesis', {
  value: {
    getVoices: vi.fn().mockReturnValue([]),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    speak: speakMock,
    cancel: cancelMock,
    pause: vi.fn(),
    resume: vi.fn(),
  },
  writable: true,
});

if (typeof (globalThis as Record<string, unknown>).SpeechSynthesisUtterance === 'undefined') {
  (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = function (text: string) {
    return { text, lang: '', rate: 1, pitch: 1, voice: null, onstart: null, onend: null, onerror: null };
  };
}

const HeaderTestControls = () => {
  const { setIsConfigOpen } = useHeader();
  return (
    <button type="button" onClick={() => setIsConfigOpen(true)}>
      Open Test Settings
    </button>
  );
};

const renderFlashcardPresenter = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <HeaderTestControls />
          <FlashcardPresenter />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('FlashcardPresenter helpers', () => {
  it('parses single-word and two-sided flashcard entries', () => {
    expect(parseFlashcardEntry('  because  ', 0)).toEqual({
      id: 'card-0',
      front: 'because',
      back: null,
    });
    expect(parseFlashcardEntry('3 × 4 | 12', 1)).toEqual({
      id: 'card-1',
      front: '3 × 4',
      back: '12',
    });
    expect(parseFlashcardEntry('hola :: hello', 2)).toEqual({
      id: 'card-2',
      front: 'hola',
      back: 'hello',
    });
    expect(parseFlashcardEntry('   ', 3)).toBeNull();
  });

  it('builds decks, swaps two-sided cards, and formats text case', () => {
    const deck = buildDeck(['hot | cold', 'apple', ''], { swapSides: true });
    expect(deck).toEqual([
      { id: 'card-0', front: 'cold', back: 'hot' },
      { id: 'card-1', front: 'apple', back: null },
    ]);

    const shuffled = buildDeck(['a', 'b', 'c', 'd'], { shuffled: true });
    expect(shuffled.map((c) => c.front).sort()).toEqual(['a', 'b', 'c', 'd']);

    expect(formatCardText('School', 'lower')).toBe('school');
    expect(formatCardText('School', 'upper')).toBe('SCHOOL');
    expect(formatCardText('School', 'original')).toBe('School');
    expect(getLetterBreakdown('cat')).toEqual(['c', 'a', 't']);
  });
});

describe('FlashcardPresenter component', () => {
  beforeEach(() => {
    storage.clear();
    speakMock.mockClear();
    cancelMock.mockClear();
  });

  it('hides single-word front behind a play button, auto-speaks by default, flips to reveal word, and navigates deck', () => {
    renderFlashcardPresenter();

    // Auto-speaks the first card by default
    expect(speakMock).toHaveBeenCalledWith(expect.objectContaining({ text: 'LION' }));
    expect(screen.getByTestId('flashcard-counter')).toHaveTextContent('Card 1 of 5');

    // Front face hides the word and shows the Listen button
    const frontFace = screen.getByTestId('flashcard-front-face');
    expect(frontFace).toHaveAttribute('aria-hidden', 'false');
    expect(frontFace).not.toHaveTextContent('LION');
    expect(screen.getByTestId('flashcard-front-play')).toBeInTheDocument();
    expect(screen.getByTestId('flashcard-stage')).toHaveAttribute('data-flipped', 'false');

    // Clicking front play speaks without flipping the card
    speakMock.mockClear();
    fireEvent.click(screen.getByTestId('flashcard-front-play'));
    expect(speakMock).toHaveBeenCalledWith(expect.objectContaining({ text: 'LION' }));
    expect(screen.getByTestId('flashcard-stage')).toHaveAttribute('data-flipped', 'false');

    // Tap card to flip and reveal word + letter breakdown
    fireEvent.click(screen.getByTestId('flashcard-stage'));
    expect(screen.getByTestId('flashcard-stage')).toHaveAttribute('data-flipped', 'true');
    expect(screen.getByTestId('flashcard-back-word')).toHaveTextContent('LION');
    expect(screen.getByTestId('flashcard-letter-breakdown')).toBeInTheDocument();
    expect(screen.getByText('4 letters')).toBeInTheDocument();

    // Navigate forward and backward using keyboard arrows
    speakMock.mockClear();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('flashcard-stage')).toHaveAttribute('data-flipped', 'false');
    expect(speakMock).toHaveBeenCalledWith(expect.objectContaining({ text: 'TIGER' }));
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(speakMock).toHaveBeenCalledWith(expect.objectContaining({ text: 'LION' }));

    // Advance to the end of the 5-card deck
    const nextBtn = screen.getByRole('button', { name: /next/i });
    for (let i = 0; i < 5; i++) {
      fireEvent.click(nextBtn);
    }

    expect(screen.getByTestId('flashcard-done')).toBeInTheDocument();

    // Play again resets to card 1 unflipped
    fireEvent.click(screen.getByRole('button', { name: /play again/i }));
    expect(screen.getByTestId('flashcard-counter')).toHaveTextContent('Card 1 of 5');
    expect(screen.getByTestId('flashcard-stage')).toHaveAttribute('data-flipped', 'false');
  });

  it('loads two-sided starter deck, flips to back answer, and speaks card', () => {
    renderFlashcardPresenter();

    fireEvent.click(screen.getByRole('button', { name: 'Open Test Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Times Tables' }));

    expect(screen.getByTestId('flashcard-front-text')).toHaveTextContent('3 × 4');

    // Flip to reveal answer
    fireEvent.click(screen.getByTestId('flashcard-stage'));
    expect(screen.getByTestId('flashcard-stage')).toHaveAttribute('data-flipped', 'true');
    expect(screen.getByTestId('flashcard-back-text')).toHaveTextContent('12');

    // Listen speaks current side
    speakMock.mockClear();
    fireEvent.click(screen.getByTestId('flashcard-back-face').querySelector('button')!);
    expect(speakMock).toHaveBeenCalledWith(expect.objectContaining({ text: '12' }));
  });
});
