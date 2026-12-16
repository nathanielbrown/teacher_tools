export type CardMode = 'flip' | 'flash';

export type TextCase = 'original' | 'lower' | 'upper';

export interface FlashcardItem {
  id: string;
  front: string;
  back: string | null;
}

export interface FlashcardSettings {
  mode: CardMode;
  textCase: TextCase;
  autoSpeak: boolean;
  swapSides: boolean;
  loopDeck: boolean;
  intervalSeconds: number;
}

export interface StarterDeckSpec {
  id: string;
  nameKey: string;
  defaultName: string;
  words: string[];
}
