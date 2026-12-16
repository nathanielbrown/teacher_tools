import React from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import {
  TimelineEvent,
  TimelineOrientation,
  TimelineRenderNode,
  TimelineScale,
  TimelineZoom,
} from './types';
import { formatCompactYear, formatTickLabel } from './dateUtils';
import { TimelineEventBubble } from './TimelineCards';

interface TimelineAxisProps {
  eventsCount: number;
  orientation: TimelineOrientation;
  zoom: TimelineZoom;
  isZoomedIn: boolean;
  eventsBefore: number;
  eventsAfter: number;
  ticks: number[];
  scale: TimelineScale;
  renderNodes: TimelineRenderNode[];
  hOffsets: number[];
  vOffsets: number[];
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  timelineRef: React.RefObject<HTMLDivElement | null>;
  verticalContainerRef: React.RefObject<HTMLDivElement | null>;
  getPositionPercent: (val: number) => number;
  onScrollTimeline: (dir: 'left' | 'right' | 'up' | 'down') => void;
  onOpenAddForm: () => void;
  onOpenSingleAddForm: () => void;
  onEditEvent: (event: TimelineEvent) => void;
  onDeleteEvent: (id: string, e: React.MouseEvent) => void;
}

export const TimelineAxis: React.FC<TimelineAxisProps> = ({
  eventsCount,
  orientation,
  zoom,
  isZoomedIn,
  eventsBefore,
  eventsAfter,
  ticks,
  scale,
  renderNodes,
  hOffsets,
  vOffsets,
  scrollContainerRef,
  timelineRef,
  verticalContainerRef,
  getPositionPercent,
  onScrollTimeline,
  onOpenAddForm,
  onOpenSingleAddForm,
  onEditEvent,
  onDeleteEvent,
}) => (
  <div className="flex-1 w-full relative min-h-[300px] flex justify-center items-center overflow-hidden">
    {isZoomedIn && eventsCount > 0 && (
      orientation === 'horizontal' ? (
        <>
          <div className="absolute left-4 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1">
            <button
              onClick={() => onScrollTimeline('left')}
              className="w-12 h-12 bg-surface border-4 border-border text-indigo-600 hover:border-indigo-400 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-90"
              aria-label="Previous events"
            >
              <ChevronLeft size={24} strokeWidth={4} />
            </button>
            <span className="text-[10px] font-black text-indigo-600 bg-surface border-2 border-indigo-100 px-2 py-0.5 rounded-full leading-none select-none">
              {eventsBefore} left
            </span>
          </div>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1">
            <button
              onClick={() => onScrollTimeline('right')}
              className="w-12 h-12 bg-surface border-4 border-border text-indigo-600 hover:border-indigo-400 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-90"
              aria-label="Next events"
            >
              <ChevronRight size={24} strokeWidth={4} />
            </button>
            <span className="text-[10px] font-black text-indigo-600 bg-surface border-2 border-indigo-100 px-2 py-0.5 rounded-full leading-none select-none">
              {eventsAfter} right
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1">
            <button
              onClick={() => onScrollTimeline('up')}
              className="w-12 h-12 bg-surface border-4 border-border text-indigo-600 hover:border-indigo-400 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-90"
              aria-label="Earlier events"
            >
              <ChevronUp size={24} strokeWidth={4} />
            </button>
            <span className="text-[10px] font-black text-indigo-600 bg-surface border-2 border-indigo-100 px-2 py-0.5 rounded-full leading-none select-none">
              {eventsBefore} above
            </span>
          </div>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1">
            <button
              onClick={() => onScrollTimeline('down')}
              className="w-12 h-12 bg-surface border-4 border-border text-indigo-600 hover:border-indigo-400 rounded-full flex items-center justify-center transition-transform hover:scale-105 active:scale-90"
              aria-label="Later events"
            >
              <ChevronDown size={24} strokeWidth={4} />
            </button>
            <span className="text-[10px] font-black text-indigo-600 bg-surface border-2 border-indigo-100 px-2 py-0.5 rounded-full leading-none select-none">
              {eventsAfter} below
            </span>
          </div>
        </>
      )
    )}

    {eventsCount === 0 ? (
      <div className="text-center p-8 bg-background rounded-[2.5rem] border-4 border-dashed border-border max-w-md italic flex flex-col items-center">
        <div className="text-5xl mb-4 select-none">⏳</div>
        <p className="text-sm text-text/60 font-bold leading-normal mb-6">
          <FormattedMessage
            id="timeline.empty_state"
            defaultMessage="Your timeline is empty! Click the 'Add Event' button above to add your first event."
          />
        </p>
        <button
          onClick={onOpenAddForm}
          className="px-6 py-3 bg-indigo-600 border-4 border-indigo-400 text-white rounded-2xl flex items-center gap-2 text-xs font-black uppercase tracking-wider hover:scale-105 active:scale-95"
        >
          <Plus size={16} strokeWidth={4} />
          <FormattedMessage id="timeline.add_event" defaultMessage="Add Event" />
        </button>
      </div>
    ) : (
      <div
        ref={scrollContainerRef}
        className="w-full h-full overflow-auto no-scrollbar relative p-4 flex items-center"
      >
        <div
          ref={timelineRef}
          className={`relative bg-background rounded-[3rem] border-4 border-white p-8 md:p-12 flex justify-center ${
            orientation === 'horizontal'
              ? 'flex-row items-center h-full min-h-[450px] w-full'
              : 'flex-col items-center min-h-[100%] w-full py-16'
          }`}
        >
          {orientation === 'horizontal' ? (
            <div className="absolute left-16 right-16 h-1.5 bg-slate-900 z-0 top-1/2 -translate-y-1/2 flex items-center justify-between pointer-events-none">
              <div className="w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-r-[12px] border-r-slate-900 -ml-3" />
              <div className="w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-l-[12px] border-l-slate-900 -mr-3" />
            </div>
          ) : (
            <div className="absolute top-16 bottom-16 w-1.5 bg-slate-900 z-0 left-1/2 -translate-x-1/2 flex flex-col items-center justify-between pointer-events-none">
              <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-b-[12px] border-b-slate-900 -mt-3" />
              <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[12px] border-t-slate-900 -mb-3" />
            </div>
          )}

          <div
            className={`flex relative z-10 w-full h-full justify-center items-center ${
              orientation === 'horizontal' ? 'flex-row min-h-[400px]' : 'flex-col'
            }`}
          >
            <button
              onClick={onOpenSingleAddForm}
              className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-indigo-500 bg-surface font-black text-indigo-600 text-lg z-20 shrink-0 select-none hover:bg-indigo-50 active:scale-90 transition-transform cursor-pointer"
              aria-label="Add event at start"
            >
              +
            </button>

            <div
              ref={verticalContainerRef}
              className={`relative flex-1 ${
                orientation === 'horizontal'
                  ? 'w-full h-full min-w-[700px] flex items-center mx-4'
                  : 'h-full w-full min-h-[700px] flex justify-center my-4'
              }`}
            >
              {/* Proportional Guide Ticks */}
              {ticks.map((tick) => {
                const percent = getPositionPercent(tick);
                const label =
                  zoom === 'in'
                    ? formatTickLabel(tick, scale)
                    : formatCompactYear(tick);

                return (
                  <div
                    key={tick}
                    className="absolute z-10 select-none pointer-events-none flex items-center justify-center"
                    style={
                      orientation === 'horizontal'
                        ? {
                            left: `${percent}%`,
                            transform: 'translateX(-50%)',
                            height: '100%',
                          }
                        : {
                            top: `${percent}%`,
                            transform: 'translateY(-50%)',
                            width: '100%',
                          }
                    }
                  >
                    {orientation === 'horizontal' ? (
                      <div className="flex flex-col items-center">
                        <div className="w-1.5 h-7 bg-sky-500 rounded-sm" />
                        <span className="text-[11px] font-black text-text uppercase tracking-tight mt-1 whitespace-nowrap">
                          {label}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <div className="w-7 h-1.5 bg-sky-500 rounded-sm" />
                        <span className="text-[11px] font-black text-text uppercase tracking-tight ml-2 whitespace-nowrap">
                          {label}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Proportional Events */}
              {renderNodes.map((node, index) => (
                <TimelineEventBubble
                  key={node.id}
                  node={node}
                  percent={getPositionPercent(node.linearVal)}
                  orientation={orientation}
                  zoom={zoom}
                  hOffset={orientation === 'horizontal' ? hOffsets[index] : 0}
                  vOffset={orientation === 'vertical' ? vOffsets[index] : 0}
                  onEdit={onEditEvent}
                  onDelete={onDeleteEvent}
                />
              ))}
            </div>

            <button
              onClick={onOpenSingleAddForm}
              className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-indigo-500 bg-surface font-black text-indigo-600 text-lg z-20 shrink-0 select-none hover:bg-indigo-50 active:scale-90 transition-transform cursor-pointer"
              aria-label="Add event at end"
            >
              +
            </button>
          </div>
        </div>
      </div>
    )}
  </div>
);
