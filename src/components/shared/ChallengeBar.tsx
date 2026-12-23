import React, { ReactNode } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';

export interface ChallengeBarProps {
  index: number;
  total: number;
  title: ReactNode;
  description?: ReactNode;
  isSolved: boolean;
  completedCount?: number;
  onPrev: () => void;
  onNext: () => void;
  hintText?: ReactNode;
  isHintVisible?: boolean;
  onToggleHint?: () => void;
  extraActions?: ReactNode;
  solvedBadgeLabel?: ReactNode;
  nextLabel?: ReactNode;
  hintLabel?: ReactNode;
  className?: string;
}

/**
 * Shared banner for interactive challenge labs displaying progress, hint toggle,
 * solved badge, and previous/next navigation.
 */
export const ChallengeBar: React.FC<ChallengeBarProps> = ({
  index,
  total,
  title,
  description,
  isSolved,
  completedCount,
  onPrev,
  onNext,
  hintText,
  isHintVisible = false,
  onToggleHint,
  extraActions,
  solvedBadgeLabel = 'Solved',
  nextLabel = 'Next',
  hintLabel = 'Hint',
  className = '',
}) => (
  <div
    className={`w-full rounded-2xl border-2 px-3 py-2 flex flex-col gap-2 shrink-0 transition-colors ${
      isSolved ? 'bg-success-bg border-success-border' : 'bg-surface border-border'
    } ${className}`}
  >
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="px-2 py-0.5 rounded-lg bg-primary/10 text-primary text-[10px] font-black uppercase tracking-widest shrink-0 tabular-nums">
          {index + 1} / {total}
        </span>
        {completedCount !== undefined && (
          <span className="px-2 py-0.5 rounded-lg bg-surface-muted text-text/60 text-[10px] font-black uppercase tracking-widest shrink-0 tabular-nums">
            {completedCount}/{total}
          </span>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs sm:text-sm font-black text-text truncate">{title}</span>
            {isSolved && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-success/15 text-success text-[10px] font-black uppercase tracking-wider shrink-0">
                <CheckCircle2 size={12} aria-hidden="true" />
                {solvedBadgeLabel}
              </span>
            )}
          </div>
          {description && (
            <p className="text-[11px] font-medium text-text/70 leading-tight">{description}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onToggleHint && (
          <button
            type="button"
            onClick={onToggleHint}
            aria-pressed={isHintVisible}
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors ${
              isHintVisible
                ? 'bg-warning-bg border-warning-border text-warning'
                : 'bg-surface-muted border-border text-text/70 hover:text-text'
            }`}
          >
            <Lightbulb size={13} aria-hidden="true" />
            {hintLabel}
          </button>
        )}
        {extraActions}
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous challenge"
          className="p-1.5 rounded-xl bg-surface-muted border border-border text-text/70 hover:text-primary transition-colors active:scale-95"
        >
          <ChevronLeft size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next challenge"
          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors active:scale-95 ${
            isSolved
              ? 'bg-primary text-white hover:opacity-90'
              : 'bg-surface-muted border border-border text-text/70 hover:text-primary'
          }`}
        >
          {nextLabel}
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>

    {isHintVisible && hintText && (
      <div className="text-xs font-medium text-text/80 bg-warning-bg/60 border border-warning-border rounded-xl px-3 py-1.5">
        {hintText}
      </div>
    )}
  </div>
);
