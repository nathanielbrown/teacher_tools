export type TimelineEventColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

export interface TimelineEvent {
  id: string;
  dateType: 'year' | 'month' | 'date' | 'datetime';
  year: number; // BCE is negative, CE is positive
  month?: number; // 1-12
  day?: number; // 1-31
  time?: string; // "HH:MM"
  endYear?: number;
  endMonth?: number;
  endDay?: number;
  text: string;
  emoji: string;
  color?: TimelineEventColor;
}

export type TimelineScale = 'daily' | 'monthly' | 'yearly' | 'decade' | 'century' | 'dynamic';
export type TimelineOrientation = 'horizontal' | 'vertical';
export type TimelineSpacing = 'even' | 'proportional';
export type TimelineViewMode = 'timeline' | 'csv' | 'present' | 'quiz';
export type TimelineStudyHide = 'none' | 'dates' | 'text';
export type TimelineZoom = 'out' | 'in';
export type TimelineGroupGranularity = 'century' | 'decade' | 'year' | 'month' | 'day' | 'hour';

export interface TimelineRenderNode {
  id: string;
  year: number;
  linearVal: number;
  endLinearVal: number | null;
  events: TimelineEvent[];
  dateString: string;
  isEven: boolean;
  color: TimelineEventColor;
}

export interface TimelineDateGroup {
  key: string;
  label: string;
  linearVal: number;
  endLinearVal: number | null;
  events: TimelineEvent[];
  colors: TimelineEventColor[];
  granularity?: TimelineGroupGranularity;
}

export interface TimelineColorConfig {
  id: TimelineEventColor;
  hex: string;
  badgeClass: string;
  borderClass: string;
  dotClass: string;
  barClass: string;
}

export const TIMELINE_COLOR_IDS: readonly TimelineEventColor[] = [
  'indigo',
  'emerald',
  'amber',
  'rose',
  'sky',
  'violet',
];

export const EVENT_COLORS: readonly TimelineColorConfig[] = [
  {
    id: 'indigo',
    hex: '#6366f1',
    badgeClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
    borderClass: 'border-indigo-500/40',
    dotClass: 'bg-indigo-500',
    barClass: 'bg-indigo-500/40',
  },
  {
    id: 'emerald',
    hex: '#10b981',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-500/40',
    dotClass: 'bg-emerald-500',
    barClass: 'bg-emerald-500/40',
  },
  {
    id: 'amber',
    hex: '#f59e0b',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-500/40',
    dotClass: 'bg-amber-500',
    barClass: 'bg-amber-500/40',
  },
  {
    id: 'rose',
    hex: '#f43f5e',
    badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
    borderClass: 'border-rose-500/40',
    dotClass: 'bg-rose-500',
    barClass: 'bg-rose-500/40',
  },
  {
    id: 'sky',
    hex: '#0ea5e9',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    borderClass: 'border-sky-500/40',
    dotClass: 'bg-sky-500',
    barClass: 'bg-sky-500/40',
  },
  {
    id: 'violet',
    hex: '#8b5cf6',
    badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
    borderClass: 'border-violet-500/40',
    dotClass: 'bg-violet-500',
    barClass: 'bg-violet-500/40',
  },
];

export const getEventColorConfig = (color?: TimelineEventColor): TimelineColorConfig =>
  EVENT_COLORS.find((c) => c.id === color) ?? EVENT_COLORS[0];

export const HISTORICAL_EMOJIS: readonly string[] = [
  '🦖', '🌋', '🦣', '🏛️', '⛵', '🏰', '👑', '⚔️', '📜',
  '🧭', '🌍', '🚂', '🔥', '📖', '💡', '🔬', '🧬', '🚀',
  '🌙', '🛰️', '🛸', '📱', '💻', '🤖', '🦠', '🎨', '🎵',
  '🏆', '🎉', '☀️', '🏠', '🏫', '📚', '⚽', '🌟', 'ℹ️',
];

export interface TimelineTemplate {
  id: 'world-history' | 'space' | 'earth' | 'blank';
  titleKey: string;
  title: string;
  emoji: string;
  events: TimelineEvent[];
}

