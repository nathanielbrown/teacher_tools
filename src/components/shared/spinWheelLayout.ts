export interface SliceTextLayout {
  lines: string[];
  fontSize: number;
  textX: number;
}

const CHAR_WIDTH_FACTOR = 0.64;
const MIN_FONT_SIZE = 1.9;

const truncateLine = (text: string, maxChars: number): string =>
  text.length > maxChars ? `${text.slice(0, Math.max(1, maxChars - 1))}…` : text;

const splitNearMiddle = (text: string): [string, string] | null => {
  const target = text.length / 2;
  let bestIdx = -1;
  let bestDist = Infinity;

  for (let i = 1; i < text.length - 1; i++) {
    if (text[i] === ' ') {
      const dist = Math.abs(i - target);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
  }

  if (bestIdx === -1) return null;
  const first = text.slice(0, bestIdx).trim();
  const second = text.slice(bestIdx + 1).trim();
  if (!first || !second) return null;
  return [first, second];
};

/**
 * Computes per-slice font sizing (and optional 2-line wrap) so long labels fit inside SVG wheel wedges.
 */
export const computeSliceTextLayout = (
  rawText: string,
  sliceCount: number,
  maxLabelChars?: number
): SliceTextLayout => {
  const count = Math.max(1, sliceCount);
  const trimmed = rawText.trim();
  const text =
    maxLabelChars !== undefined && trimmed.length > maxLabelChars
      ? truncateLine(trimmed, maxLabelChars)
      : trimmed;

  const isSingle = count === 1;
  const textX = isSingle ? 50 : 77;
  const maxRadialWidth = isSingle ? 72 : 31;
  const chordHeight = isSingle ? 60 : 2 * 22 * Math.sin(Math.PI / count);

  const countTierMax = isSingle
    ? 8
    : count > 30
    ? 2.4
    : count > 20
    ? 3.2
    : count > 12
    ? 4.2
    : count > 6
    ? 5.5
    : 7;

  const maxFontByCount = isSingle
    ? countTierMax
    : Math.min(countTierMax, Math.max(1.8, chordHeight * 0.55));

  const singleLineFont = Math.min(
    maxFontByCount,
    maxRadialWidth / (Math.max(1, text.length) * CHAR_WIDTH_FACTOR)
  );

  if (singleLineFont < 2.8 && text.includes(' ') && (isSingle || (count <= 10 && chordHeight >= 5.2))) {
    const split = splitNearMiddle(text);
    if (split) {
      const [line1, line2] = split;
      const longestLine = Math.max(line1.length, line2.length);
      const twoLineFont = Math.min(
        maxFontByCount * 0.8,
        chordHeight / 2.6,
        maxRadialWidth / (Math.max(1, longestLine) * CHAR_WIDTH_FACTOR)
      );

      if (twoLineFont > singleLineFont) {
        const fontSize = Math.max(MIN_FONT_SIZE, twoLineFont);
        const maxCharsPerLine = Math.max(
          3,
          Math.floor(maxRadialWidth / (fontSize * CHAR_WIDTH_FACTOR))
        );
        return {
          lines: [
            truncateLine(line1, maxCharsPerLine),
            truncateLine(line2, maxCharsPerLine),
          ],
          fontSize,
          textX,
        };
      }
    }
  }

  const fontSize = Math.max(MIN_FONT_SIZE, singleLineFont);
  const maxChars = Math.max(3, Math.floor(maxRadialWidth / (fontSize * CHAR_WIDTH_FACTOR)));
  return {
    lines: [truncateLine(text, maxChars)],
    fontSize,
    textX,
  };
};
