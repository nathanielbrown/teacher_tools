export type PollViewMode = 'bar' | 'tally' | 'pictograph';

export interface PollOption {
  id: string;
  label: string;
  votes: number;
  color: string;
}

export interface PollState {
  question: string;
  options: PollOption[];
  viewMode: PollViewMode;
  hideResults: boolean;
  showPercent: boolean;
}
