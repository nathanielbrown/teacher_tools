import React from 'react';
import { Pencil, Trash2, Eye, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import {
  TimelineDateGroup,
  TimelineEvent,
  TimelineOrientation,
  TimelineRenderNode,
  TimelineStudyHide,
  getEventColorConfig,
} from './types';
import { formatEventDateRange } from './dateUtils';

interface TimelineCardProps {
  event: TimelineEvent;
  dateString: string;
  studyHide?: TimelineStudyHide;
  isRevealed?: boolean;
  compact?: boolean;
  embedded?: boolean;
  onToggleReveal?: (id: string) => void;
  onEdit: (event: TimelineEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
}

/**
 * Clean, theme-safe event card with category color bar, date/range badge, emoji,
 * description, and touch-friendly Edit/Delete buttons.
 */
export const TimelineCard: React.FC<TimelineCardProps> = ({
  event,
  dateString,
  studyHide = 'none',
  isRevealed = false,
  compact = false,
  embedded = false,
  onToggleReveal,
  onEdit,
  onDelete,
}) => {
  const colorCfg = getEventColorConfig(event.color);
  const hideDate = studyHide === 'dates' && !isRevealed;
  const hideText = studyHide === 'text' && !isRevealed;
  const isHiddenMode = hideDate || hideText;

  const handleCardClick = () => {
    if (isHiddenMode && onToggleReveal) {
      onToggleReveal(event.id);
      return;
    }
    onEdit(event);
  };

  return (
    <div
      onClick={handleCardClick}
      className={`bg-surface transition-colors text-left overflow-hidden cursor-pointer select-none flex flex-col ${
        embedded
          ? 'w-full flex-1 min-h-0'
          : `border-2 border-border hover:border-primary/50 rounded-2xl ${
              compact ? 'w-[205px]' : 'w-full'
            }`
      }`}
    >
      {/* Category color strip */}
      <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: colorCfg.hex }} />

      <div className={`p-2.5 flex flex-col gap-1.5 ${embedded ? 'flex-1 min-h-0' : ''}`}>
        <div className="flex items-center justify-between gap-1.5 shrink-0">
          {hideDate ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-surface-muted text-text/70 border border-border">
              <Eye size={10} />
              <FormattedMessage id="timeline.tap_reveal" defaultMessage="???" />
            </span>
          ) : (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider truncate ${colorCfg.badgeClass}`}
            >
              {dateString}
            </span>
          )}

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(event);
              }}
              className="min-w-[32px] min-h-[32px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 sm:p-1 rounded-lg text-text/45 hover:text-primary hover:bg-surface-muted transition-colors touch-manipulation"
              aria-label={`Edit ${event.text}`}
            >
              <Pencil size={12} strokeWidth={2.5} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(event.id, e);
              }}
              className="min-w-[32px] min-h-[32px] sm:min-w-0 sm:min-h-0 flex items-center justify-center p-1.5 sm:p-1 rounded-lg text-text/45 hover:text-rose-500 hover:bg-rose-500/10 transition-colors touch-manipulation"
              aria-label={`Delete ${event.text}`}
            >
              <Trash2 size={12} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <div
          className={`flex items-start gap-2 ${
            embedded ? 'flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5' : ''
          }`}
        >
          <span className="text-2xl leading-none shrink-0 pt-0.5 select-none">{event.emoji}</span>
          {hideText ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-surface-muted text-text/70 border border-border">
              <Eye size={12} />
              <FormattedMessage id="timeline.tap_show" defaultMessage="Tap to show" />
            </span>
          ) : (
            <p
              className={`text-xs font-bold text-text leading-snug select-text ${
                compact ? 'line-clamp-3' : ''
              }`}
            >
              {event.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

interface TimelineEventBubbleProps {
  node: TimelineRenderNode;
  percent: number;
  orientation: TimelineOrientation;
  singleSided?: boolean;
  hOffset: number;
  vOffset: number;
  studyHide: TimelineStudyHide;
  revealedIds: ReadonlySet<string>;
  onToggleReveal: (id: string) => void;
  onEdit: (event: TimelineEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
}

/**
 * Renders a proportional-mode event dot on the timeline axis along with its curved connector
 * stem and non-overlapping TimelineCard.
 */
export const TimelineEventBubble: React.FC<TimelineEventBubbleProps> = ({
  node,
  percent,
  orientation,
  singleSided = false,
  hOffset,
  vOffset,
  studyHide,
  revealedIds,
  onToggleReveal,
  onEdit,
  onDelete,
}) => {
  const { isEven } = node;
  const event = node.events[0];
  if (!event) return null;

  const colorCfg = getEventColorConfig(node.color);
  const vCardHeight = 104;
  const arrowCenterY = vCardHeight / 2;
  const stemLen = 24;
  const hCardWidth = 205;
  const halfWidth = hCardWidth / 2;

  return (
    <div
      className="absolute z-20 flex items-center justify-center pointer-events-none"
      style={
        orientation === 'horizontal'
          ? {
              left: `${percent}%`,
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: `${hCardWidth}px`,
              height: '0px',
            }
          : {
              top: `${percent}%`,
              left: singleSided ? '23px' : '50%',
              transform: 'translate(-50%, -50%)',
              height: `${vCardHeight}px`,
              width: '0px',
            }
      }
    >
      {orientation === 'vertical' ? (
        <div
          className="flex items-center justify-center relative w-full"
          style={{ minHeight: `${vCardHeight}px` }}
        >
          <button
            type="button"
            onClick={() => onEdit(event)}
            className="w-4 h-4 rounded-full border-2 border-surface transition-transform shrink-0 z-30 absolute pointer-events-auto hover:scale-125 active:scale-95 cursor-pointer"
            style={{
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              backgroundColor: colorCfg.hex,
            }}
            aria-label={`Edit ${event.text}`}
          />

          {isEven && !singleSided ? (
            <div
              className="absolute flex items-center pointer-events-auto"
              style={{
                top: '50%',
                transform: `translateY(calc(-50% + ${vOffset}px))`,
                height: `${vCardHeight}px`,
                right: '10px',
              }}
            >
              <div>
                <TimelineCard
                  event={event}
                  dateString={node.dateString}
                  studyHide={studyHide}
                  isRevealed={revealedIds.has(event.id)}
                  compact
                  onToggleReveal={onToggleReveal}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
              <svg className="overflow-visible pointer-events-none" width="32" height={vCardHeight}>
                <path
                  d={`M 0 ${arrowCenterY} C 16 ${arrowCenterY}, 16 ${arrowCenterY - vOffset}, 42 ${arrowCenterY - vOffset}`}
                  stroke={colorCfg.hex}
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
            </div>
          ) : (
            <div
              className="absolute flex items-center pointer-events-auto"
              style={{
                top: '50%',
                transform: `translateY(calc(-50% + ${vOffset}px))`,
                height: `${vCardHeight}px`,
                left: '10px',
              }}
            >
              <svg className="overflow-visible pointer-events-none" width="32" height={vCardHeight}>
                <path
                  d={`M -10 ${arrowCenterY - vOffset} C 12 ${arrowCenterY - vOffset}, 12 ${arrowCenterY}, 32 ${arrowCenterY}`}
                  stroke={colorCfg.hex}
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
              <div>
                <TimelineCard
                  event={event}
                  dateString={node.dateString}
                  studyHide={studyHide}
                  isRevealed={revealedIds.has(event.id)}
                  compact
                  onToggleReveal={onToggleReveal}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center relative w-full h-full">
          <button
            type="button"
            onClick={() => onEdit(event)}
            className="w-4 h-4 rounded-full border-2 border-surface transition-transform z-30 absolute pointer-events-auto hover:scale-125 active:scale-95 cursor-pointer"
            style={{
              left: '50%',
              top: '0',
              transform: 'translate(-50%, -50%)',
              backgroundColor: colorCfg.hex,
            }}
            aria-label={`Edit ${event.text}`}
          />

          {isEven ? (
            <div
              className="absolute flex flex-col items-center pointer-events-auto"
              style={{
                bottom: '4px',
                width: `${hCardWidth}px`,
                transform: `translateX(${hOffset}px)`,
              }}
            >
              <div>
                <TimelineCard
                  event={event}
                  dateString={node.dateString}
                  studyHide={studyHide}
                  isRevealed={revealedIds.has(event.id)}
                  compact
                  onToggleReveal={onToggleReveal}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
              <svg
                className="overflow-visible pointer-events-none"
                width={hCardWidth}
                height={stemLen}
              >
                <path
                  d={`M ${halfWidth} 0 C ${halfWidth} ${stemLen * 0.45}, ${halfWidth - hOffset} ${stemLen * 0.55}, ${halfWidth - hOffset} ${stemLen}`}
                  stroke={colorCfg.hex}
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
            </div>
          ) : (
            <div
              className="absolute flex flex-col items-center pointer-events-auto"
              style={{
                top: '4px',
                width: `${hCardWidth}px`,
                transform: `translateX(${hOffset}px)`,
              }}
            >
              <svg
                className="overflow-visible pointer-events-none"
                width={hCardWidth}
                height={stemLen}
              >
                <path
                  d={`M ${halfWidth - hOffset} 0 C ${halfWidth - hOffset} ${stemLen * 0.45}, ${halfWidth} ${stemLen * 0.55}, ${halfWidth} ${stemLen}`}
                  stroke={colorCfg.hex}
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
              <div>
                <TimelineCard
                  event={event}
                  dateString={node.dateString}
                  studyHide={studyHide}
                  isRevealed={revealedIds.has(event.id)}
                  compact
                  onToggleReveal={onToggleReveal}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface CollapsedDateChipProps {
  group: TimelineDateGroup;
  isSelected: boolean;
  studyHide: TimelineStudyHide;
  revealedIds: ReadonlySet<string>;
  onSelect: () => void;
}

/**
 * Compact date pill shown in Collapsed mode displaying the date and event count.
 */
export const CollapsedDateChip: React.FC<CollapsedDateChipProps> = ({
  group,
  isSelected,
  studyHide,
  revealedIds,
  onSelect,
}) => {
  const anyRevealed = group.events.some((ev) => revealedIds.has(ev.id));
  const hideDate = studyHide === 'dates' && !isSelected && !anyRevealed;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-expanded={isSelected}
      className={`w-[116px] sm:w-[132px] h-[58px] px-2.5 py-2 justify-center rounded-2xl border-2 transition-colors bg-surface cursor-pointer select-none flex flex-col items-center gap-1 active:scale-95 shrink-0 ${
        isSelected
          ? 'border-primary bg-primary/10'
          : 'border-border hover:border-primary/50'
      }`}
    >
      {hideDate ? (
        <span className="inline-flex items-center gap-1 text-xs font-black text-text/70">
          <Eye size={11} />
          <FormattedMessage id="timeline.tap_reveal" defaultMessage="???" />
        </span>
      ) : (
        <span className="text-xs font-black text-text truncate max-w-full leading-tight">
          {group.label}
        </span>
      )}

      <div className="flex items-center gap-1.5">
        <span className="flex items-center gap-0.5 shrink-0">
          {group.colors.slice(0, 3).map((c) => (
            <span
              key={c}
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: getEventColorConfig(c).hex }}
            />
          ))}
        </span>
        <span className="text-[10px] font-bold text-text/65 whitespace-nowrap">
          <FormattedMessage
            id="timeline.collapsed.event_count"
            defaultMessage="{count, plural, one {# event} other {# events}}"
            values={{ count: group.events.length }}
          />
        </span>
      </div>
    </button>
  );
};

interface CollapsedDateCardDeckProps {
  group: TimelineDateGroup;
  currentIndex: number;
  studyHide: TimelineStudyHide;
  revealedIds: ReadonlySet<string>;
  stemAlign?: 'center' | 'left' | 'right';
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onToggleReveal: (id: string) => void;
  onEdit: (event: TimelineEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
}

/**
 * Fixed-size floating card or navigable collection of cards displayed directly above a clicked date chip.
 */
export const CollapsedDateCardDeck: React.FC<CollapsedDateCardDeckProps> = ({
  group,
  currentIndex,
  studyHide,
  revealedIds,
  stemAlign = 'center',
  onIndexChange,
  onClose,
  onToggleReveal,
  onEdit,
  onDelete,
}) => {
  if (group.events.length === 0) return null;
  const safeIndex = Math.max(0, Math.min(currentIndex, group.events.length - 1));
  const activeEvent = group.events[safeIndex];
  const hasMultiple = group.events.length > 1;
  const dateString = formatEventDateRange(activeEvent);

  const alignClass =
    stemAlign === 'left'
      ? 'items-start'
      : stemAlign === 'right'
        ? 'items-end'
        : 'items-center';
  const stemMarginClass =
    stemAlign === 'left'
      ? 'ml-14'
      : stemAlign === 'right'
        ? 'mr-14'
        : 'mx-auto';

  return (
    <div
      className={`flex flex-col ${alignClass} pointer-events-auto`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-[260px] sm:w-[280px] h-[216px] bg-surface border-2 border-primary rounded-2xl overflow-hidden flex flex-col shrink-0">
        {/* Fixed-height header strip */}
        <div className="h-9 px-2.5 bg-surface-muted border-b border-border flex items-center justify-between gap-1.5 shrink-0">
          {hasMultiple ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onIndexChange(Math.max(0, safeIndex - 1))}
                disabled={safeIndex === 0}
                className="p-1 rounded-lg bg-surface border border-border text-text/75 hover:text-primary disabled:opacity-35 transition-colors"
                aria-label="Previous event on date"
              >
                <ChevronLeft size={13} strokeWidth={2.5} />
              </button>
              <span className="text-[11px] font-black text-text tabular-nums px-1.5">
                {safeIndex + 1} / {group.events.length}
              </span>
              <button
                type="button"
                onClick={() => onIndexChange(Math.min(group.events.length - 1, safeIndex + 1))}
                disabled={safeIndex >= group.events.length - 1}
                className="p-1 rounded-lg bg-surface border border-border text-text/75 hover:text-primary disabled:opacity-35 transition-colors"
                aria-label="Next event on date"
              >
                <ChevronRight size={13} strokeWidth={2.5} />
              </button>
            </div>
          ) : (
            <span className="text-[10px] font-black uppercase tracking-wider text-text/60 truncate px-1">
              {group.label}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-text/50 hover:text-rose-500 hover:bg-surface transition-colors"
            aria-label="Close"
          >
            <X size={14} strokeWidth={2.5} />
          </button>
        </div>

        {/* Active Card filling fixed remaining space */}
        <TimelineCard
          event={activeEvent}
          dateString={dateString}
          studyHide={studyHide}
          isRevealed={revealedIds.has(activeEvent.id)}
          embedded
          onToggleReveal={onToggleReveal}
          onEdit={onEdit}
          onDelete={onDelete}
        />

        {/* Fixed-height bottom strip so single and multi-event cards never change size */}
        <div className="h-7 px-2.5 bg-surface-muted/60 border-t border-border flex items-center justify-center gap-1.5 shrink-0">
          {hasMultiple ? (
            group.events.map((ev, idx) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onIndexChange(idx)}
                aria-label={`Select event ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIndex ? 'w-5 bg-primary' : 'w-2 bg-border hover:bg-primary/50'
                }`}
              />
            ))
          ) : (
            <span className="w-2 h-2 rounded-full bg-primary/40" />
          )}
        </div>
      </div>

      {/* Constant-height underside placeholder / stacked deck effect */}
      <div
        className={`w-[228px] sm:w-[248px] h-1.5 bg-surface-muted border-x-2 border-b-2 border-border rounded-b-xl shrink-0 ${
          stemAlign === 'center' ? '' : stemAlign === 'left' ? 'ml-4' : 'mr-4'
        } ${hasMultiple ? 'opacity-100' : 'invisible'}`}
      />

      {/* Stem pointing down to the clicked date chip */}
      <div className={`w-0.5 h-3 bg-primary shrink-0 ${stemMarginClass}`} />
    </div>
  );
};
