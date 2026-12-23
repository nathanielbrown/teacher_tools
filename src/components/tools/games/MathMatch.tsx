import React, { useCallback, useMemo } from 'react';
import { Brain, Check, Star, Zap } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  HelpSteps,
  MemoryMatchGame,
  SettingsSection,
  type MemoryMatchLevelOption,
} from '@shared';
import { useLocalStorage } from '@hooks';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, type MissingOperationType } from '@utils';
import {
  buildMathMatchDeck,
  type MathMatchCard,
  type MathMatchLevel,
  sanitizeMathMatchOperations,
} from './MathMatch/deck';

export const MathMatch: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();

  const [enabledOperations, setEnabledOperations] = useLocalStorage<MissingOperationType[]>(
    'mathmatch_operations',
    ['addition', 'subtraction']
  );

  const safeOperations = useMemo(
    () => sanitizeMathMatchOperations(enabledOperations),
    [enabledOperations]
  );

  const deckVersion = safeOperations.join(',');

  const buildDeck = useCallback(
    (lvlKey: MathMatchLevel) => buildMathMatchDeck(lvlKey, safeOperations),
    [safeOperations]
  );

  const handleToggleOperation = (op: MissingOperationType) => {
    const isEnabled = safeOperations.includes(op);
    if (isEnabled && safeOperations.length <= 1) return;

    const nextOps = isEnabled
      ? safeOperations.filter((item) => item !== op)
      : [...safeOperations, op];

    setEnabledOperations(nextOps);
    audioEngine.playTick(settings.soundTheme);
  };

  const levelOptions = useMemo<readonly MemoryMatchLevelOption<MathMatchLevel>[]>(
    () => [
      {
        key: 'easy',
        label: <FormattedMessage id="mathmatch.level.easy" defaultMessage="Easy" />,
        cardsCountLabel: (
          <FormattedMessage id="mathmatch.cards_count" defaultMessage="{count} Cards" values={{ count: 8 }} />
        ),
        color: '#10b981',
        icon: Star,
        gridColsClass: 'grid-cols-2 sm:grid-cols-4',
        cardTextClass: 'text-xl sm:text-2xl md:text-3xl',
      },
      {
        key: 'medium',
        label: <FormattedMessage id="mathmatch.level.medium" defaultMessage="Medium" />,
        cardsCountLabel: (
          <FormattedMessage id="mathmatch.cards_count" defaultMessage="{count} Cards" values={{ count: 16 }} />
        ),
        color: '#6366f1',
        icon: Zap,
        gridColsClass: 'grid-cols-4',
        cardTextClass: 'text-lg sm:text-xl md:text-2xl',
      },
      {
        key: 'hard',
        label: <FormattedMessage id="mathmatch.level.hard" defaultMessage="Hard" />,
        cardsCountLabel: (
          <FormattedMessage id="mathmatch.cards_count" defaultMessage="{count} Cards" values={{ count: 36 }} />
        ),
        color: '#f43f5e',
        icon: Brain,
        gridColsClass: 'grid-cols-4 sm:grid-cols-6',
        cardTextClass: 'text-sm sm:text-base md:text-xl',
      },
    ],
    []
  );

  const settingsContent = (
    <SettingsSection
      label={<FormattedMessage id="mathmatch.settings.operations" defaultMessage="Question Types" />}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 gap-2">
        {OPERATION_OPTIONS.map((opt) => {
          const isActive = safeOperations.includes(opt.id);
          const isLastActive = isActive && safeOperations.length <= 1;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleToggleOperation(opt.id)}
              aria-pressed={isActive}
              disabled={isLastActive}
              className={`p-3 rounded-2xl border-2 flex items-center justify-between transition-all active:scale-95 disabled:cursor-not-allowed ${
                isActive
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-text border-border hover:border-primary/30'
              }`}
            >
              <span className="flex items-center gap-3 font-black text-xs uppercase tracking-wider">
                <span
                  className={`w-7 h-7 rounded-xl flex items-center justify-center text-base font-black ${
                    isActive ? 'bg-white/20 text-white' : 'bg-surface-muted text-primary'
                  }`}
                >
                  {opt.symbol}
                </span>
                <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
              </span>
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                  isActive ? 'bg-white/20 text-white' : 'bg-surface-muted text-transparent'
                }`}
                aria-hidden="true"
              >
                <Check size={14} strokeWidth={3} />
              </span>
            </button>
          );
        })}
      </div>
    </SettingsSection>
  );

  return (
    <MemoryMatchGame<MathMatchLevel, MathMatchCard>
      title={<FormattedMessage id="mathmatch.title" defaultMessage="Math Match" />}
      help={HELP_CONTENT}
      levels={levelOptions}
      defaultLevel="easy"
      buildDeck={buildDeck}
      deckVersion={deckVersion}
      settings={settingsContent}
      renderCardFront={(card) => card.text}
      getCardFrontClassName={(card, { isMatched }) =>
        isMatched
          ? 'bg-success-bg border-success-border text-success'
          : card.kind === 'answer'
          ? 'bg-primary/10 border-primary text-primary'
          : 'bg-surface border-border text-text'
      }
      getHiddenCardLabel={(idx) =>
        intl.formatMessage(
          { id: 'mathmatch.card_hidden', defaultMessage: 'Card {number}' },
          { number: idx + 1 }
        )
      }
      getRevealedCardLabel={(card) => card.text}
      labels={{
        moves: <FormattedMessage id="mathmatch.moves" defaultMessage="Moves" />,
        found: <FormattedMessage id="mathmatch.found" defaultMessage="Found" />,
        time: <FormattedMessage id="mathmatch.time" defaultMessage="Time" />,
        winner: <FormattedMessage id="mathmatch.winner" defaultMessage="Winner!" />,
        levels: <FormattedMessage id="mathmatch.levels" defaultMessage="Levels" />,
        playAgain: <FormattedMessage id="mathmatch.play_again" defaultMessage="Play Again" />,
      }}
    />
  );
};

// Static content
const OPERATION_OPTIONS: ReadonlyArray<{
  id: MissingOperationType;
  symbol: string;
  labelId: string;
  defaultLabel: string;
}> = [
  { id: 'addition', symbol: '+', labelId: 'mathtugofwar.op.addition', defaultLabel: 'Addition' },
  { id: 'subtraction', symbol: '-', labelId: 'mathtugofwar.op.subtraction', defaultLabel: 'Subtraction' },
  { id: 'multiplication', symbol: '×', labelId: 'mathtugofwar.op.multiplication', defaultLabel: 'Multiplication' },
  { id: 'division', symbol: '÷', labelId: 'mathtugofwar.op.division', defaultLabel: 'Division' },
];

const HELP_CONTENT = <HelpSteps prefix="mathmatch" stepCount={4} />;
