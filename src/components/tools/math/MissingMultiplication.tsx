import React from 'react';
import { MissingOperationGame, MissingLevelOption } from '@shared';
import { generateMissingMultiplication } from '@utils';

const LEVELS: MissingLevelOption[] = [
  { level: 10, label: 'Easy', desc: '1-10', icon: '💎', accent: 'indigo' },
  { level: 100, label: 'Hard', desc: '1-100', icon: '👑', accent: 'rose' },
];

export const MissingMultiplication: React.FC = () => (
  <MissingOperationGame
    title="Missing Multiplication"
    operator="×"
    levels={LEVELS}
    generateQuestion={generateMissingMultiplication}
  />
);
