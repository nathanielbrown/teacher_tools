import type { WordList } from '@shared';

export type PhonicsCategory = 'vowel' | 'consonant' | 'digraph' | 'blend';

export type PhonicsGroupId = 'single' | 'digraph' | 'longvowel' | 'blends' | 'endblends';

export interface PhonicsTile {
  char: string;
  type: PhonicsCategory;
  group: PhonicsGroupId;
  /** Audio clip stem under /assets/audio/phonics/<stem>.ogg when different from char. */
  audioStem?: string;
  /** Component clip stems played sequentially if <char>.ogg is unavailable. */
  fallbackStems?: readonly string[];
}

export interface PlacedTile extends PhonicsTile {
  id: number;
}

export type WordBuilderMode = 'build' | 'challenge';
export type PlaybackSpeed = 'slow' | 'normal';
export type LetterCase = 'lower' | 'upper';

export interface WordBuilderSettings {
  visibleGroups: PhonicsGroupId[];
  letterCase: LetterCase;
  playbackSpeed: PlaybackSpeed;
  showSoundButtons: boolean;
  useColorCoding: boolean;
}

const SINGLE_VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

const SINGLE_LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('').map<PhonicsTile>((char) => ({
  char,
  type: SINGLE_VOWELS.has(char) ? 'vowel' : 'consonant',
  group: 'single',
}));

const DIGRAPH_TILES: PhonicsTile[] = [
  { char: 'ch', type: 'digraph', group: 'digraph' },
  { char: 'sh', type: 'digraph', group: 'digraph' },
  { char: 'th', type: 'digraph', group: 'digraph' },
  { char: 'qu', type: 'digraph', group: 'digraph' },
  { char: 'ng', type: 'digraph', group: 'digraph' },
  { char: 'wh', type: 'digraph', group: 'digraph' },
  { char: 'ph', type: 'digraph', group: 'digraph' },
  { char: 'ck', type: 'digraph', group: 'digraph', audioStem: 'c' },
  { char: 'ff', type: 'digraph', group: 'digraph', audioStem: 'f' },
  { char: 'll', type: 'digraph', group: 'digraph', audioStem: 'l' },
  { char: 'ss', type: 'digraph', group: 'digraph', audioStem: 's' },
  { char: 'zz', type: 'digraph', group: 'digraph', audioStem: 'z' },
];

const LONG_VOWEL_TILES: PhonicsTile[] = [
  { char: 'ai', type: 'vowel', group: 'longvowel' },
  { char: 'ay', type: 'vowel', group: 'longvowel', audioStem: 'ai' },
  { char: 'ee', type: 'vowel', group: 'longvowel' },
  { char: 'ea', type: 'vowel', group: 'longvowel', audioStem: 'ee' },
  { char: 'igh', type: 'vowel', group: 'longvowel' },
  { char: 'ie', type: 'vowel', group: 'longvowel', audioStem: 'igh' },
  { char: 'oa', type: 'vowel', group: 'longvowel' },
  { char: 'oo', type: 'vowel', group: 'longvowel' },
  { char: 'ew', type: 'vowel', group: 'longvowel', audioStem: 'oo' },
  { char: 'ar', type: 'vowel', group: 'longvowel' },
  { char: 'or', type: 'vowel', group: 'longvowel' },
  { char: 'aw', type: 'vowel', group: 'longvowel', audioStem: 'or' },
  { char: 'ur', type: 'vowel', group: 'longvowel' },
  { char: 'ir', type: 'vowel', group: 'longvowel', audioStem: 'ur' },
  { char: 'er', type: 'vowel', group: 'longvowel' },
  { char: 'ow', type: 'vowel', group: 'longvowel' },
  { char: 'ou', type: 'vowel', group: 'longvowel', audioStem: 'ow' },
  { char: 'oi', type: 'vowel', group: 'longvowel' },
  { char: 'oy', type: 'vowel', group: 'longvowel', audioStem: 'oi' },
  { char: 'ear', type: 'vowel', group: 'longvowel' },
  { char: 'air', type: 'vowel', group: 'longvowel' },
  { char: 'ure', type: 'vowel', group: 'longvowel' },
];

const START_BLENDS: PhonicsTile[] = [
  'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr',
  'gl', 'gr', 'pl', 'pr', 'sl', 'st', 'tr',
].map((char) => ({
  char,
  type: 'blend',
  group: 'blends',
}));

