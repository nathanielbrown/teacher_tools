export interface Point {
  x: number;
  y: number;
}

export interface OutlineStroke {
  points: Point[];
}

export type CloudShapeId = 'cloud' | 'circle' | 'heart' | 'star' | 'custom';

export type CloudPaletteId = 'vibrant' | 'playful' | 'ocean' | 'warm' | 'mono';

export type CloudOrientation = 'horizontal' | 'mixed';

export type InputSourceTab = 'paste' | 'url';

export type SamplePassageId = 'space' | 'rainforest' | 'kindness';

export interface WordFrequency {
  word: string;
  normalized: string;
  count: number;
}

export interface PlacedWord {
  word: string;
  normalized: string;
  count: number;
  x: number;
  y: number;
  fontSize: number;
  angle: number;
  color: string;
}

export interface WordCloudPrefs {
  text: string;
  removeCommonWords: boolean;
  customStopWords: string;
  shape: CloudShapeId;
  customOutline: OutlineStroke[];
  showOutline: boolean;
  maxWords: number;
  orientation: CloudOrientation;
  palette: CloudPaletteId;
  seed: number;
}
