export type OrganizerTemplateId = 'venn2' | 'venn3' | 'tchart' | 'kwl' | 'mindmap';

export interface StickyNote {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
  zIndex: number;
}

export interface OrganizerBoardData {
  titles: string[];
  notes: StickyNote[];
}

export interface OrganizerState {
  template: OrganizerTemplateId;
  boards: Record<OrganizerTemplateId, OrganizerBoardData>;
  showLabels: boolean;
  showCounts: boolean;
}

export interface ZoneSummary {
  id: string;
  label: string;
  count: number;
}
