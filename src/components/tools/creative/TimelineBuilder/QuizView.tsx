import React, { useState, useEffect, useCallback } from 'react';
import { ArrowUp, ArrowDown, Check, Shuffle, Trophy } from 'lucide-react';
import confetti from 'canvas-confetti';
import { FormattedMessage } from 'react-intl';
import { shuffle, audioEngine } from '@utils';
import { TimelineEvent, getEventColorConfig } from './types';
import { formatEventDateRange, getEventSortValue } from './dateUtils';

interface QuizViewProps {
  sortedEvents: TimelineEvent[];
  soundTheme: Parameters<typeof audioEngine.playTick>[0];
}

const createScrambledOrder = (events: TimelineEvent[]): TimelineEvent[] => {
  if (events.length < 2) return [...events];
  const candidate = shuffle(events);
  // Ensure it's not already completely sorted when >= 3 distinct sort keys exist
  const hasDistinctKeys =
    new Set(events.map((e) => getEventSortValue(e))).size >= 2;
  if (
    hasDistinctKeys &&
    candidate.every((ev, idx) => getEventSortValue(ev) === getEventSortValue(events[idx]))
  ) {
    return [...candidate.slice(1), candidate[0]];
  }
  return candidate;
};

/**
 * Put-in-Order classroom activity: students reorder scrambled events from earliest to latest
 * using tap-to-swap or Up/Down buttons, then check their sequence.
 */
export const QuizView: React.FC<QuizViewProps> = ({ sortedEvents, soundTheme }) => {
  const [order, setOrder] = useState<TimelineEvent[]>(() => createScrambledOrder(sortedEvents));
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  const eventSignature = sortedEvents.map((e) => e.id).join('|');

  useEffect(() => {
    setOrder(createScrambledOrder(sortedEvents));
    setSelectedIdx(null);
    setChecked(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventSignature]);

  const handleShuffle = useCallback(() => {
    audioEngine.playTick(soundTheme);
    setOrder(createScrambledOrder(sortedEvents));
    setSelectedIdx(null);
    setChecked(false);
  }, [sortedEvents, soundTheme]);

  if (sortedEvents.length < 3) {
    return (
      <div className="flex-1 w-full flex items-center justify-center p-6">
        <div className="bg-surface border-2 border-border rounded-3xl p-6 text-center max-w-sm">
          <p className="text-sm font-bold text-text/70">
            <FormattedMessage
              id="timeline.quiz.need_more"
              defaultMessage="Add at least 3 events to play the ordering quiz!"
            />
          </p>
        </div>
      </div>
    );
  }

  const slotStatus = order.map(
    (ev, idx) =>
      getEventSortValue(ev) === getEventSortValue(sortedEvents[idx])
  );
  const correctCount = slotStatus.filter(Boolean).length;
  const allCorrect = checked && correctCount === order.length;

  const swapPositions = (a: number, b: number) => {
    if (a === b || a < 0 || b < 0 || a >= order.length || b >= order.length) return;
    audioEngine.playTick(soundTheme);
    const next = [...order];
    [next[a], next[b]] = [next[b], next[a]];
    setOrder(next);
    setSelectedIdx(null);
    setChecked(false);
  };

  const handleCardTap = (idx: number) => {
    if (selectedIdx === null) {
      audioEngine.playTick(soundTheme);
      setSelectedIdx(idx);
      return;
    }
    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }
    swapPositions(selectedIdx, idx);
  };

  const handleCheckOrder = () => {
    setChecked(true);
    setSelectedIdx(null);
    const won = order.every(
      (ev, idx) => getEventSortValue(ev) === getEventSortValue(sortedEvents[idx])
    );
    if (won) {
      audioEngine.playSuccess(soundTheme);
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
    } else {
      audioEngine.playError(soundTheme);
    }
  };

  return (
    <div className="flex-1 w-full flex flex-col gap-3 min-h-0 overflow-hidden">
      {/* Quiz Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border-2 border-border rounded-2xl px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-2 text-xs font-bold text-text/80">
          {allCorrect ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-black">
              <Trophy size={16} />
              <FormattedMessage
                id="timeline.quiz.perfect"
                defaultMessage="All {total} in order!"
                values={{ total: order.length }}
              />
            </span>
          ) : checked ? (
            <span className="text-primary font-black">
              <FormattedMessage
                id="timeline.quiz.score"
                defaultMessage="{correct} of {total} in the right spot"
                values={{ correct: correctCount, total: order.length }}
              />
            </span>
          ) : (
            <span>
              <FormattedMessage
                id="timeline.quiz.prompt"
                defaultMessage="Put the events in order from earliest (1) to latest."
              />
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShuffle}
            className="px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-text/80 hover:text-primary text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            <Shuffle size={13} />
            <FormattedMessage id="timeline.quiz.shuffle" defaultMessage="Shuffle" />
          </button>
          <button
            type="button"
            onClick={handleCheckOrder}
            className="px-4 py-1.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all"
          >
            <Check size={14} strokeWidth={3} />
            <FormattedMessage id="timeline.quiz.check" defaultMessage="Check Order" />
          </button>
        </div>
      </div>

      {/* Sortable Cards List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pr-1">
        {order.map((ev, idx) => {
          const isSelected = selectedIdx === idx;
          const isRight = checked && slotStatus[idx];
          const isWrong = checked && !slotStatus[idx];
          const colorCfg = getEventColorConfig(ev.color);

          return (
            <div
              key={ev.id}
              onClick={() => handleCardTap(idx)}
              className={`flex items-center gap-3 p-3 rounded-2xl border-2 cursor-pointer transition-colors select-none ${
                isRight
                  ? 'bg-emerald-500/10 border-emerald-500'
                  : isWrong
                    ? 'bg-rose-500/10 border-rose-500'
                    : isSelected
                      ? 'bg-primary/10 border-primary'
                      : 'bg-surface border-border hover:border-primary/40'
              }`}
            >
              <span
                className="w-7 h-7 rounded-full text-xs font-black text-white flex items-center justify-center shrink-0 tabular-nums"
                style={{ backgroundColor: colorCfg.hex }}
              >
                {idx + 1}
              </span>

              <span className="text-2xl shrink-0 leading-none">{ev.emoji}</span>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-text line-clamp-3">{ev.text}</p>
                {allCorrect && (
                  <p className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                    {formatEventDateRange(ev)}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    swapPositions(idx, idx - 1);
                  }}
                  className="p-1.5 rounded-xl bg-surface-muted border border-border text-text/70 hover:text-primary disabled:opacity-30"
                  aria-label="Move up"
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  disabled={idx === order.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    swapPositions(idx, idx + 1);
                  }}
                  className="p-1.5 rounded-xl bg-surface-muted border border-border text-text/70 hover:text-primary disabled:opacity-30"
                  aria-label="Move down"
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
