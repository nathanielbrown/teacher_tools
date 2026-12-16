import { shuffle } from '@utils';
import type {
  FlashcardItem,
  FlashcardSettings,
  StarterDeckSpec,
  TextCase,
} from './types';

export const DEFAULT_FLASHCARD_SETTINGS: FlashcardSettings = {
  mode: 'flip',
  textCase: 'original',
  autoSpeak: false,
  swapSides: false,
  loopDeck: false,
  intervalSeconds: 4,
};

export const STARTER_DECKS: readonly StarterDeckSpec[] = [
  {
    id: 'flashcards-sight-words',
    nameKey: 'flashcards.starter.sight_words',
    defaultName: 'Sight Words',
    words: [
      'the',
      'and',
      'because',
      'friend',
      'school',
      'different',
      'together',
      'always',
      'before',
      'through',
    ],
  },
  {
    id: 'flashcards-times-tables',
    nameKey: 'flashcards.starter.times_tables',
    defaultName: 'Times Tables',
    words: [
      '3 × 4 | 12',
      '6 × 7 | 42',
      '8 × 9 | 72',
      '7 × 7 | 49',
      '9 × 6 | 54',
      '12 × 5 | 60',
      '4 × 8 | 32',
      '6 × 6 | 36',
    ],
  },
  {
    id: 'flashcards-opposites',
    nameKey: 'flashcards.starter.opposites',
    defaultName: 'Opposites',
    words: [
      'hot | cold',
      'fast | slow',
      'tall | short',
      'day | night',
      'happy | sad',
      'open | closed',
      'early | late',
      'loud | quiet',
    ],
  },
];

export const parseFlashcardEntry = (
  raw: string,
  index: number
): FlashcardItem | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const pipeIdx = trimmed.indexOf('|');
  const colonIdx = pipeIdx === -1 ? trimmed.indexOf('::') : -1;
  const splitIdx = pipeIdx !== -1 ? pipeIdx : colonIdx;
  const delimiterLen = pipeIdx !== -1 ? 1 : 2;

  if (splitIdx !== -1) {
    const front = trimmed.slice(0, splitIdx).trim();
    const back = trimmed.slice(splitIdx + delimiterLen).trim();
    if (front && back) {
      return { id: `card-${index}`, front, back };
    }
  }

  return { id: `card-${index}`, front: trimmed, back: null };
};

export const buildDeck = (
  words: string[],
  options?: { shuffled?: boolean; swapSides?: boolean }
): FlashcardItem[] => {
  const parsed: FlashcardItem[] = [];
  words.forEach((raw, idx) => {
    const item = parseFlashcardEntry(raw, idx);
    if (!item) return;
    if (options?.swapSides && item.back !== null) {
      parsed.push({ id: item.id, front: item.back, back: item.front });
    } else {
      parsed.push(item);
    }
  });

  if (options?.shuffled) {
    return shuffle(parsed);
  }
  return parsed;
};

export const formatCardText = (text: string, textCase: TextCase): string => {
  if (textCase === 'lower') return text.toLowerCase();
  if (textCase === 'upper') return text.toUpperCase();
  return text;
};

export const getLetterBreakdown = (word: string): string[] =>
  Array.from(word.trim());

export const getAdaptiveFontClass = (text: string): string => {
  const len = text.trim().length;
  if (len <= 8) return 'text-5xl sm:text-7xl';
  if (len <= 16) return 'text-4xl sm:text-6xl';
  if (len <= 32) return 'text-2xl sm:text-4xl';
  return 'text-xl sm:text-3xl';
};
