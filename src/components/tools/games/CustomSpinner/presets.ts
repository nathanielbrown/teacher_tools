import type { CustomSpinnerState, SpinnerPresetId } from './types';

export const MAX_SPINNER_ITEMS = 24;

export const SPINNER_PRESETS: Record<SpinnerPresetId, string[]> = {
  brain_breaks: [
    '10 Jumping Jacks',
    'Stretch Up High',
    'Balance on One Foot',
    '3 Deep Breaths',
    'Quick Dance',
    'Desk Drumroll',
  ],
  writing_genres: [
    'Adventure Story',
    'Funny Comic',
    'Mystery Clue',
    'Animal Facts',
    'Friendly Letter',
    'Space Diary',
  ],
  class_rewards: [
    '5 Min Free Time',
    'Pick a Game',
    'Line Leader',
    'Sit by a Friend',
    'Music Choice',
    'Bonus Sticker',
  ],
  discussion: [
    'Share One Idea',
    'Ask a Question',
    'Agree & Why',
    'Give an Example',
    'Summarize',
    'Make a Guess',
  ],
};

export const parseSpinnerLines = (raw: string): string[] =>
  raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_SPINNER_ITEMS);

export const computeSpinTargetRotation = (
  currentRotation: number,
  winningIndex: number,
  totalItems: number,
  extraSpins = 5,
  jitterFactor = 0
): number => {
  const safeCount = Math.max(1, totalItems);
  const segmentAngle = 360 / safeCount;
  const segmentCenter = (winningIndex + 0.5) * segmentAngle;
  const jitter = jitterFactor * (segmentAngle * 0.32);
  const resetRotation = 360 - (currentRotation % 360);
  const targetFromZero = 360 - segmentCenter;
  return currentRotation + extraSpins * 360 + resetRotation + targetFromZero - jitter;
};

export const createDefaultSpinnerState = (): CustomSpinnerState => ({
  items: [...SPINNER_PRESETS.brain_breaks],
  removedItems: [],
  removeAfterSpin: false,
  history: [],
});
