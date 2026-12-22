import React from 'react';
import { motion } from 'framer-motion';
import { Check, Eraser } from 'lucide-react';
import { useIntl } from 'react-intl';
import type { MissingMathQuestion } from '@utils';
import { TouchButton } from './TouchButton';

export type TeamSide = 'blue' | 'red';
export type TeamFeedback = 'correct' | 'wrong' | null;

interface TeamStationProps {
  side: TeamSide;
  teamName: string;
  question: MissingMathQuestion;
  input: string;
  feedback: TeamFeedback;
  disabled: boolean;
  onDigit: (digit: string) => void;
  onClear: () => void;
  onSubmit: () => void;
}

const TEAM_STYLES = {
  blue: {
    cardBorder: 'border-blue-500/40',
    badge: 'bg-blue-600 text-white',
    operator: 'text-blue-600',
    blankIdle: 'bg-blue-500/10 border-blue-500 text-blue-600',
    keyHover: 'hover:border-blue-500/50 hover:text-blue-600',
    submitBtn: 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700',
  },
  red: {
    cardBorder: 'border-rose-500/40',
    badge: 'bg-rose-600 text-white',
    operator: 'text-rose-600',
    blankIdle: 'bg-rose-500/10 border-rose-500 text-rose-600',
    keyHover: 'hover:border-rose-500/50 hover:text-rose-600',
    submitBtn: 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700',
  },
} as const;

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/**
 * Independent team equation display + multi-touch numpad station for interactive TVs.
 */
export const TeamStation: React.FC<TeamStationProps> = ({
  side,
  teamName,
  question,
  input,
  feedback,
  disabled,
  onDigit,
  onClear,
  onSubmit,
}) => {
  const intl = useIntl();
  const styles = TEAM_STYLES[side];

  const clearLabel = intl.formatMessage({
    id: 'mathtugofwar.action.clear',
    defaultMessage: 'Clear',
  });
  const checkLabel = intl.formatMessage({
    id: 'mathtugofwar.action.check',
    defaultMessage: 'Go',
  });

  const renderSlot = (slotIdx: number, value: number) => {
    if (question.blankIndex !== slotIdx) {
      return (
        <span className="text-3xl sm:text-4xl md:text-6xl font-black text-text tabular-nums leading-none">
          {value}
        </span>
      );
    }

    const slotClass =
      feedback === 'correct'
        ? 'bg-success-bg border-success text-success'
        : feedback === 'wrong'
        ? 'bg-caution-bg border-caution text-caution'
        : styles.blankIdle;

    return (
      <div
        data-testid={`${side}-answer-slot`}
        className={`min-w-[58px] sm:min-w-[74px] md:min-w-[96px] h-14 sm:h-16 md:h-20 px-3 rounded-2xl border-4 flex items-center justify-center text-3xl sm:text-4xl md:text-5xl font-black tabular-nums transition-colors ${slotClass}`}
      >
        {input || '?'}
      </div>
    );
  };

  const cardBorderClass =
    feedback === 'correct'
      ? 'border-success'
      : feedback === 'wrong'
      ? 'border-caution'
      : styles.cardBorder;

  return (
    <motion.section
      aria-label={teamName}
      animate={feedback === 'wrong' ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
      transition={{ duration: 0.3 }}
      className={`rounded-[2rem] border-4 ${cardBorderClass} bg-surface p-3 sm:p-4 md:p-6 flex flex-col justify-between gap-3 md:gap-4 min-h-0 touch-none select-none transition-colors`}
    >
      {/* Equation Display */}
      <div className="flex-1 min-h-[96px] flex items-center justify-center bg-surface-muted rounded-2xl border-2 border-border px-2 py-3 md:py-5">
        <div
          data-testid={`${side}-equation`}
          className="flex items-center justify-center gap-2 sm:gap-3 md:gap-5 flex-wrap"
        >
          {renderSlot(0, question.a)}
          <span className={`text-2xl sm:text-3xl md:text-5xl font-black ${styles.operator}`}>
            {question.operator}
          </span>
          {renderSlot(1, question.b)}
          <span className="text-2xl sm:text-3xl md:text-5xl font-black text-text/40">=</span>
          {renderSlot(2, question.c)}
        </div>
      </div>

      {/* Multi-Touch Numpad */}
      <div className="grid grid-cols-3 gap-2 md:gap-3 shrink-0">
        {DIGITS.map((digit) => (
          <TouchButton
            key={digit}
            disabled={disabled}
            onPress={() => onDigit(digit)}
            ariaLabel={`${teamName} ${digit}`}
            className={`h-12 sm:h-14 md:h-16 rounded-2xl bg-surface-muted border-2 border-border text-2xl md:text-3xl font-black text-text ${styles.keyHover} transition-colors active:scale-95 disabled:opacity-40`}
          >
            {digit}
          </TouchButton>
        ))}

        <TouchButton
          disabled={disabled}
          onPress={onClear}
          ariaLabel={`${teamName} ${clearLabel}`}
          className="h-12 sm:h-14 md:h-16 rounded-2xl bg-caution-bg border-2 border-caution-border text-caution flex items-center justify-center transition-opacity active:scale-95 disabled:opacity-40"
        >
          <Eraser size={24} aria-hidden="true" />
        </TouchButton>

        <TouchButton
          disabled={disabled}
          onPress={() => onDigit('0')}
          ariaLabel={`${teamName} 0`}
          className={`h-12 sm:h-14 md:h-16 rounded-2xl bg-surface-muted border-2 border-border text-2xl md:text-3xl font-black text-text ${styles.keyHover} transition-colors active:scale-95 disabled:opacity-40`}
        >
          0
        </TouchButton>

        <TouchButton
          disabled={disabled || input === ''}
          onPress={onSubmit}
          ariaLabel={`${teamName} ${checkLabel}`}
          className={`h-12 sm:h-14 md:h-16 rounded-2xl border-2 font-black text-base md:text-xl uppercase tracking-wider flex items-center justify-center gap-1 transition-opacity active:scale-95 disabled:opacity-35 ${styles.submitBtn}`}
        >
          <Check size={24} strokeWidth={3} aria-hidden="true" />
        </TouchButton>
      </div>
    </motion.section>
  );
};
