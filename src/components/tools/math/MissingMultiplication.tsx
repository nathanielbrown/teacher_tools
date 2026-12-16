import React from 'react';
import { MissingOperationGame, MissingLevelOption, MissingQuestion } from '@shared';

const LEVELS: MissingLevelOption[] = [
  { level: 10, label: 'Easy', desc: '1-10', icon: '💎', accent: 'indigo' },
  { level: 100, label: 'Hard', desc: '1-100', icon: '👑', accent: 'rose' },
];

const generateQuestion = (max: number): MissingQuestion => {
  const factorCap = max <= 10 ? 10 : 12;
  const a = Math.floor(Math.random() * factorCap) + 1;
  const b = Math.floor(Math.random() * factorCap) + 1;
  const c = a * b;
  const blankIndex = Math.floor(Math.random() * 3);
  return { a, b, c, blankIndex, answer: [a, b, c][blankIndex] };
};

export const MissingMultiplication: React.FC = () => (
  <MissingOperationGame
    title="Missing Multiplication"
    operator="×"
    levels={LEVELS}
    generateQuestion={generateQuestion}
  />
);
