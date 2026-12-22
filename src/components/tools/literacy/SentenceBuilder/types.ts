export type PartOfSpeech =
  | 'determiner'
  | 'adjective'
  | 'noun'
  | 'verb'
  | 'adverb'
  | 'preposition'
  | 'conjunction'
  | 'punctuation';

export type SentenceBuilderMode = 'build' | 'scramble' | 'quiz';

export type ScrambleDifficulty = 'starter' | 'builder' | 'master';

export interface WordTile {
  id: string;
  text: string;
  pos: PartOfSpeech;
}

export interface SentenceEvaluation {
  text: string;
  wordCount: number;
  hasCapital: boolean;
  hasNoun: boolean;
  hasVerb: boolean;
  hasEndPunctuation: boolean;
  isComplete: boolean;
  isDescriptive: boolean;
  isCompound: boolean;
}

export interface ScramblePuzzle {
  id: string;
  difficulty: ScrambleDifficulty;
  tokens: Array<{ text: string; pos: PartOfSpeech }>;
}

export interface PosQuizQuestion {
  id: number;
  tokens: Array<{ text: string; pos: PartOfSpeech }>;
  targetIndex: number;
  answer: PartOfSpeech;
}

export interface PosQuizHistory {
  question: PosQuizQuestion;
  picked: PartOfSpeech;
  isCorrect: boolean;
}

export interface SentenceBuilderSettings {
  mode: SentenceBuilderMode;
  showPosLabels: boolean;
  colorCodeTiles: boolean;
  autoCapitalize: boolean;
  savedSentences: string[];
  solvedScrambleIds: string[];
}
