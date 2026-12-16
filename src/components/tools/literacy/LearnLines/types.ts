export interface ScriptSpeech {
  id: string;
  act: string;
  scene: string;
  speaker: string;
  text: string;
}

export interface CharacterSummary {
  name: string;
  lineCount: number;
}

export type ShakespeareCategory = 'comedy' | 'history' | 'tragedy';

export interface ShakespeareCatalogEntry {
  slug: string;
  title: string;
  category: ShakespeareCategory;
  speechCount: number;
  characterCount: number;
}

export interface PlayScript {
  id: string;
  slug?: string;
  title: string;
  author?: string;
  category?: ShakespeareCategory;
  speeches: ScriptSpeech[];
}

export interface SavedPlay {
  id: string;
  title: string;
  author?: string;
  source: 'shakespeare' | 'custom';
  slug?: string;
  characters: CharacterSummary[];
  speechCount: number;
  speeches?: ScriptSpeech[];
  createdAt: number;
}

export interface CharacterProgress {
  completedRounds: number;
  learnedSpeechIds: string[];
  totalAttempts: number;
  totalCorrect: number;
  lastPracticedAt: number;
}

export type ProgressMap = Record<string, Record<string, CharacterProgress>>;

export interface LearnLinesSettings {
  autoSpeak: boolean;
  speechRate: number;
  voiceURI: string;
  maleVoiceURI?: string;
  femaleVoiceURI?: string;
  shuffleOrder: boolean;
  cueMode: 'full' | 'last2';
  matchGender?: boolean;
}

export interface PracticeCard {
  speech: ScriptSpeech;
  speechIndex: number;
  cueSpeaker: string | null;
  cueText: string;
  isSceneStart: boolean;
}

export interface ParsedPlayResult {
  title: string;
  author?: string;
  speeches: ScriptSpeech[];
  characters: CharacterSummary[];
  formatDetected: 'json' | 'mit-html' | 'html' | 'fountain' | 'text';
}
