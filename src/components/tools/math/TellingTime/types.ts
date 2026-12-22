export type TimePracticeMode = 'read' | 'set' | 'elapsed';

export type TimeDifficulty = 'oclock' | 'half' | 'quarter' | 'five' | 'minute';

export interface ClockTime {
  /** 0..23 */
  hours: number;
  /** 0..59 */
  minutes: number;
}

export interface TimeQuestion {
  id: number;
  target: ClockTime;
  startTime?: ClockTime;
  deltaMinutes?: number;
  choices?: ClockTime[];
}

export interface TimeHistoryItem {
  question: TimeQuestion;
  userAnswer: ClockTime;
  isCorrect: boolean;
}

export interface TellingTimeSettings {
  mode: TimePracticeMode;
  difficulty: TimeDifficulty;
  showMinuteHelpers: boolean;
  showPastTo: boolean;
  showWords: boolean;
  is24Hour: boolean;
  gearedHands: boolean;
  bestScore: number;
}

export type TimeWordKind =
  | 'oclock'
  | 'halfPast'
  | 'quarterPast'
  | 'quarterTo'
  | 'past'
  | 'to';

export interface TimeWordDescriptor {
  kind: TimeWordKind;
  hour: number;
  minutes?: number;
}
