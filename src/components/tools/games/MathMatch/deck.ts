import { MissingOperationType, shuffle } from '@utils';

export type MathMatchLevel = 'easy' | 'medium' | 'hard';

export interface MathMatchCard {
  id: string;
  pairId: number;
  kind: 'expression' | 'answer';
  text: string;
  value: number;
}

export const MATH_MATCH_PAIR_COUNTS: Record<MathMatchLevel, number> = {
  easy: 4,
  medium: 8,
  hard: 18,
};

const VALID_OPS: readonly MissingOperationType[] = [
  'addition',
  'subtraction',
  'multiplication',
  'division',
];

export const sanitizeMathMatchOperations = (
  ops: unknown
): MissingOperationType[] => {
  if (!Array.isArray(ops)) return ['addition', 'subtraction'];
  const filtered = ops.filter(
    (item): item is MissingOperationType =>
      typeof item === 'string' && VALID_OPS.includes(item as MissingOperationType)
  );
  return filtered.length > 0 ? Array.from(new Set(filtered)) : ['addition'];
};

const randomInt = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const generatePairForOperation = (
  op: MissingOperationType,
  level: MathMatchLevel,
  numPairs: number
): { text: string; value: number } => {
  if (op === 'addition') {
    const maxTerm = level === 'easy' ? 10 : level === 'medium' ? 20 : 35;
    const a = randomInt(1, maxTerm);
    const b = randomInt(1, maxTerm);
    return { text: `${a} + ${b}`, value: a + b };
  }

  if (op === 'subtraction') {
    const maxMinuend = level === 'easy' ? 15 : level === 'medium' ? 30 : 50;
    const a = randomInt(2, maxMinuend);
    const b = randomInt(1, a - 1);
    return { text: `${a} - ${b}`, value: a - b };
  }

  if (op === 'multiplication') {
    const minFactor = level === 'easy' ? 1 : 2;
    const maxFactor = level === 'easy' ? 6 : level === 'medium' ? 9 : 12;
    const a = randomInt(minFactor, maxFactor);
    const b = randomInt(minFactor, maxFactor);
    return { text: `${a} × ${b}`, value: a * b };
  }

  // Division: allow enough unique quotients even when Hard (18 pairs) has only division enabled
  const maxQuotient = Math.max(level === 'easy' ? 10 : 14, numPairs + 6);
  const b = randomInt(2, level === 'easy' ? 6 : 9);
  const c = randomInt(1, maxQuotient);
  const a = b * c;
  return { text: `${a} ÷ ${b}`, value: c };
};

/**
 * Generates a shuffled deck of paired calculation cards and answer cards
 * where every pair in the round has a strictly unique numeric answer.
 */
export const buildMathMatchDeck = (
  level: MathMatchLevel,
  enabledOperations: readonly MissingOperationType[]
): MathMatchCard[] => {
  const ops = sanitizeMathMatchOperations(enabledOperations);
  const numPairs = MATH_MATCH_PAIR_COUNTS[level];
  const usedAnswers = new Set<number>();
  const pairs: Array<{ text: string; value: number }> = [];

  let attempts = 0;
  while (pairs.length < numPairs && attempts < 400) {
    attempts += 1;
    const op = ops[Math.floor(Math.random() * ops.length)];
    const candidate = generatePairForOperation(op, level, numPairs);
    if (!usedAnswers.has(candidate.value)) {
      usedAnswers.add(candidate.value);
      pairs.push(candidate);
    }
  }

  // Deterministic fallback if random attempts ever exhausted
  let fallbackVal = 1;
  while (pairs.length < numPairs) {
    if (!usedAnswers.has(fallbackVal)) {
      usedAnswers.add(fallbackVal);
      const a = Math.max(1, Math.floor(fallbackVal / 2));
      const b = fallbackVal - a;
      pairs.push({
        text: b > 0 ? `${a} + ${b}` : `${a + 1} - 1`,
        value: fallbackVal,
      });
    }
    fallbackVal += 1;
  }

  const unshuffled: MathMatchCard[] = [];
  pairs.forEach((pair, idx) => {
    unshuffled.push({
      id: `pair-${idx}-expr`,
      pairId: idx,
      kind: 'expression',
      text: pair.text,
      value: pair.value,
    });
    unshuffled.push({
      id: `pair-${idx}-ans`,
      pairId: idx,
      kind: 'answer',
      text: String(pair.value),
      value: pair.value,
    });
  });

  return shuffle(unshuffled);
};
