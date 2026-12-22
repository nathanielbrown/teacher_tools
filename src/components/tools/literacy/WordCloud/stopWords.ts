import type { SamplePassageId, WordFrequency } from './types';

export const COMMON_STOP_WORDS: ReadonlySet<string> = new Set([
  // Articles & determiners
  'a', 'an', 'the', 'this', 'that', 'these', 'those', 'some', 'any', 'each',
  'every', 'either', 'neither', 'no', 'none', 'all', 'both', 'half', 'few',
  'many', 'much', 'more', 'most', 'less', 'least', 'several', 'other',
  'another', 'such', 'own', 'same',
  // Pronouns
  'i', 'me', 'my', 'mine', 'myself',
  'you', 'your', 'yours', 'yourself', 'yourselves',
  'he', 'him', 'his', 'himself',
  'she', 'her', 'hers', 'herself',
  'it', 'its', 'itself',
  'we', 'us', 'our', 'ours', 'ourselves',
  'they', 'them', 'their', 'theirs', 'themselves',
  'who', 'whom', 'whose', 'which', 'what', 'whoever', 'whatever',
  // Be / have / do / modals
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'having',
  'do', 'does', 'did', 'doing', 'done',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  // Prepositions
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'into',
  'onto', 'upon', 'about', 'above', 'across', 'after', 'against', 'along',
  'among', 'around', 'before', 'behind', 'below', 'beneath', 'beside',
  'between', 'beyond', 'during', 'except', 'inside', 'near', 'off', 'out',
  'outside', 'over', 'past', 'since', 'through', 'throughout', 'toward',
  'towards', 'under', 'until', 'up', 'down', 'within', 'without', 'via',
  // Conjunctions
  'and', 'or', 'but', 'nor', 'so', 'yet', 'if', 'then', 'than', 'because',
  'while', 'when', 'where', 'whether', 'though', 'although', 'unless',
  'once', 'before', 'after',
  // Common adverbs & fillers
  'not', 'also', 'too', 'very', 'just', 'only', 'even', 'still', 'again',
  'ever', 'never', 'always', 'often', 'sometimes', 'here', 'there', 'now',
  'today', 'why', 'how', 'well', 'back', 'away', 'already', 'almost',
  'quite', 'rather', 'really', 'perhaps', 'maybe', 'however', 'therefore',
  'thus', 'else', 'indeed', 'anyway', 'etc',
  // Common contractions (with and without apostrophes)
  "i'm", "i've", "i'll", "i'd",
  "you're", "you've", "you'll", "you'd",
  "he's", "he'll", "he'd",
  "she's", "she'll", "she'd",
  "it's", "it'll",
  "we're", "we've", "we'll", "we'd",
  "they're", "they've", "they'll", "they'd",
  "that's", "there's", "here's", "what's", "who's", "where's", "let's",
  "don't", "doesn't", "didn't", "can't", "cannot", "won't", "wouldn't",
  "couldn't", "shouldn't", "isn't", "aren't", "wasn't", "weren't",
  "hasn't", "haven't", "hadn't", "mustn't",
  'im', 'ive', 'dont', 'doesnt', 'didnt', 'cant', 'wont', 'isnt', 'arent',
  'wasnt', 'werent', 'hasnt', 'havent', 'hadnt', 'thats', 'theres', 'lets',
  'youre', 'theyre', 'didnt',
  // Very common verbs
  'get', 'got', 'go', 'goes', 'went', 'gone', 'make', 'made', 'take', 'took',
  'say', 'said', 'see', 'saw', 'like', 'know', 'come', 'came', 'one', 'two',
]);

