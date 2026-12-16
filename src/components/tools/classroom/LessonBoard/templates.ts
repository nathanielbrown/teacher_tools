import { TOOL_PALETTE } from '@data/palettes';
import type {
  BoardFontScale,
  BoardTemplateId,
  LessonBoardContent,
  LessonBoardState,
} from './types';

export const BOARD_TEMPLATE_ORDER: readonly BoardTemplateId[] = [
  'walt',
  'morning',
  'checklist',
  'banner',
  'now_next',
];

export const BOARD_ACCENTS = [
  TOOL_PALETTE[0],
  TOOL_PALETTE[1],
  TOOL_PALETTE[2],
  TOOL_PALETTE[3],
  TOOL_PALETTE[6],
] as const;

export const createTemplateContent = (
  template: BoardTemplateId
): LessonBoardContent => {
  if (template === 'walt') {
    return {
      heading: 'We Are Learning To...',
      subheading: 'WALT',
      primaryBody: 'Use strong verbs and adjectives to describe a setting.',
      secondaryHeading: 'What I’m Looking For (WILF)',
      secondaryBody: '',
      items: [
        { id: 'walt-1', text: 'Write at least 3 clear sentences', done: false },
        { id: 'walt-2', text: 'Include 2 describing words', done: false },
        { id: 'walt-3', text: 'Check capitals and full stops', done: false },
      ],
      secondaryItems: [],
      keywords: ['setting', 'adjective', 'detail'],
    };
  }

  if (template === 'morning') {
    return {
      heading: 'Good Morning!',
      subheading: 'Welcome to Class',
      primaryBody: 'Find your seat and get ready for a great day of learning.',
      secondaryHeading: 'Morning Checklist',
      secondaryBody: '',
      items: [
        { id: 'morn-1', text: 'Put your bag and water bottle away', done: false },
        { id: 'morn-2', text: 'Sharpen 2 pencils', done: false },
        { id: 'morn-3', text: 'Read quietly at your desk', done: false },
      ],
      secondaryItems: [],
      keywords: [],
    };
  }

  if (template === 'checklist') {
    return {
      heading: 'Must Do',
      subheading: 'Follow these steps',
      primaryBody: '',
      secondaryHeading: 'Finished Early?',
      secondaryBody: '',
      items: [
        { id: 'chk-1', text: 'Finish pages 12 and 13', done: false },
        { id: 'chk-2', text: 'Check your answers with a partner', done: false },
        { id: 'chk-3', text: 'Hand your book to the tray', done: false },
      ],
      secondaryItems: [
        { id: 'early-1', text: 'Read your library book', done: false },
        { id: 'early-2', text: 'Practice times tables cards', done: false },
        { id: 'early-3', text: 'Draw a picture in your journal', done: false },
      ],
      keywords: [],
    };
  }

  if (template === 'banner') {
    return {
      heading: 'Quiet Reading Time',
      subheading: 'Join Code: CLASS-123',
      primaryBody: 'Voices off. Stay in your reading spot until the timer rings.',
      secondaryHeading: '',
      secondaryBody: '',
      items: [],
      secondaryItems: [],
      keywords: [],
    };
  }

  return {
    heading: 'NOW',
    subheading: 'Math Warm-Up',
    primaryBody: 'Solve problems 1 to 5 in your workbook.',
    secondaryHeading: 'NEXT',
    secondaryBody: 'Partner number talk on the mat.',
    items: [],
    secondaryItems: [],
    keywords: [],
  };
};

export const createDefaultLessonBoardState = (): LessonBoardState => ({
  template: 'walt',
  boards: {
    walt: createTemplateContent('walt'),
    morning: createTemplateContent('morning'),
    checklist: createTemplateContent('checklist'),
    banner: createTemplateContent('banner'),
    now_next: createTemplateContent('now_next'),
  },
  accentColor: BOARD_ACCENTS[0],
  fontScale: 'large',
  showClock: true,
  presentMode: false,
});

export const getBoardScaleClasses = (
  fontScale: BoardFontScale
): { heading: string; body: string; item: string } => {
  if (fontScale === 'normal') {
    return {
      heading: 'text-2xl sm:text-3xl',
      body: 'text-base sm:text-xl',
      item: 'text-sm sm:text-base',
    };
  }
  if (fontScale === 'huge') {
    return {
      heading: 'text-4xl sm:text-6xl',
      body: 'text-2xl sm:text-3xl',
      item: 'text-lg sm:text-2xl',
    };
  }
  return {
    heading: 'text-3xl sm:text-4xl',
    body: 'text-lg sm:text-2xl',
    item: 'text-base sm:text-lg',
  };
};
