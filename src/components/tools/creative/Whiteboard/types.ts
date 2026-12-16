export type BoardBackground =
  | 'blank'
  | 'grid'
  | 'lined'
  | 'dots'
  | 'isometric'
  | 'music';

export type DrawTool = 'pen' | 'highlighter' | 'line' | 'eraser';

export interface StrokePoint {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  tool: DrawTool;
  color: string;
  size: number;
  points: StrokePoint[];
}

export interface WhiteboardPrefs {
  background: BoardBackground;
  penColor: string;
  strokeSize: number;
}
