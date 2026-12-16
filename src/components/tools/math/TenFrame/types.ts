export type ManipulativeMode = 'tenframe' | 'rekenrek';

export type FrameCount = 1 | 2;

export type CounterColor = 'red' | 'yellow';

export type CellValue = CounterColor | null;

export interface TenFrameState {
  mode: ManipulativeMode;
  frameCount: FrameCount;
  cells: CellValue[];
  rekenrekRows: [number, number];
  activeColor: CounterColor;
  showTotal: boolean;
  showEquation: boolean;
}