export const SAMPLE_PASSAGES: Record<SamplePassageId, string> = {
  space:
    'I love learning about the solar system and the stars in outer space. A planet orbits around the Sun, and our Earth is a blue planet full of life. The Moon shines bright at night as an astronaut floats past a rocket and a glowing galaxy. Mars, Jupiter, Saturn, Venus, Mercury, Uranus, and Neptune each travel along a wide orbit. Space telescopes peer deep into a nebula to spot a comet, an asteroid, and a million twinkling stars. Space space space space space planets planets planets planets stars stars stars stars galaxy galaxy galaxy orbit orbit orbit rocket rocket rocket astronaut astronaut Earth Earth Moon Moon Sun Sun Mars Mars Saturn Saturn telescope telescope comet comet nebula nebula gravity gravity Jupiter Venus Mercury Neptune Uranus eclipse crater supernova cosmos MilkyWay launch satellite rover shuttle station horizon aurora meteor meteorite constellation zodiac plasma fusion lunar solar interstellar exploration mission discovery horizon science astronomy void lightyear vacuum booster capsule!',
  rainforest:
    'The rainforest is a lush and vibrant habitat filled with towering trees, misty canopy layers, and a symphony of wildlife. A jaguar rests on a mossy branch while an emerald toucan glides between the vines. Under the leaves, a poison dart frog hops across the forest floor beside bright orchids and giant ferns. Rivers wind through the jungle where butterflies dance in the warm rain. The Amazon rainforest gives Earth oxygen, shelter, and fresh water. Rainforest rainforest rainforest rainforest rainforest canopy canopy canopy canopy trees trees trees trees jungle jungle jungle wildlife wildlife wildlife rivers rivers jaguar jaguar toucan toucan frog frog butterflies butterflies ferns ferns orchids orchids vines vines biodiversity ecosystem nature oxygen emerald monkey sloth macaw parrot capybara anaconda piranha waterfall humidity monsoon sunlight roots trunk bark moss mushroom beetle leafcutter bamboo palm kapok understory emergent tropics conservation shelter flora fauna habitat climate!',
  kindness:
    'Kindness begins with a smile, a listening ear, and a helping hand. When I share with a friend or include someone in a game, our classroom becomes a safe and welcoming community. Respect, empathy, patience, and gratitude help us grow stronger together. A kind word can brighten an ordinary day and spark courage in someone who feels shy. Teamwork and friendship make learning joyful for everyone. Kindness kindness kindness kindness kindness respect respect respect respect empathy empathy empathy friendship friendship friendship smile smile smile helping helping helping community community community gratitude gratitude courage courage teamwork teamwork listening listening caring caring sharing sharing patience trust honesty support inclusion gentle cheerful thoughtful polite generous encouraging welcome peace harmony unity hope joy laughter comfort compassion fairness loyalty forgiving hopeful brave understanding mindful sincere warm calm friendly helpful cooperative proud buddy partner classmate!',
};

export const DEFAULT_SAMPLE_TEXT = SAMPLE_PASSAGES.space;

const WORD_REGEX = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;

/**
 * Splits a user-provided custom stop word string on commas, semicolons, or whitespace.
 */
export const parseCustomStopWords = (raw: string): Set<string> => {
  const result = new Set<string>();
  if (!raw) return result;
  for (const part of raw.split(/[\s,;]+/)) {
    const cleaned = part.replace(/’/g, "'").replace(/^['-]+|['-]+$/g, '').toLowerCase().trim();
    if (cleaned) {
      result.add(cleaned);
    }
  }
  return result;
};

export interface ExtractOptions {
  removeCommonWords: boolean;
  customStopWords?: string;
  maxWords?: number;
}

export interface ExtractResult {
  words: WordFrequency[];
  totalTokens: number;
  uniqueCount: number;
}

/**
 * Tokenizes text, filters optional stop words, counts frequencies, and returns top words.
 */
export const extractWordFrequencies = (
  text: string,
  options: ExtractOptions
): ExtractResult => {
  if (!text || !text.trim()) {
    return { words: [], totalTokens: 0, uniqueCount: 0 };
  }

  const maxWords = options.maxWords ?? 60;
  const customStops = parseCustomStopWords(options.customStopWords ?? '');
  const counts = new Map<string, { display: string; sawLower: boolean; count: number }>();

  let totalTokens = 0;
  const matches = text.match(WORD_REGEX);
  if (!matches) {
    return { words: [], totalTokens: 0, uniqueCount: 0 };
  }

  for (const rawToken of matches) {
    const cleaned = rawToken.replace(/’/g, "'").replace(/^['-]+|['-]+$/g, '');
    if (!cleaned) continue;

    const normalized = cleaned.toLowerCase();
    totalTokens += 1;

    if (options.removeCommonWords && (COMMON_STOP_WORDS.has(normalized) || normalized.length <= 1)) {
      continue;
    }
    if (customStops.has(normalized)) {
      continue;
    }

    const isAllLower = cleaned === normalized;
    const existing = counts.get(normalized);
    if (existing) {
      existing.count += 1;
      if (isAllLower && !existing.sawLower) {
        existing.sawLower = true;
        existing.display = cleaned;
      }
    } else {
      counts.set(normalized, {
        display: cleaned,
        sawLower: isAllLower,
        count: 1,
      });
    }
  }

  const sorted: WordFrequency[] = Array.from(counts.entries())
    .map(([normalized, entry]) => ({
      word: entry.display,
      normalized,
      count: entry.count,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.normalized.localeCompare(b.normalized);
    });

  return {
    words: sorted.slice(0, maxWords),
    totalTokens,
    uniqueCount: sorted.length,
  };
};
