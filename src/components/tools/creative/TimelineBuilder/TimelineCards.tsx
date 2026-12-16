import React from 'react';
import { Trash2 } from 'lucide-react';
import {
  MONTH_NAMES,
  TimelineEvent,
  TimelineOrientation,
  TimelineRenderNode,
  TimelineZoom,
} from './types';
import { formatCompactYear, getCappedIncrements, sortEventsInYear } from './dateUtils';

interface TimelineCardProps {
  events: TimelineEvent[];
  dateString: string;
  zoom: TimelineZoom;
  onEdit: (event: TimelineEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
}

/**
 * Displays a timeline event card (grouped emoji+year when zoomed out, full description when zoomed in).
 */
export const TimelineCard: React.FC<TimelineCardProps> = ({
  events,
  dateString,
  zoom,
  onEdit,
  onDelete,
}) => {
  const isZoomedOut = zoom === 'out';
  const firstEvent = events[0];
  if (!firstEvent) return null;

  const displayYear =
    Math.abs(firstEvent.year).toString().replace(/,/g, '') + (firstEvent.year < 0 ? ' BCE' : '');

  return (
    <div
      onClick={() => !isZoomedOut && onEdit(firstEvent)}
      className={`bg-surface border-4 border-slate-900 transition-all duration-200 text-left font-['Outfit'] flex flex-col justify-start group select-none relative rounded-2xl ${
        isZoomedOut
          ? 'min-w-[72px] max-w-[150px] p-1.5 gap-1.5'
          : 'p-1 min-w-[150px] max-w-[220px] justify-between cursor-pointer'
      }`}
    >
      {isZoomedOut ? (
        <div className="w-full flex flex-col items-center gap-1 font-bold">
          <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest leading-none border-b-2 border-indigo-100 pb-0.5 w-full text-center select-none">
            {displayYear}
          </span>
          <div className="w-full flex flex-col gap-1 pointer-events-auto">
            {sortEventsInYear(events).map((ev) => {
              const suffix = ev.month ? MONTH_NAMES[ev.month - 1] : '';

              return (
                <div
                  key={ev.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(ev);
                  }}
                  className="flex items-center justify-between gap-1 p-1 hover:bg-slate-50 border border-transparent hover:border-slate-200 rounded-lg cursor-pointer w-full text-[9px] relative group/item"
                >
                  <div className="flex items-center gap-1 truncate">
                    <span className="text-xs select-none shrink-0 leading-none">{ev.emoji}</span>
                    {suffix && (
                      <span className="text-slate-500 font-medium truncate leading-none">
                        {suffix}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(ev.id, e);
                    }}
                    className="p-0.5 hover:bg-rose-50 text-slate-300 hover:text-rose-600 rounded transition-colors group-hover/item:opacity-100 opacity-0 shrink-0"
                    aria-label="Delete event"
                  >
                    <Trash2 size={9} strokeWidth={3} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="w-full">
          <div className="flex justify-between items-center gap-2 mb-1 shrink-0">
            <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest leading-none truncate">
              {dateString}
            </span>
            <button
              onClick={(e) => onDelete(firstEvent.id, e)}
              className="p-1 hover:bg-rose-50 text-slate-300 hover:text-rose-600 rounded-lg transition-colors scale-90 group-hover:opacity-100 opacity-0 absolute top-1 right-1 z-20"
              aria-label="Delete event"
            >
              <Trash2 size={12} strokeWidth={3} />
            </button>
          </div>

          <div className="flex items-center gap-2 mt-1">
            <span className="text-2xl shrink-0 select-none leading-none">{firstEvent.emoji}</span>
            {zoom === 'in' ? (
              <p className="text-xs text-text font-bold leading-snug line-clamp-3 ml-1 select-text">
                {firstEvent.text}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

interface TimelineEventBubbleProps {
  node: TimelineRenderNode;
  percent: number;
  orientation: TimelineOrientation;
  zoom: TimelineZoom;
  hOffset: number;
  vOffset: number;
  onEdit: (event: TimelineEvent) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
}

/**
 * Renders an event node dot on the timeline axis along with its card bubble and precision connector arrow.
 */
export const TimelineEventBubble: React.FC<TimelineEventBubbleProps> = ({
  node,
  percent,
  orientation,
  zoom,
  hOffset,
  vOffset,
  onEdit,
  onDelete,
}) => {
  const { isEven } = node;
  const firstEvent = node.events[0];
  if (!firstEvent) return null;

  const vCardHeight = zoom === 'out' ? 40 + node.events.length * 25 : 110;
  const arrowCenterY = vCardHeight / 2;
  const dynamicLineHeight = 24;
  const horizontalCardWidth = zoom === 'out' ? 80 : 220;
  const halfWidth = horizontalCardWidth / 2;

  return (
    <div
      className="absolute z-20 flex items-center justify-center pointer-events-none"
      style={
        orientation === 'horizontal'
          ? {
              left: `${percent}%`,
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: `${horizontalCardWidth}px`,
              height: '0px',
            }
          : {
              top: `${percent}%`,
              left: '50%',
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
            onClick={() => onEdit(firstEvent)}
            className="w-4 h-4 rounded-full bg-lime-500 border-2 border-white hover:bg-lime-600 transition-colors shrink-0 z-30 absolute pointer-events-auto active:scale-95 cursor-pointer"
            style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
            aria-label={`Edit ${firstEvent.text}`}
          />

          {isEven ? (
            <div
              className="absolute flex items-center pointer-events-auto"
              style={{
                top: '50%',
                transform: `translateY(calc(-50% + ${vOffset}px))`,
                height: `${vCardHeight}px`,
                right: '12px',
              }}
            >
              <div>
                <TimelineCard
                  events={node.events}
                  dateString={node.dateString}
                  zoom={zoom}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
              <svg className="overflow-visible pointer-events-none" width="36" height={vCardHeight}>
                <path
                  d={`M 0 ${arrowCenterY} C 18 ${arrowCenterY}, 18 ${arrowCenterY - vOffset}, 48 ${arrowCenterY - vOffset}`}
                  stroke="#84cc16"
                  strokeWidth="2"
                  fill="none"
                />
                <polygon
                  points={`40,${arrowCenterY - 4 - vOffset} 40,${arrowCenterY + 4 - vOffset} 48,${arrowCenterY - vOffset}`}
                  fill="#84cc16"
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
                left: '12px',
              }}
            >
              <svg className="overflow-visible pointer-events-none" width="36" height={vCardHeight}>
                <polygon
                  points={`-4,${arrowCenterY - 4 - vOffset} -4,${arrowCenterY + 4 - vOffset} -12,${arrowCenterY - vOffset}`}
                  fill="#84cc16"
                />
                <path
                  d={`M -12 ${arrowCenterY - vOffset} C 12 ${arrowCenterY - vOffset}, 12 ${arrowCenterY}, 36 ${arrowCenterY}`}
                  stroke="#84cc16"
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
              <div>
                <TimelineCard
                  events={node.events}
                  dateString={node.dateString}
                  zoom={zoom}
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
            onClick={() => onEdit(firstEvent)}
            className="w-4 h-4 rounded-full bg-lime-500 border-2 border-white hover:bg-lime-600 transition-colors z-30 absolute pointer-events-auto active:scale-95 cursor-pointer"
            style={{ left: '50%', top: '0', transform: 'translate(-50%, -50%)' }}
            aria-label={`Edit ${firstEvent.text}`}
          />

          {isEven ? (
            <div
              className="absolute flex flex-col items-center pointer-events-auto"
              style={{
                bottom: '0px',
                width: `${horizontalCardWidth}px`,
                transform: `translateX(${hOffset}px)`,
              }}
            >
              <div>
                <TimelineCard
                  events={node.events}
                  dateString={node.dateString}
                  zoom={zoom}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              </div>
              <svg
                className="overflow-visible pointer-events-none"
                width={horizontalCardWidth}
                height={dynamicLineHeight + 8}
              >
                <path
                  d={`M ${halfWidth} 0 C ${halfWidth} ${dynamicLineHeight * 0.4}, ${halfWidth - hOffset} ${dynamicLineHeight * 0.6}, ${halfWidth - hOffset} ${dynamicLineHeight}`}
                  stroke="#84cc16"
                  strokeWidth="2"
                  fill="none"
                />
                <polygon
                  points={`${halfWidth - hOffset - 5},${dynamicLineHeight} ${halfWidth - hOffset + 5},${dynamicLineHeight} ${halfWidth - hOffset},${dynamicLineHeight + 8}`}
                  fill="#84cc16"
                />
              </svg>
            </div>
          ) : (
            <div
              className="absolute flex flex-col items-center pointer-events-auto"
              style={{
                top: '0px',
                width: `${horizontalCardWidth}px`,
                transform: `translateX(${hOffset}px)`,
              }}
            >
              <svg
                className="overflow-visible pointer-events-none"
                width={horizontalCardWidth}
                height={dynamicLineHeight + 8}
              >
                <polygon
                  points={`${halfWidth - hOffset - 5},8 ${halfWidth - hOffset + 5},8 ${halfWidth - hOffset},0`}
                  fill="#84cc16"
                />
                <path
                  d={`M ${halfWidth - hOffset} 8 C ${halfWidth - hOffset} ${8 + dynamicLineHeight * 0.4}, ${halfWidth} ${8 + dynamicLineHeight * 0.6}, ${halfWidth} ${dynamicLineHeight + 8}`}
                  stroke="#84cc16"
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
              <div>
                <TimelineCard
                  events={node.events}
                  dateString={node.dateString}
                  zoom={zoom}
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

interface TimelineGapProps {
  y1: number;
  y2: number;
  step: number;
  orientation: TimelineOrientation;
}

/**
 * Draws continuous connecting lines and year guide ticks between two years.
 */
export const TimelineGap: React.FC<TimelineGapProps> = ({ y1, y2, step, orientation }) => {
  const ticks = getCappedIncrements(y1, y2, step);

  if (orientation === 'horizontal') {
    return (
      <div className="flex items-center justify-around relative min-w-[120px] h-20 px-4 shrink-0 select-none flex-1">
        <div className="absolute left-0 right-0 h-2 bg-indigo-200 z-0" />
        {ticks.map((tick) => (
          <div key={tick} className="flex flex-col items-center relative z-10 w-0">
            <div className="w-0.5 h-3.5 bg-indigo-400 rounded-full" />
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight mt-1 absolute top-3 whitespace-nowrap">
              {formatCompactYear(tick)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-around relative w-20 min-h-[90px] py-4 shrink-0 select-none flex-1">
      <div className="absolute top-0 bottom-0 w-2 bg-indigo-200 z-0" />
      {ticks.map((tick) => (
        <div key={tick} className="flex items-center relative z-10 h-0 w-full justify-center">
          <div className="w-3.5 h-0.5 bg-indigo-400 rounded-full" />
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight ml-2 absolute left-12 whitespace-nowrap">
            {formatCompactYear(tick)}
          </span>
        </div>
      ))}
    </div>
  );
};
