import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ChevronRight, Eraser, RefreshCcw, Trophy } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

interface QuizProgressHeaderProps {
  isPlaying: boolean;
  showBack: boolean;
  currentIndex: number;
  totalQuestions?: number;
  score: number;
  history: Array<{ isCorrect?: boolean }>;
  onBack: () => void;
}

/**
 * Shared header status bar showing question progress dots, accuracy score, and Back button.
 */
export const QuizProgressHeader: React.FC<QuizProgressHeaderProps> = ({
  isPlaying,
  showBack,
  currentIndex,
  totalQuestions = 10,
  score,
  history,
  onBack,
}) => (
  <div className="flex items-center gap-2 sm:gap-4 italic">
    {isPlaying && (
      <div className="flex items-center gap-3 sm:gap-6 px-3 sm:px-8 py-1.5 sm:py-2 bg-background border-2 border-border rounded-xl">
        <div className="flex flex-col items-center">
          <span className="hidden sm:inline text-[8px] font-black text-neutral-400 uppercase tracking-widest">
            <FormattedMessage id="quiz.progress" defaultMessage="Progress" />
          </span>
          <span className="sm:hidden text-xs font-black text-text tabular-nums leading-none">
            Q{currentIndex + 1}/{totalQuestions}
          </span>
          <div className="hidden sm:flex gap-1.5 mt-1">
            {Array.from({ length: totalQuestions }).map((_, i) => (
              <div
                key={i}
                className={`w-2.5 h-2.5 rounded-full transition-all duration-500 ${
                  i < currentIndex
                    ? history[i]?.isCorrect
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                    : i === currentIndex
                    ? 'bg-primary animate-pulse scale-125'
                    : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>
        <div className="w-px h-6 sm:h-8 bg-slate-200" />
        <div className="flex flex-col items-center">
          <span className="hidden sm:inline text-[8px] font-black text-primary/70 uppercase tracking-widest">
            <FormattedMessage id="quiz.accuracy" defaultMessage="Accuracy" />
          </span>
          <span className="text-sm sm:text-xl font-black text-primary tabular-nums leading-none">
            {score}/{totalQuestions}
          </span>
        </div>
      </div>
    )}
    {showBack && (
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-8 py-2 bg-surface border-2 border-border text-slate-400 rounded-xl font-black text-[10px] uppercase tracking-widest hover:border-caution-border hover:text-caution transition-all active:scale-95 min-h-[36px]"
      >
        <ArrowLeft size={14} /> <span className="hidden sm:inline"><FormattedMessage id="quiz.back" defaultMessage="Back" /></span>
      </button>
    )}
  </div>
);

interface QuizResultCardProps {
  score: number;
  totalQuestions?: number;
  title?: string;
  subtitle?: string;
  onMenu: () => void;
  onReplay: () => void;
}

/**
 * Standardized end-of-quiz result celebration card.
 */
export const QuizResultCard: React.FC<QuizResultCardProps> = ({
  score,
  totalQuestions = 10,
  title,
  subtitle,
  onMenu,
  onReplay,
}) => {
  const isHighScore = score >= Math.ceil(totalQuestions * 0.8);

  return (
    <motion.div
      key="result"
      initial={{ scale: 0.9, opacity: 0, y: 20 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      className="w-full max-w-2xl bg-surface p-10 md:p-16 rounded-card border-8 border-indigo-600 flex flex-col items-center gap-8 md:gap-10 text-center italic relative overflow-hidden"
    >
      <div className="w-28 h-28 md:w-32 md:h-32 bg-primary rounded-[2rem] flex items-center justify-center text-white -rotate-6 border-4 border-white">
        <Trophy size={60} strokeWidth={2} />
      </div>
      <div className="space-y-2">
        <h2 className="text-4xl md:text-5xl font-black text-text tracking-tighter uppercase">
          {title ?? (
            isHighScore ? (
              <FormattedMessage id="quiz.awesome" defaultMessage="Awesome Job!" />
            ) : (
              <FormattedMessage id="quiz.good_try" defaultMessage="Good Try!" />
            )
          )}
        </h2>
        <p className="text-slate-400 font-bold text-lg">
          {subtitle ?? (
            <FormattedMessage
              id="quiz.score_summary"
              defaultMessage="You got {score} out of {total} right!"
              values={{ score, total: totalQuestions }}
            />
          )}
        </p>
      </div>
      <div className="text-6xl md:text-7xl font-black text-primary tabular-nums tracking-tighter">
        {score}/{totalQuestions}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4 w-full">
        <button
          onClick={onMenu}
          className="px-8 py-4 bg-background border-2 border-border text-text/70 rounded-2xl font-black text-xs uppercase tracking-widest hover:opacity-90 transition-all active:scale-95 flex items-center gap-2"
        >
          <ArrowLeft size={16} /> <FormattedMessage id="quiz.levels" defaultMessage="Levels" />
        </button>
        <button
          onClick={onReplay}
          className="px-8 py-4 bg-primary text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:opacity-90 transition-all active:scale-95 flex items-center gap-2"
        >
          <RefreshCcw size={16} /> <FormattedMessage id="quiz.play_again" defaultMessage="Play Again" />
        </button>
      </div>
    </motion.div>
  );
};

interface MathNumpadProps {
  onDigit: (digit: string) => void;
  onClear: () => void;
  onSubmit?: () => void;
  onNext?: () => void;
  hasFeedback?: boolean;
  isSubmitDisabled?: boolean;
  enableKeyboard?: boolean;
  compact?: boolean;
}

/**
 * Shared 0-9 + Clear + Check/Next touch & keyboard numpad for arithmetic quiz tools.
 */
export const MathNumpad: React.FC<MathNumpadProps> = ({
  onDigit,
  onClear,
  onSubmit,
  onNext,
  hasFeedback = false,
  isSubmitDisabled = false,
  enableKeyboard = true,
  compact = false,
}) => {
  useEffect(() => {
    if (!enableKeyboard) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        onDigit(e.key);
      } else if (e.key === 'Enter') {
        if (hasFeedback) onNext?.();
        else onSubmit?.();
      } else if (e.key === 'Backspace') {
        onClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboard, onDigit, onClear, onSubmit, onNext, hasFeedback]);

  const btnSizing = compact
    ? 'py-1.5 min-h-[38px] rounded-xl text-lg'
    : 'py-4 min-h-[52px] rounded-2xl text-2xl';
  const actionSizing = compact
    ? 'py-1.5 min-h-[38px] rounded-xl text-xs'
    : 'py-4 min-h-[52px] rounded-2xl text-sm';

  return (
    <div className={`w-full max-w-md grid grid-cols-3 ${compact ? 'gap-1.5' : 'gap-3'}`}>
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
        <button
          key={num}
          onClick={() => onDigit(num)}
          disabled={hasFeedback}
          className={`${btnSizing} touch-manipulation bg-surface border-2 border-border font-black text-text hover:border-primary/40 hover:text-primary transition-all active:scale-95 disabled:opacity-50`}
        >
          {num}
        </button>
      ))}
      <button
        onClick={onClear}
        disabled={hasFeedback}
        className={`${btnSizing} touch-manipulation bg-caution-bg border-2 border-caution-border text-caution flex items-center justify-center hover:opacity-90 transition-all active:scale-95 disabled:opacity-50`}
        aria-label="Clear"
      >
        <Eraser size={compact ? 18 : 22} />
      </button>
      <button
        onClick={() => onDigit('0')}
        disabled={hasFeedback}
        className={`${btnSizing} touch-manipulation bg-surface border-2 border-border font-black text-text hover:border-primary/40 hover:text-primary transition-all active:scale-95 disabled:opacity-50`}
      >
        0
      </button>
      {hasFeedback && onNext ? (
        <button
          onClick={onNext}
          className={`${actionSizing} touch-manipulation bg-primary text-white font-black uppercase tracking-wider flex items-center justify-center gap-1 hover:opacity-90 transition-all active:scale-95`}
        >
          <FormattedMessage id="quiz.next" defaultMessage="Next" /> <ChevronRight size={compact ? 16 : 18} />
        </button>
      ) : (
        <button
          onClick={onSubmit}
          disabled={isSubmitDisabled || hasFeedback}
          className={`${actionSizing} touch-manipulation bg-success-bg border-2 border-success-border text-success font-black uppercase tracking-wider flex items-center justify-center gap-1 hover:opacity-90 transition-all active:scale-95 disabled:opacity-40`}
        >
          <CheckCircle2 size={compact ? 16 : 18} /> <FormattedMessage id="quiz.check" defaultMessage="Check" />
        </button>
      )}
    </div>
  );
};
