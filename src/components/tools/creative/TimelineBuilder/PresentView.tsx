import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Eye, Pencil } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { TimelineEvent, TimelineStudyHide, getEventColorConfig } from './types';
import { formatEventDateRange } from './dateUtils';

interface PresentViewProps {
  sortedEvents: TimelineEvent[];
  studyHide: TimelineStudyHide;
  revealedIds: ReadonlySet<string>;
  onToggleReveal: (id: string) => void;
  onEditEvent: (event: TimelineEvent) => void;
  onPlayTick: () => void;
}

/**
 * Classroom spotlight view displaying one timeline event at a time with arrow-key navigation.
 */
export const PresentView: React.FC<PresentViewProps> = ({
  sortedEvents,
  studyHide,
  revealedIds,
  onToggleReveal,
  onEditEvent,
  onPlayTick,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const safeIndex =
    sortedEvents.length === 0 ? 0 : Math.min(currentIndex, sortedEvents.length - 1);

  useEffect(() => {
    if (sortedEvents.length <= 1) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        onPlayTick();
        setCurrentIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        onPlayTick();
        setCurrentIndex((prev) => Math.min(sortedEvents.length - 1, prev + 1));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sortedEvents.length, onPlayTick]);

  if (sortedEvents.length === 0) {
    return (
      <div className="flex-1 w-full flex items-center justify-center p-6">
        <p className="text-sm font-bold text-text/60">
          <FormattedMessage
            id="timeline.present.empty"
            defaultMessage="Add some events first to present your timeline."
          />
        </p>
      </div>
    );
  }

  const event = sortedEvents[safeIndex];
  const colorCfg = getEventColorConfig(event.color);
  const dateString = formatEventDateRange(event);
  const isRevealed = revealedIds.has(event.id);
  const hideDate = studyHide === 'dates' && !isRevealed;
  const hideText = studyHide === 'text' && !isRevealed;

  const goPrev = () => {
    onPlayTick();
    setCurrentIndex(Math.max(0, safeIndex - 1));
  };

  const goNext = () => {
    onPlayTick();
    setCurrentIndex(Math.min(sortedEvents.length - 1, safeIndex + 1));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLElement && e.target.closest('button')) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0 && safeIndex < sortedEvents.length - 1) goNext();
      else if (dx > 0 && safeIndex > 0) goPrev();
    }
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => { swipeStartRef.current = null; }}
      className="flex-1 w-full flex flex-col items-center justify-center gap-5 p-2 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-2xl h-[360px] sm:h-[420px] bg-surface border-2 border-border rounded-3xl overflow-hidden flex flex-col shrink-0">
        <div className="h-2.5 w-full shrink-0" style={{ backgroundColor: colorCfg.hex }} />

        <div className="flex-1 min-h-0 p-5 sm:p-8 flex flex-col items-center">
          <div className="w-full flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs font-black uppercase tracking-widest text-text/50 tabular-nums">
              {safeIndex + 1} / {sortedEvents.length}
            </span>
            <button
              type="button"
              onClick={() => onEditEvent(event)}
              className="p-2 rounded-xl bg-surface-muted border border-border text-text/60 hover:text-primary transition-colors"
              aria-label="Edit event"
            >
              <Pencil size={15} />
            </button>
          </div>

          <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-4 px-2">
            <div className="h-20 sm:h-24 flex items-center justify-center shrink-0">
              <span className="text-6xl sm:text-7xl select-none leading-none">{event.emoji}</span>
            </div>

            <div className="h-11 flex items-center justify-center shrink-0">
              {hideDate ? (
                <button
                  type="button"
                  onClick={() => onToggleReveal(event.id)}
                  className="px-5 py-2 rounded-full bg-surface-muted border-2 border-dashed border-border text-sm font-black uppercase tracking-wider text-text/70 hover:border-primary hover:text-primary flex items-center gap-2 transition-colors"
                >
                  <Eye size={16} />
                  <FormattedMessage id="timeline.tap_show" defaultMessage="Tap to show" />
                </button>
              ) : (
                <span
                  className={`px-4 py-1.5 rounded-full text-sm sm:text-base font-black uppercase tracking-wider ${colorCfg.badgeClass}`}
                >
                  {dateString}
                </span>
              )}
            </div>

            <div className="h-28 sm:h-32 w-full max-w-xl flex items-center justify-center overflow-y-auto custom-scrollbar">
              {hideText ? (
                <button
                  type="button"
                  onClick={() => onToggleReveal(event.id)}
                  className="px-6 py-3 rounded-2xl bg-surface-muted border-2 border-dashed border-border text-base font-black text-text/70 hover:border-primary hover:text-primary flex items-center gap-2 transition-colors"
                >
                  <Eye size={18} />
                  <FormattedMessage id="timeline.tap_show" defaultMessage="Tap to show" />
                </button>
              ) : (
                <p className="text-xl sm:text-2xl font-black text-text leading-snug text-center">
                  {event.text}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={goPrev}
          disabled={safeIndex === 0}
          className="px-4 py-2.5 rounded-2xl bg-surface border-2 border-border text-text font-black text-xs uppercase tracking-wider flex items-center gap-1.5 hover:border-primary/50 disabled:opacity-35 transition-all active:scale-95"
        >
          <ChevronLeft size={16} />
          <FormattedMessage id="timeline.present.prev" defaultMessage="Previous" />
        </button>

        <div className="hidden sm:flex items-center gap-1.5 flex-wrap justify-center max-w-xs">
          {sortedEvents.map((ev, idx) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                onPlayTick();
                setCurrentIndex(idx);
              }}
              aria-label={`Event ${idx + 1}`}
              className={`h-2.5 rounded-full transition-all ${
                idx === safeIndex ? 'w-6 bg-primary' : 'w-2.5 bg-border hover:bg-primary/50'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={safeIndex >= sortedEvents.length - 1}
          className="px-4 py-2.5 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 hover:opacity-90 disabled:opacity-35 transition-all active:scale-95"
        >
          <FormattedMessage id="timeline.present.next" defaultMessage="Next" />
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};