const END_BLENDS: PhonicsTile[] = [
  'nd', 'nt', 'nk', 'mp', 'lt', 'ft', 'sk', 'sp',
].map((char) => ({
  char,
  type: 'blend',
  group: 'endblends',
  fallbackStems: [char[0], char[1]],
}));

export const ALL_GROUP_IDS: readonly PhonicsGroupId[] = [
  'single',
  'digraph',
  'longvowel',
  'blends',
  'endblends',
];

export const PHONICS_GROUPS: Record<PhonicsGroupId, PhonicsTile[]> = {
  single: SINGLE_LETTERS,
  digraph: DIGRAPH_TILES,
  longvowel: LONG_VOWEL_TILES,
  blends: START_BLENDS,
  endblends: END_BLENDS,
};

export const ALL_TILES: PhonicsTile[] = ALL_GROUP_IDS.flatMap((id) => PHONICS_GROUPS[id]);

export const TILES_BY_CHAR: ReadonlyMap<string, PhonicsTile> = new Map(
  ALL_TILES.map((tile) => [tile.char, tile])
);

const TILES_LONGEST_FIRST: readonly PhonicsTile[] = [...ALL_TILES].sort(
  (a, b) => b.char.length - a.char.length
);

export const DEFAULT_WORDBUILDER_SETTINGS: WordBuilderSettings = {
  visibleGroups: [...ALL_GROUP_IDS],
  letterCase: 'lower',
  playbackSpeed: 'normal',
  showSoundButtons: true,
  useColorCoding: true,
};

export const DEFAULT_PHONICS_LISTS: WordList[] = [
  {
    id: 'wb-cvc',
    name: 'CVC Words',
    words: ['cat', 'dog', 'sun', 'hat', 'pig', 'bed', 'cup', 'map', 'red', 'box'],
  },
  {
    id: 'wb-digraphs',
    name: 'Digraphs',
    words: ['ship', 'chat', 'thin', 'fish', 'duck', 'bell', 'ring', 'whip', 'chess', 'shell'],
  },
  {
    id: 'wb-longvowels',
    name: 'Long Vowels',
    words: ['rain', 'tree', 'boat', 'moon', 'star', 'fork', 'night', 'play', 'cloud', 'coin'],
  },
  {
    id: 'wb-blends',
    name: 'Blends',
    words: ['frog', 'clap', 'stop', 'plum', 'hand', 'tent', 'lamp', 'desk', 'skip', 'train'],
  },
];

/**
 * Greedily splits a word into the longest matching phonics graphemes (3 -> 2 -> 1 chars).
 */
export const segmentWordToTiles = (rawWord: string): PhonicsTile[] => {
  const clean = rawWord.toLowerCase().replace(/[^a-z]/g, '');
  const result: PhonicsTile[] = [];
  let index = 0;

  while (index < clean.length) {
    let matched: PhonicsTile | undefined;

    for (const tile of TILES_LONGEST_FIRST) {
      if (clean.startsWith(tile.char, index)) {
        matched = tile;
        break;
      }
    }

    if (matched) {
      result.push(matched);
      index += matched.char.length;
    } else {
      const ch = clean[index];
      const fallback = TILES_BY_CHAR.get(ch);
      if (fallback) {
        result.push(fallback);
      }
      index += 1;
    }
  }

  return result;
};

export const formatTileChar = (char: string, letterCase: LetterCase): string =>
  letterCase === 'upper' ? char.toUpperCase() : char;

export const getBoardTileClasses = (type: PhonicsCategory, useColorCoding: boolean): string => {
  if (!useColorCoding) {
    return 'bg-primary text-white border-border';
  }
  switch (type) {
    case 'vowel':
      return 'bg-rose-500 text-white border-rose-300';
    case 'digraph':
      return 'bg-emerald-600 text-white border-emerald-400/50';
    case 'blend':
      return 'bg-violet-600 text-white border-violet-400/50';
    case 'consonant':
    default:
      return 'bg-primary text-white border-primary/40';
  }
};

export const getBankTileClasses = (type: PhonicsCategory, useColorCoding: boolean): string => {
  if (!useColorCoding) {
    return 'bg-surface border-border text-text hover:border-primary';
  }
  switch (type) {
    case 'vowel':
      return 'bg-rose-500/10 border-rose-400/50 text-rose-600 dark:text-rose-300 hover:border-rose-500';
    case 'digraph':
      return 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500';
    case 'blend':
      return 'bg-violet-500/10 border-violet-500/40 text-violet-700 dark:text-violet-300 hover:border-violet-500';
    case 'consonant':
    default:
      return 'bg-primary/10 border-primary/30 text-primary hover:border-primary';
  }
};
