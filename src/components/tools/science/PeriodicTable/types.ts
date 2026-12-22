import type { ElementInfo, TempUnit, TrendMode } from '@data/elements';

export type PeriodicMode = 'explore' | 'quiz';

export type QuizScope = 'first20' | 'common36' | 'all118';

export type QuizQuestionKind = 'symbolToName' | 'nameToSymbol' | 'family';

export interface ElementQuizQuestion {
  id: number;
  kind: QuizQuestionKind;
  element: ElementInfo;
  choices: string[];
  answer: string;
}

export interface ElementQuizHistory {
  question: ElementQuizQuestion;
  picked: string;
  isCorrect: boolean;
}

export interface PeriodicTableSettings {
  mode: PeriodicMode;
  trendMode: TrendMode;
  tempUnit: TempUnit;
  showMass: boolean;
  showNames: boolean;
  quizScope: QuizScope;
}
