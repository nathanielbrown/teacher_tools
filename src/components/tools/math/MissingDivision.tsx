import React from 'react';
import { MissingOperationGame, MissingLevelOption } from '@shared';
import { generateMissingDivision } from '@utils';

const LEVELS: MissingLevelOption[] = [
  { level: 10, label: 'Easy', desc: '1-10', icon: '🍀', accent: 'indigo' },
  { level: 100, label: 'Hard', desc: '1-100', icon: '🎋', accent: 'rose' },
];

export const MissingDivision: React.FC = () => (
  <MissingOperationGame
    title="Missing Division"
    operator="÷"
    levels={LEVELS}
    generateQuestion={generateMissingDivision}
  />
);