export const TIMELINE_TEMPLATES: readonly TimelineTemplate[] = [
  {
    id: 'world-history',
    titleKey: 'timeline.template.world_history',
    title: 'World History',
    emoji: '🌍',
    events: [
      {
        id: 'elizabeth',
        dateType: 'year',
        year: 1603,
        text: 'Queen Elizabeth I dies',
        emoji: '👑',
        color: 'amber',
      },
      {
        id: 'fire',
        dateType: 'year',
        year: 1666,
        text: 'The Great Fire of London',
        emoji: '🔥',
        color: 'rose',
      },
      {
        id: 'steam_train',
        dateType: 'year',
        year: 1804,
        text: 'First steam train journey',
        emoji: '🚂',
        color: 'sky',
      },
      {
        id: 'origin_species',
        dateType: 'year',
        year: 1859,
        text: '"On the Origin of Species" is published',
        emoji: '📖',
        color: 'emerald',
      },
      {
        id: 'ww1',
        dateType: 'year',
        year: 1914,
        endYear: 1918,
        text: 'World War I',
        emoji: '⚔️',
        color: 'rose',
      },
      {
        id: 'moon',
        dateType: 'date',
        year: 1969,
        month: 7,
        day: 20,
        text: 'First Moon Landing',
        emoji: '🚀',
        color: 'indigo',
      },
      {
        id: 'www',
        dateType: 'year',
        year: 1989,
        text: 'World Wide Web invented',
        emoji: '💻',
        color: 'violet',
      },
      {
        id: 'covid',
        dateType: 'year',
        year: 2020,
        text: 'Covid-19 Pandemic',
        emoji: '🦠',
        color: 'amber',
      },
    ],
  },
  {
    id: 'space',
    titleKey: 'timeline.template.space',
    title: 'Space Exploration',
    emoji: '🚀',
    events: [
      {
        id: 'sputnik',
        dateType: 'year',
        year: 1957,
        text: 'Sputnik 1 launched',
        emoji: '🛰️',
        color: 'sky',
      },
      {
        id: 'gagarin',
        dateType: 'year',
        year: 1961,
        text: 'First human in space',
        emoji: '🌍',
        color: 'emerald',
      },
      {
        id: 'apollo11',
        dateType: 'date',
        year: 1969,
        month: 7,
        day: 20,
        text: 'First Moon Landing',
        emoji: '🌙',
        color: 'indigo',
      },
      {
        id: 'voyager',
        dateType: 'year',
        year: 1977,
        text: 'Voyager probes launched',
        emoji: '🚀',
        color: 'amber',
      },
      {
        id: 'hubble',
        dateType: 'year',
        year: 1990,
        text: 'Hubble Space Telescope launched',
        emoji: '🔬',
        color: 'violet',
      },
      {
        id: 'iss',
        dateType: 'year',
        year: 1998,
        endYear: 2011,
        text: 'International Space Station built',
        emoji: '🛰️',
        color: 'sky',
      },
      {
        id: 'jwst',
        dateType: 'year',
        year: 2021,
        text: 'James Webb Space Telescope launched',
        emoji: '🌟',
        color: 'rose',
      },
    ],
  },
  {
    id: 'earth',
    titleKey: 'timeline.template.earth',
    title: 'Earth & Dinosaurs',
    emoji: '🦖',
    events: [
      {
        id: 'first_dinos',
        dateType: 'year',
        year: -230000000,
        text: 'First dinosaurs appear',
        emoji: '🦖',
        color: 'emerald',
      },
      {
        id: 'dino_extinct',
        dateType: 'year',
        year: -66000000,
        text: 'Dinosaurs go extinct',
        emoji: '🌋',
        color: 'rose',
      },
      {
        id: 'first_humans',
        dateType: 'year',
        year: -300000,
        text: 'First modern humans',
        emoji: '🦣',
        color: 'amber',
      },
      {
        id: 'egypt',
        dateType: 'year',
        year: -3000,
        text: 'Ancient Egypt begins',
        emoji: '🏛️',
        color: 'violet',
      },
      {
        id: 'printing',
        dateType: 'year',
        year: 1440,
        text: 'Printing press invented',
        emoji: '📜',
        color: 'sky',
      },
      {
        id: 'apollo_earth',
        dateType: 'year',
        year: 1969,
        text: 'First Moon Landing',
        emoji: '🚀',
        color: 'indigo',
      },
    ],
  },
  {
    id: 'blank',
    titleKey: 'timeline.template.blank',
    title: 'My Timeline',
    emoji: '✨',
    events: [],
  },
];

export const DEFAULT_EVENTS: TimelineEvent[] = TIMELINE_TEMPLATES[0].events;
export const DEFAULT_TITLE: string = TIMELINE_TEMPLATES[0].title;

export const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
