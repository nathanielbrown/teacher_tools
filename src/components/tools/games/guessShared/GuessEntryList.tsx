import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownUp, Eye, ListOrdered, Plus, RefreshCcw, Trophy, X } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  computeGuessColumns,
  findClosestGuessIds,
  formatGuessValue,
  GuessEntry,
  GuessSortMode,
  sortGuesses,
} from './guessUtils';

interface GuessEntryListProps {
  guesses: readonly GuessEntry[];
  sortMode: GuessSortMode;
  onSortModeChange: (mode: GuessSortMode) => void;
  valueSortLabelId: string;
  valueSortDefault: string;
  unit: 's' | '°';
  decimals: number;
  minValue: number;
  maxValue: number;
  step: number;
  placeholder: string;
  isRevealed: boolean;
  targetValue: number;
  onAddGuess: (value: number) => void;
  onRemoveGuess: (id: string) => void;
  onShowAnswer: () => void;
  onNewRound: () => void;
  newRoundLabelId: string;
  newRoundDefault: string;
}

/**
 * Shared guess entry form, order/value sorter, closest-guess highlight list, and reveal/replay actions
 * used by both GuessTime and GuessAngle.
 */
export const GuessEntryList: React.FC<GuessEntryListProps> = ({
  guesses,
  sortMode,
  onSortModeChange,
  valueSortLabelId,
  valueSortDefault,
  unit,
  decimals,
  minValue,
  maxValue,
  step,
  placeholder,
  isRevealed,
  targetValue,
  onAddGuess,
  onRemoveGuess,
  onShowAnswer,
  onNewRound,
  newRoundLabelId,
  newRoundDefault,
}) => {
  const intl = useIntl();
  const [inputValue, setInputValue] = useState('');
  const [listSize, setListSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setListSize((prev) =>
        prev.width === rect.width && prev.height === rect.height
          ? prev
          : { width: rect.width, height: rect.height }
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const sortedGuesses = useMemo(
    () => sortGuesses(guesses, sortMode),
    [guesses, sortMode]
  );

  const columns = useMemo(
    () => computeGuessColumns(sortedGuesses.length, listSize.height, listSize.width, 3),
    [sortedGuesses.length, listSize.height, listSize.width]
  );
  const rowsPerColumn = Math.max(1, Math.ceil(sortedGuesses.length / columns));
  const isCompact = columns === 3 || sortedGuesses.length > 14;

  const closestIds = useMemo(
    () => (isRevealed ? findClosestGuessIds(guesses, targetValue) : new Set<string>()),
    [isRevealed, guesses, targetValue]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRevealed) return;
    const parsed = parseFloat(inputValue);
    if (!Number.isFinite(parsed) || parsed < minValue || parsed > maxValue) return;
    const factor = Math.pow(10, decimals);
    const normalized = Math.round(parsed * factor) / factor;
    onAddGuess(normalized);
    setInputValue('');
    inputRef.current?.focus();
  };

  const removeLabel = intl.formatMessage({
    id: 'guessgame.remove',
    defaultMessage: 'Remove guess',
  });
  const closestLabel = intl.formatMessage({
    id: 'guessgame.closest',
    defaultMessage: 'Closest',
  });

  return (
    <div className="w-full flex flex-col gap-3 md:gap-4 min-h-0 flex-1">
      {/* Add Guess Form */}
      {!isRevealed && (
        <form onSubmit={handleSubmit} className="flex items-stretch gap-2 shrink-0">
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="number"
              step={step}
              min={minValue}
              max={maxValue}
              inputMode="decimal"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={placeholder}
              aria-label={placeholder}
              className="w-full h-12 md:h-14 pl-4 pr-10 rounded-2xl bg-surface border-2 border-border focus:border-primary outline-none text-lg md:text-2xl font-black text-text tabular-nums"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-base md:text-lg font-black text-text/40 pointer-events-none">
              {unit}
            </span>
          </div>

          <button
            type="submit"
            disabled={inputValue.trim() === ''}
            className="h-12 md:h-14 px-5 md:px-6 rounded-2xl bg-primary text-white font-black text-sm md:text-base uppercase tracking-wider flex items-center gap-2 hover:opacity-90 transition-opacity active:scale-95 disabled:opacity-40"
          >
            <Plus size={18} strokeWidth={3} aria-hidden="true" />
            <FormattedMessage id="guessgame.add" defaultMessage="Add" />
          </button>
        </form>
      )}

      {/* Sort Toggle Bar */}
      {guesses.length > 0 && (
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="inline-flex p-1 rounded-xl bg-surface-muted border border-border gap-1">
            <button
              type="button"
              onClick={() => onSortModeChange('order')}
              aria-pressed={sortMode === 'order'}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors ${
                sortMode === 'order'
                  ? 'bg-primary text-white'
                  : 'text-text/70 hover:text-text'
              }`}
            >
              <ListOrdered size={14} aria-hidden="true" />
              <FormattedMessage id="guessgame.sort.order" defaultMessage="Guess Order" />
            </button>
            <button
              type="button"
              onClick={() => onSortModeChange('value')}
              aria-pressed={sortMode === 'value'}
              className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors ${
                sortMode === 'value'
                  ? 'bg-primary text-white'
                  : 'text-text/70 hover:text-text'
              }`}
            >
              <ArrowDownUp size={14} aria-hidden="true" />
              <FormattedMessage id={valueSortLabelId} defaultMessage={valueSortDefault} />
            </button>
          </div>
        </div>
      )}

      {/* Guesses List */}
      <div
        ref={listContainerRef}
        className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1"
      >
        {sortedGuesses.length === 0 ? (
          <div className="h-full min-h-[120px] rounded-2xl border-2 border-dashed border-border bg-surface-muted/50 flex items-center justify-center p-4 text-center text-sm font-bold text-text/50">
            <FormattedMessage
              id="guessgame.empty"
              defaultMessage="Enter guesses above, then click Show Answer."
            />
          </div>
        ) : (
          <div
            data-testid="guess-list-grid"
            data-columns={columns}
            className={
              columns === 1
                ? 'grid grid-cols-1 gap-2 content-start'
                : 'grid grid-flow-col gap-2 content-start'
            }
            style={
              columns > 1
                ? {
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${rowsPerColumn}, auto)`,
                  }
                : undefined
            }
          >
            {sortedGuesses.map((entry) => {
              const isClosest = isRevealed && closestIds.has(entry.id);
              const diff = Math.abs(entry.value - targetValue);
              const isExact = isRevealed && diff < 1e-9;

              return (
                <div
                  key={entry.id}
                  data-closest={isClosest ? 'true' : 'false'}
                  className={`flex items-center justify-between gap-2 rounded-2xl border-2 transition-colors min-w-0 ${
                    isCompact ? 'px-3 py-2' : 'px-4 py-3'
                  } ${
                    isClosest
                      ? 'bg-success-bg border-success text-success'
                      : 'bg-surface border-border text-text'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isClosest && (
                      <span
                        className={`${
                          isCompact ? 'w-6 h-6 rounded-lg' : 'w-8 h-8 rounded-xl'
                        } bg-success text-white flex items-center justify-center shrink-0`}
                        aria-label={closestLabel}
                      >
                        <Trophy size={isCompact ? 13 : 16} aria-hidden="true" />
                      </span>
                    )}
                    <span
                      className={`font-black truncate ${
                        isCompact ? 'text-xs md:text-sm' : 'text-sm md:text-base'
                      }`}
                    >
                      <FormattedMessage
                        id="guessgame.guess_label"
                        defaultMessage="Guess {number}"
                        values={{ number: entry.order }}
                      />
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isRevealed && (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-black uppercase tracking-wider tabular-nums ${
                          isClosest
                            ? 'bg-success/15 text-success'
                            : 'bg-surface-muted text-text/60'
                        }`}
                      >
                        {isExact ? (
                          <FormattedMessage id="guessgame.exact" defaultMessage="Exact!" />
                        ) : (
                          `±${formatGuessValue(diff, unit, decimals)}`
                        )}
                      </span>
                    )}
                    <span
                      className={`font-black tabular-nums ${
                        isCompact ? 'text-lg md:text-xl' : 'text-xl md:text-2xl'
                      }`}
                    >
                      {formatGuessValue(entry.value, unit, decimals)}
                    </span>
                    {!isRevealed && (
                      <button
                        type="button"
                        onClick={() => onRemoveGuess(entry.id)}
                        aria-label={removeLabel}
                        className="p-1 rounded-lg text-text/40 hover:text-caution hover:bg-caution-bg transition-colors"
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Show Answer / New Round CTA */}
      <div className="shrink-0 pt-1">
        {!isRevealed ? (
          <button
            type="button"
            onClick={onShowAnswer}
            className="w-full py-3.5 md:py-4 rounded-2xl bg-primary text-white font-black text-base md:text-lg uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 transition-opacity active:scale-95"
          >
            <Eye size={20} aria-hidden="true" />
            <FormattedMessage id="guessgame.show_answer" defaultMessage="Show Answer" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onNewRound}
            className="w-full py-3.5 md:py-4 rounded-2xl bg-primary text-white font-black text-base md:text-lg uppercase tracking-wider flex items-center justify-center gap-2 hover:opacity-90 transition-opacity active:scale-95"
          >
            <RefreshCcw size={20} aria-hidden="true" />
            <FormattedMessage id={newRoundLabelId} defaultMessage={newRoundDefault} />
          </button>
        )}
      </div>
    </div>
  );
};
