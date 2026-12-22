export interface GuessEntry {
  id: string;
  order: number;
  value: number;
}

export type GuessSortMode = 'order' | 'value';

export type GuessTimeMax = 10 | 30 | 60;

export type GuessAngleMax = 90 | 180 | 360;

/**
 * Picks a random target duration strictly > 1s and < maxSeconds, rounded to 1 decimal place.
 */
export const generateRandomDuration = (maxSeconds: GuessTimeMax): number => {
  const min = 1.2;
  const max = maxSeconds - 0.1;
  const raw = min + Math.random() * (max - min);
  return Math.round(raw * 10) / 10;
};

/**
 * Picks a random target angle in degrees within the selected range.
 */
export const generateRandomAngle = (maxDegrees: GuessAngleMax): number => {
  const min = maxDegrees === 90 ? 5 : maxDegrees === 180 ? 10 : 15;
  const max = maxDegrees === 360 ? 350 : maxDegrees;
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

/**
 * Returns the IDs of all guesses tied for closest to the target value.
 */
export const findClosestGuessIds = (
  guesses: readonly GuessEntry[],
  target: number
): Set<string> => {
  if (guesses.length === 0) return new Set();
  const minDiff = Math.min(...guesses.map((g) => Math.abs(g.value - target)));
  const ids = new Set<string>();
  for (const g of guesses) {
    if (Math.abs(Math.abs(g.value - target) - minDiff) < 1e-9) {
      ids.add(g.id);
    }
  }
  return ids;
};

/**
 * Sorts guesses either in the order they were entered or numerically by value.
 */
export const sortGuesses = (
  guesses: readonly GuessEntry[],
  mode: GuessSortMode
): GuessEntry[] => {
  const copy = [...guesses];
  if (mode === 'value') {
    copy.sort((a, b) => a.value - b.value || a.order - b.order);
  } else {
    copy.sort((a, b) => a.order - b.order);
  }
  return copy;
};

/**
 * Formats a numeric guess or difference cleanly with its unit.
 */
export const formatGuessValue = (
  value: number,
  unit: 's' | '°',
  decimals: number
): string => {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  const display = decimals > 0 ? String(Number(rounded.toFixed(decimals))) : String(Math.round(rounded));
  return `${display}${unit}`;
};

/**
 * Computes 1, 2, or 3 columns for the guess list based on item count and available container size.
 */
export const computeGuessColumns = (
  count: number,
  containerHeight: number,
  containerWidth: number,
  maxColumns = 3
): number => {
  if (count <= 1) return 1;
  const effectiveHeight = containerHeight > 0 ? containerHeight : 420;
  const effectiveWidth = containerWidth > 0 ? containerWidth : 900;

  const rowHeight = 64;
  const rowsPerCol = Math.max(1, Math.floor(effectiveHeight / rowHeight));
  const neededCols = Math.ceil(count / rowsPerCol);

  const minColWidth = 210;
  const maxColsByWidth = Math.max(
    1,
    Math.min(maxColumns, Math.floor((effectiveWidth + 8) / minColWidth))
  );

  return Math.max(1, Math.min(neededCols, maxColsByWidth, maxColumns));
};
