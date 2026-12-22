export type MissingOperationType = 'addition' | 'subtraction' | 'multiplication' | 'division';

export type MissingOperator = '+' | '-' | '×' | '÷';

export type MissingDifficulty = 'easy' | 'hard';

export interface MissingQuestionData {
  a: number;
  b: number;
  c: number;
  blankIndex: number;
  answer: number;
}

export interface MissingMathQuestion extends MissingQuestionData {
  operation: MissingOperationType;
  operator: MissingOperator;
}

export const MISSING_OPERATORS: Record<MissingOperationType, MissingOperator> = {
  addition: '+',
  subtraction: '-',
  multiplication: '×',
  division: '÷',
};

/**
 * Generates a missing-number addition equation matching MissingAddition logic.
 */
export const generateMissingAddition = (max: number): MissingQuestionData => {
  const c = Math.floor(Math.random() * (max - 1)) + 2;
  const a = Math.floor(Math.random() * (c - 1)) + 1;
  const b = c - a;
  const blankIndex = Math.floor(Math.random() * 3);
  return { a, b, c, blankIndex, answer: [a, b, c][blankIndex] };
};

/**
 * Generates a missing-number subtraction equation matching MissingSubtraction logic.
 */
export const generateMissingSubtraction = (max: number): MissingQuestionData => {
  const a = Math.floor(Math.random() * (max - 1)) + 2;
  const b = Math.floor(Math.random() * (a - 1)) + 1;
  const c = a - b;
  const blankIndex = Math.floor(Math.random() * 3);
  return { a, b, c, blankIndex, answer: [a, b, c][blankIndex] };
};

/**
 * Generates a missing-number multiplication equation matching MissingMultiplication logic.
 */
export const generateMissingMultiplication = (max: number): MissingQuestionData => {
  const factorCap = max <= 10 ? 10 : 12;
  const a = Math.floor(Math.random() * factorCap) + 1;
  const b = Math.floor(Math.random() * factorCap) + 1;
  const c = a * b;
  const blankIndex = Math.floor(Math.random() * 3);
  return { a, b, c, blankIndex, answer: [a, b, c][blankIndex] };
};

/**
 * Generates a missing-number division equation matching MissingDivision logic.
 */
export const generateMissingDivision = (max: number): MissingQuestionData => {
  const factorCap = max <= 10 ? 10 : 12;
  const b = Math.floor(Math.random() * factorCap) + 1;
  const c = Math.floor(Math.random() * factorCap) + 1;
  const a = b * c;
  const blankIndex = Math.floor(Math.random() * 3);
  return { a, b, c, blankIndex, answer: [a, b, c][blankIndex] };
};

const OPERATION_GENERATORS: Record<MissingOperationType, (max: number) => MissingQuestionData> = {
  addition: generateMissingAddition,
  subtraction: generateMissingSubtraction,
  multiplication: generateMissingMultiplication,
  division: generateMissingDivision,
};

/**
 * Generates a missing-number question for a specific operation and difficulty.
 */
export const generateMissingQuestion = (
  operation: MissingOperationType,
  difficulty: MissingDifficulty
): MissingMathQuestion => {
  const max = difficulty === 'easy' ? 10 : 100;
  const data = OPERATION_GENERATORS[operation](max);
  return {
    ...data,
    operation,
    operator: MISSING_OPERATORS[operation],
  };
};

/**
 * Generates a missing-number question randomly chosen from enabled operations.
 * Falls back to addition if the list is empty.
 */
export const generateRandomMissingQuestion = (
  enabledOperations: readonly MissingOperationType[],
  difficulty: MissingDifficulty
): MissingMathQuestion => {
  const pool: readonly MissingOperationType[] =
    enabledOperations.length > 0 ? enabledOperations : ['addition'];
  const operation = pool[Math.floor(Math.random() * pool.length)];
  return generateMissingQuestion(operation, difficulty);
};
