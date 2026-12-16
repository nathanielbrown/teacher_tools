export type BoardTemplateId =
  | 'walt'
  | 'morning'
  | 'checklist'
  | 'banner'
  | 'now_next';

export type BoardFontScale = 'normal' | 'large' | 'huge';

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface LessonBoardContent {
  heading: string;
  subheading: string;
  primaryBody: string;
  secondaryHeading: string;
  secondaryBody: string;
  items: ChecklistItem[];
  secondaryItems: ChecklistItem[];
  keywords: string[];
}

export interface LessonBoardState {
  template: BoardTemplateId;
  boards: Record<BoardTemplateId, LessonBoardContent>;
  accentColor: string;
  fontScale: BoardFontScale;
  showClock: boolean;
  presentMode: boolean;
}
