import React, { useCallback } from 'react';
import { Brain, Star, Zap } from 'lucide-react';
import { HelpSteps, MemoryMatchGame, type MemoryMatchLevelOption } from '@shared';
import { shuffle } from '@utils';

type EmojiLevel = 'easy' | 'medium' | 'hard';

interface EmojiCard {
  id: number;
  pairId: string;
  emoji: string;
}

const EMOJIS = [
  '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼',
  '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🦄',
  '🍎', '🍌', '🍉', '🍇', '🍓', '🍒', '🍍', '🥝',
  '🚀', '🛸', '🛰', '🪐', '🌟', '☄️', '🌙', '🌞',
  '🎨', '🎭', '🎪', '🎫', '🎬', '🎤', '🎧', '🎷',
];

const LEVEL_COUNTS: Record<EmojiLevel, number> = {
  easy: 4,
  medium: 8,
  hard: 18,
};

const LEVELS: readonly MemoryMatchLevelOption<EmojiLevel>[] = [
  {
    key: 'easy',
    label: 'Easy',
    cardsCountLabel: '8 Cards',
    color: '#10b981',
    icon: Star,
    getGridCols: (isMobile) => (isMobile ? 2 : 4),
    cardTextClass: 'text-6xl sm:text-7xl lg:text-8xl leading-none not-italic',
  },
  {
    key: 'medium',
    label: 'Medium',
    cardsCountLabel: '16 Cards',
    color: '#6366f1',
    icon: Zap,
    getGridCols: () => 4,
    cardTextClass: 'text-5xl sm:text-6xl lg:text-7xl leading-none not-italic',
  },
  {
    key: 'hard',
    label: 'Hard',
    cardsCountLabel: '36 Cards',
    color: '#f43f5e',
    icon: Brain,
    getGridCols: (isMobile) => (isMobile ? 6 : 9),
    cardTextClass: 'text-3xl sm:text-5xl lg:text-6xl leading-none not-italic',
  },
];

const HELP_INFO = <HelpSteps prefix="emojimatch" stepCount={4} />;

export const EmojiMatch: React.FC = () => {
  const buildDeck = useCallback((lvl: EmojiLevel): EmojiCard[] => {
    const selected = shuffle(EMOJIS).slice(0, LEVEL_COUNTS[lvl]);
    return shuffle([...selected, ...selected]).map((emoji, id) => ({
      id,
      pairId: emoji,
      emoji,
    }));
  }, []);

  return (
    <MemoryMatchGame<EmojiLevel, EmojiCard>
      title="Emoji Match"
      help={HELP_INFO}
      levels={LEVELS}
      defaultLevel="easy"
      buildDeck={buildDeck}
      renderCardFront={(card) => card.emoji}
      getCardFrontClassName={(_card, { isMatched }) =>
        isMatched ? 'bg-surface-muted border-primary/20' : 'bg-surface border-white'
      }
      getHiddenCardLabel={(idx) => `Card ${idx + 1}`}
      getRevealedCardLabel={(card, idx) => `Card ${idx + 1}: ${card.emoji}`}
      labels={{ levels: 'Exit' }}
      desktopBaseHeight={1000}
      contentClassName="italic"
    />
  );
};
