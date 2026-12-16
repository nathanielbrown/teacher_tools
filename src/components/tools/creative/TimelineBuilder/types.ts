export interface TimelineEvent {
  id: string;
  dateType: 'year' | 'month' | 'date' | 'datetime';
  year: number; // BCE is negative, CE is positive
  month?: number; // 1-12
  day?: number; // 1-31
  time?: string; // "HH:MM"
  text: string;
  emoji: string;
}

export type TimelineScale = 'daily' | 'monthly' | 'yearly' | 'decade' | 'century' | 'dynamic';
export type TimelineOrientation = 'horizontal' | 'vertical';
export type TimelineZoom = 'out' | 'in';

export interface TimelineRenderNode {
  id: string;
  year: number;
  linearVal: number;
  events: TimelineEvent[];
  dateString: string;
  isEven: boolean;
}

export const HISTORICAL_EMOJIS = [
  '🦖', '🌋', '🦣', '🏛️', '⛵', '🏰', '👑', '⚔️', '🛡️',
  '📜', '🧭', '🌍', '🚂', '🎨', '🚀', '🛸', '📱', 'ℹ️',
];

export const DEFAULT_EVENTS: TimelineEvent[] = [
  {
    id: 'elizabeth',
    dateType: 'year',
    year: 1603,
    text: 'Queen Elizabeth I dies',
    emoji: '👑',
  },
  {
    id: 'fire',
    dateType: 'year',
    year: 1666,
    text: 'The Great Fire of London',
    emoji: '🔥',
  },
  {
    id: 'union',
    dateType: 'year',
    year: 1707,
    text: 'The Act of Union',
    emoji: '📜',
  },
  {
    id: 'steam_train',
    dateType: 'year',
    year: 1804,
    text: 'The invention of the steam train',
    emoji: '🚂',
  },
  {
    id: 'origin_species',
    dateType: 'year',
    year: 1859,
    text: '"On the Origin of Species" is published',
    emoji: '📖',
  },
  {
    id: 'ww1',
    dateType: 'year',
    year: 1914,
    text: 'Outbreak of WWI',
    emoji: '⚔️',
  },
  {
    id: 'moon',
    dateType: 'year',
    year: 1959,
    text: 'Moon Landing',
    emoji: '🚀',
  },
  {
    id: 'covid',
    dateType: 'year',
    year: 2019,
    text: 'First reported case of Covid-19',
    emoji: '🦠',
  },
  {
    id: 'today',
    dateType: 'date',
    year: 2024,
    month: 1,
    day: 23,
    text: 'Today!',
    emoji: '☀️',
  },
];

export const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
