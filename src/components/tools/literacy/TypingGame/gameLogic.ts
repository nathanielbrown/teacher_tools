import type { WordList } from '@shared';

export type TypingSpeedLevel = 'easy' | 'normal' | 'fast';

export interface FishObject {
  id: string;
  word: string;
  x: number;
  y: number;
  speed: number;
  direction: 1 | -1;
  isEscaping: boolean;
  isCaught: boolean;
  colorTheme: number;
}

export const ROD_TIP_X = 58;
export const ROD_TIP_Y = 14;
export const IDLE_HOOK_X = 58;
export const IDLE_HOOK_Y = 30;

export const SPEED_PRESETS: Record<TypingSpeedLevel, { speed: number; spawnMs: number }> = {
  easy: { speed: 0.14, spawnMs: 2800 },
  normal: { speed: 0.21, spawnMs: 2200 },
  fast: { speed: 0.30, spawnMs: 1700 },
};

export const GOAL_OPTIONS = [10, 15, 25] as const;

export const DEFAULT_TYPING_LISTS: WordList[] = [
  {
    id: '1',
    name: 'Colors',
    words: ['RED', 'BLUE', 'GREEN', 'YELLOW', 'ORANGE', 'PURPLE', 'PINK', 'GOLD'],
  },
];

const MIN_Y = 34;
const MAX_Y = 84;
const CANDIDATE_LANES = [36, 46, 56, 66, 76, 84];

/**
 * Cleans, uppercases, and deduplicates words for the typing game.
 */
export const sanitizeWords = (words: string[]): string[] => {
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const raw of words) {
    const word = raw.trim().toUpperCase();
    if (!word || seen.has(word)) continue;
    seen.add(word);
    cleaned.push(word);
  }

  return cleaned;
};

/**
 * Spawns a new fish, preferring words with an unused starting letter and a well-spaced Y lane.
 */
export const spawnFish = (
  words: string[],
  existingFishes: FishObject[],
  speedLevel: TypingSpeedLevel,
  score: number,
  id: string,
  initialX?: number
): FishObject | null => {
  const validWords = sanitizeWords(words);
  if (validWords.length === 0) return null;

  const activeFishes = existingFishes.filter((f) => !f.isEscaping && !f.isCaught);
  const usedFirstLetters = new Set(activeFishes.map((f) => f.word[0]));
  const preferredWords = validWords.filter((w) => !usedFirstLetters.has(w[0]));
  const pool = preferredWords.length > 0 ? preferredWords : validWords;
  const word = pool[Math.floor(Math.random() * pool.length)];

  let bestY = CANDIDATE_LANES[0];
  let bestMinDist = -1;
  for (const lane of CANDIDATE_LANES) {
    const jitter = (Math.random() - 0.5) * 4;
    const candidateY = Math.max(MIN_Y, Math.min(MAX_Y, lane + jitter));
    let minDist = Infinity;
    for (const f of activeFishes) {
      const dist = Math.abs(f.y - candidateY);
      if (dist < minDist) minDist = dist;
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      bestY = candidateY;
    }
  }

  const direction: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  const baseSpeed = SPEED_PRESETS[speedLevel].speed;
  const scoreBoost = Math.min(0.12, score * 0.004);

  return {
    id,
    word,
    x: initialX ?? (direction === 1 ? -4 : 104),
    y: bestY,
    speed: baseSpeed + scoreBoost,
    direction,
    isEscaping: false,
    isCaught: false,
    colorTheme: Math.floor(Math.random() * 5),
  };
};

/**
 * Advances fish positions and removes fish that have been reeled in or swam off-screen.
 */
export const stepFishes = (
  fishes: FishObject[],
  deltaMs: number,
  targetFishId: string | null
): { fishes: FishObject[]; droppedTarget: boolean } => {
  const dt = Math.min(deltaMs, 50) / 16.667;
  const nextFishes: FishObject[] = [];

  for (const f of fishes) {
    if (f.isCaught) {
      const nextX = f.x + (ROD_TIP_X - f.x) * 0.14 * dt;
      const nextY = f.y + (ROD_TIP_Y - f.y) * 0.14 * dt;
      if (Math.hypot(nextX - ROD_TIP_X, nextY - ROD_TIP_Y) < 4 || nextY <= ROD_TIP_Y + 2) {
        continue;
      }
      nextFishes.push({ ...f, x: nextX, y: nextY });
      continue;
    }

    const speedMultiplier = f.isEscaping ? 3.5 : 1;
    const nextX = f.x + f.direction * f.speed * speedMultiplier * dt;
    if (nextX < -18 || nextX > 118) {
      continue;
    }
    nextFishes.push({ ...f, x: nextX });
  }

  const droppedTarget = Boolean(
    targetFishId && !nextFishes.some((f) => f.id === targetFishId && !f.isCaught && !f.isEscaping)
  );

  return { fishes: nextFishes, droppedTarget };
};

/**
 * Finds the topmost visible, active fish whose word begins with the typed character.
 */
export const findTargetFish = (fishes: FishObject[], char: string): FishObject | null => {
  const upper = char.toUpperCase();
  const candidates = fishes.filter(
    (f) =>
      !f.isEscaping &&
      !f.isCaught &&
      f.x >= -2 &&
      f.x <= 102 &&
      f.word.startsWith(upper)
  );

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.y - b.y);
  return candidates[0];
};

/**
 * Computes rounded words-per-minute (5 characters = 1 standard word).
 */
export const calculateWpm = (correctChars: number, elapsedMs: number): number => {
  if (elapsedMs < 1000) return 0;
  return Math.round(correctChars / 5 / (elapsedMs / 60000));
};

/**
 * Computes rounded keystroke accuracy percentage.
 */
export const calculateAccuracy = (correctKeys: number, totalKeys: number): number => {
  if (totalKeys === 0) return 100;
  return Math.round((correctKeys / totalKeys) * 100);
};
