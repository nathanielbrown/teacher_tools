export type SpinnerPresetId =
  | 'brain_breaks'
  | 'writing_genres'
  | 'class_rewards'
  | 'discussion';

export interface CustomSpinnerState {
  items: string[];
  removedItems: string[];
  removeAfterSpin: boolean;
  history: string[];
}
