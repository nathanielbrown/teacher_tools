import { shuffle } from '@utils';
import type {
  PartOfSpeech,
  PosQuizQuestion,
  ScramblePuzzle,
  SentenceBuilderSettings,
  SentenceEvaluation,
  WordTile,
} from './types';

export const POS_ORDER: PartOfSpeech[] = [
  'determiner',
  'adjective',
  'noun',
  'verb',
  'adverb',
  'preposition',
  'conjunction',
  'punctuation',
];

export const QUIZ_POS_CHOICES: PartOfSpeech[] = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'preposition',
  'conjunction',
];

export const POS_STYLES: Record<
  PartOfSpeech,
  { bg: string; border: string; text: string; dot: string }
> = {
  determiner: {
    bg: 'bg-slate-500/10',
    border: 'border-slate-500/40',
    text: 'text-slate-700 dark:text-slate-300',
    dot: 'bg-slate-500',
  },
  adjective: {
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/50',
    text: 'text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  noun: {
    bg: 'bg-sky-500/15',
    border: 'border-sky-500/50',
    text: 'text-sky-700 dark:text-sky-300',
    dot: 'bg-sky-500',
  },
  verb: {
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/50',
    text: 'text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  adverb: {
    bg: 'bg-purple-500/15',
    border: 'border-purple-500/50',
    text: 'text-purple-700 dark:text-purple-300',
    dot: 'bg-purple-500',
  },
  preposition: {
    bg: 'bg-rose-500/15',
    border: 'border-rose-500/50',
    text: 'text-rose-700 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
  conjunction: {
    bg: 'bg-teal-500/15',
    border: 'border-teal-500/50',
    text: 'text-teal-700 dark:text-teal-300',
    dot: 'bg-teal-500',
  },
  punctuation: {
    bg: 'bg-indigo-500/15',
    border: 'border-indigo-500/50',
    text: 'text-indigo-700 dark:text-indigo-300',
    dot: 'bg-indigo-500',
  },
};

export const WORD_BANK: Record<PartOfSpeech, string[]> = {
  determiner: ['the', 'a', 'my', 'that', 'two', 'every', 'this', 'some'],
  adjective: [
    'brave',
    'tiny',
    'curious',
    'sleepy',
    'bright',
    'clever',
    'fluffy',
    'ancient',
    'shiny',
    'gentle',
    'swift',
    'noisy',
  ],
  noun: [
    'cat',
    'robot',
    'explorer',
    'dragon',
    'astronaut',
    'fox',
    'scientist',
    'puppy',
    'owl',
    'pirate',
    'whale',
    'garden',
  ],
  verb: [
    'jumped',
    'discovered',
    'chased',
    'built',
    'watched',
    'whispered',
    'solved',
    'painted',
    'carried',
    'explored',
    'laughed',
    'climbed',
  ],
  adverb: [
    'quickly',
    'quietly',
    'carefully',
    'happily',
    'bravely',
    'suddenly',
    'gently',
    'calmly',
    'proudly',
    'silently',
  ],
  preposition: [
    'over',
    'under',
    'through',
    'behind',
    'beside',
    'near',
    'inside',
    'across',
    'before',
    'around',
  ],
  conjunction: ['and', 'but', 'because', 'so', 'while', 'although', 'when', 'or'],
  punctuation: ['.', '!', '?', ','],
};

const tok = (text: string, pos: PartOfSpeech) => ({ text, pos });

export const SCRAMBLE_PUZZLES: ScramblePuzzle[] = [
  // Starter (4)
  {
    id: 'cat_mat',
    difficulty: 'starter',
    tokens: [
      tok('The', 'determiner'),
      tok('sleepy', 'adjective'),
      tok('cat', 'noun'),
      tok('napped', 'verb'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'fox_log',
    difficulty: 'starter',
    tokens: [
      tok('A', 'determiner'),
      tok('swift', 'adjective'),
      tok('fox', 'noun'),
      tok('jumped', 'verb'),
      tok('over', 'preposition'),
      tok('the', 'determiner'),
      tok('log', 'noun'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'puppy_bark',
    difficulty: 'starter',
    tokens: [
      tok('My', 'determiner'),
      tok('happy', 'adjective'),
      tok('puppy', 'noun'),
      tok('ran', 'verb'),
      tok('home', 'noun'),
      tok('!', 'punctuation'),
    ],
  },
  {
    id: 'bird_sang',
    difficulty: 'starter',
    tokens: [
      tok('The', 'determiner'),
      tok('tiny', 'adjective'),
      tok('bird', 'noun'),
      tok('sang', 'verb'),
      tok('sweetly', 'adverb'),
      tok('.', 'punctuation'),
    ],
  },
  // Builder (4)
  {
    id: 'robot_door',
    difficulty: 'builder',
    tokens: [
      tok('The', 'determiner'),
      tok('clever', 'adjective'),
      tok('robot', 'noun'),
      tok('quietly', 'adverb'),
      tok('opened', 'verb'),
      tok('the', 'determiner'),
      tok('door', 'noun'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'owl_tree',
    difficulty: 'builder',
    tokens: [
      tok('An', 'determiner'),
      tok('ancient', 'adjective'),
      tok('owl', 'noun'),
      tok('watched', 'verb'),
      tok('silently', 'adverb'),
      tok('from', 'preposition'),
      tok('the', 'determiner'),
      tok('tree', 'noun'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'rain_stay',
    difficulty: 'builder',
    tokens: [
      tok('We', 'noun'),
      tok('stayed', 'verb'),
      tok('inside', 'preposition'),
      tok('because', 'conjunction'),
      tok('the', 'determiner'),
      tok('rain', 'noun'),
      tok('fell', 'verb'),
      tok('hard', 'adverb'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'pirate_map',
    difficulty: 'builder',
    tokens: [
      tok('The', 'determiner'),
      tok('brave', 'adjective'),
      tok('pirate', 'noun'),
      tok('carefully', 'adverb'),
      tok('folded', 'verb'),
      tok('the', 'determiner'),
      tok('map', 'noun'),
      tok('.', 'punctuation'),
    ],
  },
  // Master (4)
  {
    id: 'astro_moon',
    difficulty: 'master',
    tokens: [
      tok('The', 'determiner'),
      tok('curious', 'adjective'),
      tok('astronaut', 'noun'),
      tok('explored', 'verb'),
      tok('across', 'preposition'),
      tok('the', 'determiner'),
      tok('dusty', 'adjective'),
      tok('crater', 'noun'),
      tok('while', 'conjunction'),
      tok('we', 'noun'),
      tok('watched', 'verb'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'sci_lab',
    difficulty: 'master',
    tokens: [
      tok('Every', 'determiner'),
      tok('scientist', 'noun'),
      tok('tested', 'verb'),
      tok('the', 'determiner'),
      tok('bright', 'adjective'),
      tok('crystal', 'noun'),
      tok('carefully', 'adverb'),
      tok('and', 'conjunction'),
      tok('smiled', 'verb'),
      tok('proudly', 'adverb'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'whale_reef',
    difficulty: 'master',
    tokens: [
      tok('The', 'determiner'),
      tok('gentle', 'adjective'),
      tok('whale', 'noun'),
      tok('glided', 'verb'),
      tok('calmly', 'adverb'),
      tok('around', 'preposition'),
      tok('the', 'determiner'),
      tok('coral', 'adjective'),
      tok('reef', 'noun'),
      tok('.', 'punctuation'),
    ],
  },
  {
    id: 'dragon_cave',
    difficulty: 'master',
    tokens: [
      tok('Although', 'conjunction'),
      tok('the', 'determiner'),
      tok('dragon', 'noun'),
      tok('looked', 'verb'),
      tok('noisy', 'adjective'),
      tok(',', 'punctuation'),
      tok('it', 'noun'),
      tok('slept', 'verb'),
      tok('peacefully', 'adverb'),
      tok('.', 'punctuation'),
    ],
  },
];

export const DEFAULT_SENTENCE_SETTINGS: SentenceBuilderSettings = {
  mode: 'build',
  showPosLabels: true,
  colorCodeTiles: true,
  autoCapitalize: true,
  savedSentences: [],
  solvedScrambleIds: [],
};

const ATTACHED_PUNCT = new Set(['.', '!', '?', ',']);

export const formatSentenceText = (
  tiles: Array<{ text: string; pos: PartOfSpeech }>,
  autoCapitalize = true
): string => {
  if (tiles.length === 0) return '';

  let result = '';
  for (const tile of tiles) {
    const trimmed = tile.text.trim();
    if (!trimmed) continue;
    if (ATTACHED_PUNCT.has(trimmed) && result.length > 0) {
      result += trimmed;
    } else {
      result += result.length > 0 ? ` ${trimmed}` : trimmed;
    }
  }

  if (autoCapitalize && result.length > 0) {
    result = result[0].toUpperCase() + result.slice(1);
  }

  return result;
};

export const evaluateSentence = (
  tiles: WordTile[],
  autoCapitalize = true
): SentenceEvaluation => {
  const text = formatSentenceText(tiles, autoCapitalize);
  const wordTiles = tiles.filter(
    (t) => t.pos !== 'punctuation' && !ATTACHED_PUNCT.has(t.text.trim())
  );
  const hasCapital = text.length > 0 && /^[A-Z]/.test(text);
  const hasNoun = tiles.some((t) => t.pos === 'noun');
  const hasVerb = tiles.some((t) => t.pos === 'verb');
  const lastToken = tiles[tiles.length - 1]?.text.trim() ?? '';
  const hasEndPunctuation = lastToken === '.' || lastToken === '!' || lastToken === '?';
  const isDescriptive = tiles.some((t) => t.pos === 'adjective' || t.pos === 'adverb');
  const isCompound = tiles.some((t) => t.pos === 'conjunction');

  return {
    text,
    wordCount: wordTiles.length,
    hasCapital,
    hasNoun,
    hasVerb,
    hasEndPunctuation,
    isComplete: hasCapital && hasNoun && hasVerb && hasEndPunctuation,
    isDescriptive,
    isCompound,
  };
};

let tileSeq = 1;

export const makeTile = (text: string, pos: PartOfSpeech): WordTile => ({
  id: `tile-${tileSeq++}`,
  text,
  pos,
});

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const generateRandomSentence = (): WordTile[] => [
  makeTile(pick(WORD_BANK.determiner), 'determiner'),
  makeTile(pick(WORD_BANK.adjective), 'adjective'),
  makeTile(pick(WORD_BANK.noun), 'noun'),
  makeTile(pick(WORD_BANK.verb), 'verb'),
  makeTile(pick(WORD_BANK.adverb), 'adverb'),
  makeTile(pick(WORD_BANK.preposition), 'preposition'),
  makeTile('the', 'determiner'),
  makeTile(pick(WORD_BANK.noun), 'noun'),
  makeTile(pick(['.', '!']), 'punctuation'),
];

export const checkScrambleOrder = (
  placed: WordTile[],
  puzzle: ScramblePuzzle
): boolean => {
  if (placed.length !== puzzle.tokens.length) return false;
  const expected = formatSentenceText(puzzle.tokens, true).toLowerCase().trim();
  const actual = formatSentenceText(placed, true).toLowerCase().trim();
  return expected === actual;
};

export const generatePosQuizQuestions = (count = 10): PosQuizQuestion[] => {
  const pool: PosQuizQuestion[] = [];
  let idCounter = 1;

  for (const puzzle of SCRAMBLE_PUZZLES) {
    const candidateIndices = puzzle.tokens
      .map((t, idx) => (QUIZ_POS_CHOICES.includes(t.pos) ? idx : -1))
      .filter((idx) => idx >= 0);

    for (const targetIndex of shuffle(candidateIndices).slice(0, 2)) {
      pool.push({
        id: idCounter++,
        tokens: puzzle.tokens,
        targetIndex,
        answer: puzzle.tokens[targetIndex].pos,
      });
    }
  }

  return shuffle(pool).slice(0, count);
};
