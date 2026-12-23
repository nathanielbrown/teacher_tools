import React, { useRef, useState } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  FileSpreadsheet,
  Sparkles,
} from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import {
  TimelineDateGroup,
  TimelineEvent,
  TimelineOrientation,
  TimelineRenderNode,
  TimelineScale,
  TimelineSpacing,
  TimelineStudyHide,
  getEventColorConfig,
} from './types';
import { formatCompactYear, formatEventDateRange, formatTickLabel } from './dateUtils';
import {
  CollapsedDateCardDeck,
  CollapsedDateChip,
  TimelineCard,
  TimelineEventBubble,
} from './TimelineCards';

export type ProportionalZoomLevel = 1 | 2 | 4 | 8;

interface TimelineAxisProps {
  title: string;
  sortedEvents: TimelineEvent[];
  dateGroups: TimelineDateGroup[];
  spacing: TimelineSpacing;
  isCollapsed: boolean;
  orientation: TimelineOrientation;
  isCompactScreen: boolean;
  studyHide: TimelineStudyHide;
  revealedIds: ReadonlySet<string>;
  proportionalZoom: ProportionalZoomLevel;
  spanLabel: string;
  ticks: number[];
  scale: TimelineScale;
  renderNodes: TimelineRenderNode[];
  hOffsets: number[];
  vOffsets: number[];
  collapsedHOffsets: number[];
  collapsedVOffsets: number[];
  trackLengthPx: number;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  timelineRef: React.RefObject<HTMLDivElement | null>;
  proportionalTrackRef: React.RefObject<HTMLDivElement | null>;
  getPositionPercent: (val: number) => number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggleReveal: (id: string) => void;
  onOpenAddModal: () => void;
  onOpenCsv: () => void;
  onLoadDefault: () => void;
  onEditEvent: (event: TimelineEvent) => void;
  onDeleteEvent: (id: string, e: React.MouseEvent) => void;
  onPlayTick: () => void;
}

/**
 * Main timeline board supporting Evenly Spaced, Proportional, and Collapsed date-summary
 * layouts in horizontal and vertical orientations, plus full-board PNG capture.
 */
export const TimelineAxis: React.FC<TimelineAxisProps> = ({
  title,
  sortedEvents,
  dateGroups,
  spacing,
  isCollapsed,
  orientation,
  isCompactScreen,
  studyHide,
  revealedIds,
  proportionalZoom,
  spanLabel,
  ticks,
  scale,
  renderNodes,
  hOffsets,
  vOffsets,
  collapsedHOffsets,
  collapsedVOffsets,
  trackLengthPx,
  scrollContainerRef,
  timelineRef,
  proportionalTrackRef,
  getPositionPercent,
  onZoomIn,
  onZoomOut,
  onToggleReveal,
  onOpenAddModal,
  onOpenCsv,
  onLoadDefault,
  onEditEvent,
  onDeleteEvent,
  onPlayTick,
}) => {
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [selectedCardIndex, setSelectedCardIndex] = useState<number>(0);
  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);

  const handleScrollPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (spacing !== 'proportional' || e.pointerType !== 'touch') return;
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouchesRef.current.size === 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      pinchStartDistRef.current = Math.max(
        10,
        Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
      );
    }
  };

  const handleScrollPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (spacing !== 'proportional' || e.pointerType !== 'touch') return;
    if (!activeTouchesRef.current.has(e.pointerId)) return;
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchStartDistRef.current !== null && activeTouchesRef.current.size >= 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const ratio = dist / pinchStartDistRef.current;
      if (ratio >= 1.35) {
        onZoomIn();
        pinchStartDistRef.current = dist;
      } else if (ratio <= 0.74) {
        onZoomOut();
        pinchStartDistRef.current = dist;
      }
    }
  };

  const handleScrollPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activeTouchesRef.current.delete(e.pointerId);
    if (activeTouchesRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
  };

  const activeGroupKey =
    selectedGroupKey && dateGroups.some((g) => g.key === selectedGroupKey)
      ? selectedGroupKey
      : null;

  const handleSelectGroup = (key: string) => {
    onPlayTick();
    if (activeGroupKey === key) {
      setSelectedGroupKey(null);
    } else {
      setSelectedGroupKey(key);
      setSelectedCardIndex(0);
    }
  };

  const scrollByAmount = (delta: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (orientation === 'horizontal') {
      el.scrollBy({ left: delta, behavior: 'smooth' });
    } else {
      el.scrollBy({ top: delta, behavior: 'smooth' });
    }
  };

  if (sortedEvents.length === 0) {
    return (
      <div className="flex-1 w-full flex items-center justify-center p-4">
        <div className="text-center p-8 bg-surface rounded-3xl border-2 border-dashed border-border max-w-md flex flex-col items-center gap-4">
          <div className="text-5xl select-none">⏳</div>
          <p className="text-sm text-text/70 font-bold leading-relaxed">
            <FormattedMessage
              id="timeline.empty_state"
              defaultMessage="Your timeline is empty! Add your first event or open the CSV editor."
            />
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="px-5 py-2.5 bg-primary text-white rounded-2xl flex items-center gap-2 text-xs font-black uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all"
            >
              <Plus size={16} strokeWidth={3} />
              <FormattedMessage id="timeline.add_event" defaultMessage="Add Event" />
            </button>
            <button
              type="button"
              onClick={onOpenCsv}
              className="px-4 py-2.5 bg-surface-muted border border-border text-text rounded-2xl flex items-center gap-1.5 text-xs font-black uppercase tracking-wider hover:border-primary/40 active:scale-95 transition-all"
            >
              <FileSpreadsheet size={15} />
              <FormattedMessage id="timeline.tab.csv" defaultMessage="CSV" />
            </button>
            <button
              type="button"
              onClick={onLoadDefault}
              className="px-4 py-2.5 bg-surface-muted border border-border text-text/70 rounded-2xl flex items-center gap-1.5 text-xs font-black uppercase tracking-wider hover:text-primary active:scale-95 transition-all"
            >
              <Sparkles size={15} />
              <FormattedMessage id="timeline.load_sample" defaultMessage="Sample" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 w-full relative min-h-[260px] flex flex-col overflow-hidden rounded-3xl bg-background border-2 border-border">
      {/* Proportional zoom & span controls */}
      {spacing === 'proportional' && (
        <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 bg-surface/95 border border-border rounded-2xl px-2.5 py-1.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-text/60 px-1">
            {spanLabel}
          </span>
          <div className="h-3.5 w-px bg-border" />
          <button
            type="button"
            onClick={onZoomOut}
            disabled={proportionalZoom <= 1}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-text/70 hover:text-primary hover:bg-surface-muted disabled:opacity-30 transition-colors touch-manipulation"
            aria-label="Zoom out"
          >
            <ZoomOut size={14} />
          </button>
          <span className="text-[11px] font-black text-primary min-w-[24px] text-center tabular-nums">
            {proportionalZoom}x
          </span>
          <button
            type="button"
            onClick={onZoomIn}
            disabled={proportionalZoom >= 8}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-text/70 hover:text-primary hover:bg-surface-muted disabled:opacity-30 transition-colors touch-manipulation"
            aria-label="Zoom in"
          >
            <ZoomIn size={14} />
          </button>
        </div>
      )}

      {/* Horizontal quick scroll buttons */}
      {orientation === 'horizontal' && !(isCollapsed && spacing === 'even') && (
        <>
          <button
            type="button"
            onClick={() => scrollByAmount(-320)}
            className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 bg-surface border border-border text-text/70 hover:text-primary hover:border-primary/40 rounded-full items-center justify-center transition-colors active:scale-95"
            aria-label="Scroll timeline left"
          >
            <ChevronLeft size={18} strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(320)}
            className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 bg-surface border border-border text-text/70 hover:text-primary hover:border-primary/40 rounded-full items-center justify-center transition-colors active:scale-95"
            aria-label="Scroll timeline right"
          >
            <ChevronRight size={18} strokeWidth={2.5} />
          </button>
        </>
      )}

      <div
        ref={scrollContainerRef}
        onPointerDown={handleScrollPointerDown}
        onPointerMove={handleScrollPointerMove}
        onPointerUp={handleScrollPointerUp}
        onPointerCancel={handleScrollPointerUp}
        className="w-full h-full overflow-auto custom-scrollbar flex"
      >
        {/* Exportable Canvas Container */}
        <div
          ref={timelineRef}
          className={`bg-background flex flex-col shrink-0 ${
            orientation === 'horizontal' && !(isCollapsed && spacing === 'even')
              ? 'min-w-full min-h-full px-8 sm:px-12 py-5'
              : 'w-full min-h-full px-4 sm:px-8 py-5'
          }`}
        >
          {/* Timeline Title rendered inside PNG export */}
          {title.trim() && (
            <div className="text-center pb-3 shrink-0">
              <h2 className="text-base sm:text-lg font-black text-text tracking-tight">
                {title}
              </h2>
            </div>
          )}

          {isCollapsed ? (
            spacing === 'even' ? (
              /* COLLAPSED EVEN — SINGLE-SCREEN SNAKING TIMELINE */
              (() => {
                const count = dateGroups.length;
                const cols = isCompactScreen
                  ? Math.max(1, Math.min(2, count))
                  : orientation === 'vertical'
                    ? Math.max(1, Math.min(3, count))
                    : count <= 4
                      ? Math.max(1, count)
                      : count <= 8
                        ? 4
                        : count <= 15
                          ? 5
                          : 6;

                const snakeRows: Array<{
                  rowIdx: number;
                  isRtl: boolean;
                  slots: Array<TimelineDateGroup | null>;
                }> = [];

                for (let start = 0; start < count; start += cols) {
                  const rowIdx = Math.floor(start / cols);
                  const isRtl = rowIdx % 2 === 1;
                  const slice = dateGroups.slice(start, start + cols);
                  const slots: Array<TimelineDateGroup | null> = Array(cols).fill(null);
                  slice.forEach((g, i) => {
                    slots[isRtl ? cols - 1 - i : i] = g;
                  });
                  snakeRows.push({ rowIdx, isRtl, slots });
                }

                return (
                  <div className="flex-1 w-full flex flex-col justify-center">
                    <div className="w-full max-w-5xl mx-auto pt-[238px] pb-4 px-1 sm:px-4">
                      {snakeRows.map(({ rowIdx, isRtl, slots }) => {
                        const hasNextRow = rowIdx < snakeRows.length - 1;
                        const turnOutCol = isRtl ? 0 : cols - 1;
                        const prevIsRtl = (rowIdx - 1) % 2 === 1;
                        const turnInCol = rowIdx > 0 ? (prevIsRtl ? 0 : cols - 1) : -1;

                        return (
                          <div
                            key={`snake-row-${rowIdx}`}
                            className="grid gap-x-1 sm:gap-x-2 relative"
                            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                          >
                            {slots.map((group, colIdx) => {
                              const hasLeft = colIdx > 0 && slots[colIdx - 1] !== null;
                              const hasRight = colIdx < cols - 1 && slots[colIdx + 1] !== null;
                              const isSelected = group !== null && activeGroupKey === group.key;
                              const dotColor = group
                                ? getEventColorConfig(group.colors[0]).hex
                                : 'transparent';

                              const stemAlign: 'center' | 'left' | 'right' =
                                cols <= 1
                                  ? 'center'
                                  : colIdx === 0
                                    ? 'left'
                                    : colIdx === cols - 1
                                      ? 'right'
                                      : 'center';

                              const deckPosClass =
                                stemAlign === 'left'
                                  ? 'left-0'
                                  : stemAlign === 'right'
                                    ? 'right-0'
                                    : 'left-1/2 -translate-x-1/2';

                              return (
                                <div
                                  key={`slot-${rowIdx}-${colIdx}`}
                                  className={`relative flex flex-col items-center pt-4 pb-5 ${
                                    isSelected ? 'z-40' : 'z-10'
                                  }`}
                                >
                                  {/* Horizontal axis connectors */}
                                  {group && hasLeft && (
                                    <div className="absolute left-[-4px] right-1/2 top-6 -translate-y-1/2 h-1 bg-border pointer-events-none" />
                                  )}
                                  {group && hasRight && (
                                    <div className="absolute left-1/2 right-[-4px] top-6 -translate-y-1/2 h-1 bg-border pointer-events-none" />
                                  )}

                                  {/* Directional flow chevron */}
                                  {group && !isRtl && hasRight && (
                                    <ChevronRight
                                      size={14}
                                      strokeWidth={3}
                                      className="hidden sm:block absolute -right-2 top-[17px] text-primary/70 pointer-events-none z-10"
                                    />
                                  )}
                                  {group && isRtl && hasLeft && (
                                    <ChevronLeft
                                      size={14}
                                      strokeWidth={3}
                                      className="hidden sm:block absolute -left-2 top-[17px] text-primary/70 pointer-events-none z-10"
                                    />
                                  )}

                                  {/* Vertical turn connector from previous row */}
                                  {colIdx === turnInCol && (
                                    <div className="absolute left-1/2 -translate-x-1/2 top-0 h-6 w-1 bg-border pointer-events-none" />
                                  )}

                                  {/* Vertical turn connector down to next row */}
                                  {hasNextRow && colIdx === turnOutCol && (
                                    <div className="absolute left-1/2 -translate-x-1/2 top-6 bottom-0 w-1 bg-border pointer-events-none" />
                                  )}

                                  {group && (
                                    <>
                                      {isSelected && (
                                        <div
                                          className={`absolute bottom-[calc(100%-16px)] z-40 ${deckPosClass}`}
                                        >
                                          <CollapsedDateCardDeck
                                            group={group}
                                            currentIndex={selectedCardIndex}
                                            studyHide={studyHide}
                                            revealedIds={revealedIds}
                                            stemAlign={stemAlign}
                                            onIndexChange={(idx) => {
                                              onPlayTick();
                                              setSelectedCardIndex(idx);
                                            }}
                                            onClose={() => {
                                              onPlayTick();
                                              setSelectedGroupKey(null);
                                            }}
                                            onToggleReveal={onToggleReveal}
                                            onEdit={onEditEvent}
                                            onDelete={onDeleteEvent}
                                          />
                                        </div>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() => handleSelectGroup(group.key)}
                                        aria-label={group.label}
                                        className="w-4 h-4 rounded-full border-2 border-surface z-20 hover:scale-125 transition-transform cursor-pointer shrink-0"
                                        style={{ backgroundColor: dotColor }}
                                      />

                                      <div className="mt-2 z-20">
                                        <CollapsedDateChip
                                          group={group}
                                          isSelected={isSelected}
                                          studyHide={studyHide}
                                          revealedIds={revealedIds}
                                          onSelect={() => handleSelectGroup(group.key)}
                                        />
                                      </div>
                                    </>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            ) : orientation === 'horizontal' ? (
              /* COLLAPSED PROPORTIONAL HORIZONTAL */
              <div className="flex-1 flex items-center justify-center min-h-[380px]">
                <div
                  ref={proportionalTrackRef}
                  className="relative shrink-0 mx-24"
                  style={{ width: `${trackLengthPx}px`, height: '350px' }}
                >
                  {/* Axis Line */}
                  <div
                    className="absolute left-0 right-0 h-1.5 bg-border rounded-full pointer-events-none flex items-center justify-end"
                    style={{ top: '74%', transform: 'translateY(-50%)' }}
                  >
                    <div className="w-0 h-0 border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent border-l-[10px] border-l-primary -mr-1" />
                  </div>

                  {/* Range Span Bars */}
                  {dateGroups.map((group) => {
                    if (group.endLinearVal === null) return null;
                    const startPct = getPositionPercent(group.linearVal);
                    const endPct = getPositionPercent(group.endLinearVal);
                    const sizePct = Math.max(0.6, endPct - startPct);
                    const colorCfg = getEventColorConfig(group.colors[0]);
                    return (
                      <div
                        key={`${group.key}-range`}
                        className="absolute h-2.5 rounded-full pointer-events-none z-10 opacity-70"
                        style={{
                          top: '74%',
                          transform: 'translateY(-50%)',
                          left: `${startPct}%`,
                          width: `${sizePct}%`,
                          backgroundColor: colorCfg.hex,
                        }}
                      />
                    );
                  })}

                  {/* Scale Ticks */}
                  {ticks.map((tick) => {
                    const percent = getPositionPercent(tick);
                    const label =
                      scale === 'dynamic'
                        ? formatCompactYear(Math.round(tick))
                        : formatTickLabel(tick, scale);
                    return (
                      <div
                        key={tick}
                        className="absolute z-10 select-none pointer-events-none flex flex-col items-center"
                        style={{
                          left: `${percent}%`,
                          top: '74%',
                          transform: 'translate(-50%, -50%)',
                        }}
                      >
                        <div className="w-0.5 h-4 bg-primary/50 rounded-full" />
                        <span className="text-[10px] font-black text-text/60 bg-background/90 px-1 rounded -mt-8 whitespace-nowrap">
                          {label}
                        </span>
                      </div>
                    );
                  })}

                  {/* Date Groups */}
                  {dateGroups.map((group, index) => {
                    const percent = getPositionPercent(group.linearVal);
                    const hOffset = collapsedHOffsets[index] ?? 0;
                    const isSelected = activeGroupKey === group.key;
                    const dotColor = getEventColorConfig(group.colors[0]).hex;

                    return (
                      <div
                        key={group.key}
                        className={`absolute ${isSelected ? 'z-40' : 'z-20'}`}
                        style={{
                          left: `${percent}%`,
                          top: '74%',
                          transform: 'translate(-50%, -50%)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectGroup(group.key)}
                          aria-label={group.label}
                          className="w-4 h-4 rounded-full border-2 border-surface hover:scale-125 transition-transform cursor-pointer block"
                          style={{ backgroundColor: dotColor }}
                        />

                        {/* Date Chip below axis with horizontal collision offset */}
                        <div
                          className="absolute top-5 left-1/2"
                          style={{
                            transform: `translateX(calc(-50% + ${hOffset}px))`,
                          }}
                        >
                          {isSelected && (
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 z-40">
                              <CollapsedDateCardDeck
                                group={group}
                                currentIndex={selectedCardIndex}
                                studyHide={studyHide}
                                revealedIds={revealedIds}
                                onIndexChange={(idx) => {
                                  onPlayTick();
                                  setSelectedCardIndex(idx);
                                }}
                                onClose={() => {
                                  onPlayTick();
                                  setSelectedGroupKey(null);
                                }}
                                onToggleReveal={onToggleReveal}
                                onEdit={onEditEvent}
                                onDelete={onDeleteEvent}
                              />
                            </div>
                          )}

                          <CollapsedDateChip
                            group={group}
                            isSelected={isSelected}
                            studyHide={studyHide}
                            revealedIds={revealedIds}
                            onSelect={() => handleSelectGroup(group.key)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* COLLAPSED PROPORTIONAL VERTICAL */
              <div
                className={`flex-1 flex items-center justify-center min-h-[560px] ${
                  activeGroupKey ? 'pt-52' : 'pt-4'
                }`}
              >
                <div
                  ref={proportionalTrackRef}
                  className="relative shrink-0"
                  style={{
                    width: isCompactScreen ? '320px' : '520px',
                    height: `${trackLengthPx}px`,
                  }}
                >
                  <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1.5 bg-border rounded-full pointer-events-none flex flex-col items-center justify-end">
                    <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[10px] border-t-primary -mb-1" />
                  </div>

                  {ticks.map((tick) => {
                    const percent = getPositionPercent(tick);
                    const label =
                      scale === 'dynamic'
                        ? formatCompactYear(Math.round(tick))
                        : formatTickLabel(tick, scale);
                    return (
                      <div
                        key={tick}
                        className="absolute z-10 select-none pointer-events-none flex items-center"
                        style={{
                          top: `${percent}%`,
                          left: '50%',
                          transform: 'translate(-50%, -50%)',
                        }}
                      >
                        <div className="w-5 h-0.5 bg-primary/50 rounded-full" />
                        <span className="text-[10px] font-black text-text/60 bg-background/90 px-1 rounded ml-1 whitespace-nowrap">
                          {label}
                        </span>
                      </div>
                    );
                  })}

                  {dateGroups.map((group, index) => {
                    const percent = getPositionPercent(group.linearVal);
                    const vOffset = collapsedVOffsets[index] ?? 0;
                    const isSelected = activeGroupKey === group.key;

                    return (
                      <div
                        key={group.key}
                        className={`absolute left-1/2 ${isSelected ? 'z-40' : 'z-20'}`}
                        style={{
                          top: `${percent}%`,
                          transform: `translate(-50%, calc(-50% + ${vOffset}px))`,
                        }}
                      >
                        {isSelected && (
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 z-40">
                            <CollapsedDateCardDeck
                              group={group}
                              currentIndex={selectedCardIndex}
                              studyHide={studyHide}
                              revealedIds={revealedIds}
                              onIndexChange={(idx) => {
                                onPlayTick();
                                setSelectedCardIndex(idx);
                              }}
                              onClose={() => {
                                onPlayTick();
                                setSelectedGroupKey(null);
                              }}
                              onToggleReveal={onToggleReveal}
                              onEdit={onEditEvent}
                              onDelete={onDeleteEvent}
                            />
                          </div>
                        )}

                        <CollapsedDateChip
                          group={group}
                          isSelected={isSelected}
                          studyHide={studyHide}
                          revealedIds={revealedIds}
                          onSelect={() => handleSelectGroup(group.key)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ) : spacing === 'even' ? (
            orientation === 'horizontal' ? (
              /* EVEN HORIZONTAL */
              <div className="flex-1 flex items-center justify-center min-h-[340px]">
                <div className="relative flex items-center min-w-max px-8 py-4">
                  {/* Continuous center axis line */}
                  <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-1 bg-border rounded-full pointer-events-none flex items-center justify-end">
                    <div className="w-0 h-0 border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent border-l-[10px] border-l-primary -mr-1" />
                  </div>

                  {sortedEvents.map((ev, idx) => {
                    const isAbove = idx % 2 === 0;
                    const colorCfg = getEventColorConfig(ev.color);
                    const dateString = formatEventDateRange(ev);

                    return (
                      <div
                        key={ev.id}
                        className="relative flex flex-col items-center w-56 shrink-0 mx-2 h-[310px]"
                      >
                        {isAbove ? (
                          <div className="h-[155px] flex flex-col items-center justify-end pb-1">
                            <TimelineCard
                              event={ev}
                              dateString={dateString}
                              studyHide={studyHide}
                              isRevealed={revealedIds.has(ev.id)}
                              compact
                              onToggleReveal={onToggleReveal}
                              onEdit={onEditEvent}
                              onDelete={onDeleteEvent}
                            />
                            <div
                              className="w-0.5 h-4 shrink-0"
                              style={{ backgroundColor: colorCfg.hex }}
                            />
                          </div>
                        ) : (
                          <div className="h-[155px]" />
                        )}

                        <button
                          type="button"
                          onClick={() => onEditEvent(ev)}
                          className="w-4 h-4 rounded-full border-2 border-surface z-10 -my-2 shrink-0 hover:scale-125 transition-transform cursor-pointer"
                          style={{ backgroundColor: colorCfg.hex }}
                          aria-label={`Edit ${ev.text}`}
                        />

                        {!isAbove ? (
                          <div className="h-[155px] flex flex-col items-center justify-start pt-1">
                            <div
                              className="w-0.5 h-4 shrink-0"
                              style={{ backgroundColor: colorCfg.hex }}
                            />
                            <TimelineCard
                              event={ev}
                              dateString={dateString}
                              studyHide={studyHide}
                              isRevealed={revealedIds.has(ev.id)}
                              compact
                              onToggleReveal={onToggleReveal}
                              onEdit={onEditEvent}
                              onDelete={onDeleteEvent}
                            />
                          </div>
                        ) : (
                          <div className="h-[155px]" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* EVEN VERTICAL */
              <div className="flex-1 flex justify-center py-4">
                <div
                  className={`relative w-full max-w-2xl flex flex-col gap-4 ${
                    isCompactScreen ? 'pl-10' : 'py-2'
                  }`}
                >
                  {/* Spine */}
                  <div
                    className={`absolute top-2 bottom-2 w-1 bg-border rounded-full pointer-events-none ${
                      isCompactScreen ? 'left-4' : 'left-1/2 -translate-x-1/2'
                    }`}
                  />

                  {sortedEvents.map((ev, idx) => {
                    const colorCfg = getEventColorConfig(ev.color);
                    const dateString = formatEventDateRange(ev);
                    const isLeft = !isCompactScreen && idx % 2 === 0;

                    if (isCompactScreen) {
                      return (
                        <div key={ev.id} className="relative flex items-center">
                          <button
                            type="button"
                            onClick={() => onEditEvent(ev)}
                            className="absolute -left-8 w-4 h-4 rounded-full border-2 border-surface z-10 hover:scale-125 transition-transform"
                            style={{ backgroundColor: colorCfg.hex }}
                            aria-label={`Edit ${ev.text}`}
                          />
                          <div className="w-4 h-0.5 -ml-4 shrink-0" style={{ backgroundColor: colorCfg.hex }} />
                          <div className="flex-1">
                            <TimelineCard
                              event={ev}
                              dateString={dateString}
                              studyHide={studyHide}
                              isRevealed={revealedIds.has(ev.id)}
                              onToggleReveal={onToggleReveal}
                              onEdit={onEditEvent}
                              onDelete={onDeleteEvent}
                            />
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={ev.id} className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                        <div className={isLeft ? 'flex justify-end items-center' : ''}>
                          {isLeft && (
                            <>
                              <div className="w-full max-w-[260px]">
                                <TimelineCard
                                  event={ev}
                                  dateString={dateString}
                                  studyHide={studyHide}
                                  isRevealed={revealedIds.has(ev.id)}
                                  onToggleReveal={onToggleReveal}
                                  onEdit={onEditEvent}
                                  onDelete={onDeleteEvent}
                                />
                              </div>
                              <div
                                className="w-4 h-0.5 shrink-0"
                                style={{ backgroundColor: colorCfg.hex }}
                              />
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onEditEvent(ev)}
                          className="w-4 h-4 rounded-full border-2 border-surface z-10 hover:scale-125 transition-transform cursor-pointer"
                          style={{ backgroundColor: colorCfg.hex }}
                          aria-label={`Edit ${ev.text}`}
                        />

                        <div className={!isLeft ? 'flex justify-start items-center' : ''}>
                          {!isLeft && (
                            <>
                              <div
                                className="w-4 h-0.5 shrink-0"
                                style={{ backgroundColor: colorCfg.hex }}
                              />
                              <div className="w-full max-w-[260px]">
                                <TimelineCard
                                  event={ev}
                                  dateString={dateString}
                                  studyHide={studyHide}
                                  isRevealed={revealedIds.has(ev.id)}
                                  onToggleReveal={onToggleReveal}
                                  onEdit={onEditEvent}
                                  onDelete={onDeleteEvent}
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            /* PROPORTIONAL VIEW (Horizontal or Vertical) */
            <div
              className={`flex-1 flex items-center justify-center ${
                orientation === 'horizontal' ? 'min-h-[340px]' : 'min-h-[560px]'
              }`}
            >
              <div
                ref={proportionalTrackRef}
                className="relative shrink-0"
                style={
                  orientation === 'horizontal'
                    ? { width: `${trackLengthPx}px`, height: '320px' }
                    : { width: isCompactScreen ? '340px' : '560px', height: `${trackLengthPx}px` }
                }
              >
                {/* Axis Track Line */}
                {orientation === 'horizontal' ? (
                  <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1.5 bg-border rounded-full pointer-events-none flex items-center justify-end">
                    <div className="w-0 h-0 border-t-[6px] border-t-transparent border-b-[6px] border-b-transparent border-l-[10px] border-l-primary -mr-1" />
                  </div>
                ) : (
                  <div
                    className={`absolute top-0 bottom-0 w-1.5 bg-border rounded-full pointer-events-none flex flex-col items-center justify-end ${
                      isCompactScreen ? 'left-5' : 'left-1/2 -translate-x-1/2'
                    }`}
                  >
                    <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[10px] border-t-primary -mb-1" />
                  </div>
                )}

                {/* Date Range Span Bars */}
                {renderNodes.map((node) => {
                  if (node.endLinearVal === null) return null;
                  const startPct = getPositionPercent(node.linearVal);
                  const endPct = getPositionPercent(node.endLinearVal);
                  const sizePct = Math.max(0.6, endPct - startPct);
                  const colorCfg = getEventColorConfig(node.color);

                  return orientation === 'horizontal' ? (
                    <div
                      key={`${node.id}-range`}
                      className="absolute top-1/2 -translate-y-1/2 h-2.5 rounded-full pointer-events-none z-10 opacity-70"
                      style={{
                        left: `${startPct}%`,
                        width: `${sizePct}%`,
                        backgroundColor: colorCfg.hex,
                      }}
                    />
                  ) : (
                    <div
                      key={`${node.id}-range`}
                      className={`absolute w-2.5 rounded-full pointer-events-none z-10 opacity-70 ${
                        isCompactScreen ? 'left-[18px]' : 'left-1/2 -translate-x-1/2'
                      }`}
                      style={{
                        top: `${startPct}%`,
                        height: `${sizePct}%`,
                        backgroundColor: colorCfg.hex,
                      }}
                    />
                  );
                })}

                {/* Scale Ticks */}
                {ticks.map((tick) => {
                  const percent = getPositionPercent(tick);
                  const label =
                    scale === 'dynamic'
                      ? formatCompactYear(Math.round(tick))
                      : formatTickLabel(tick, scale);

                  return (
                    <div
                      key={tick}
                      className="absolute z-10 select-none pointer-events-none flex items-center justify-center"
                      style={
                        orientation === 'horizontal'
                          ? {
                              left: `${percent}%`,
                              top: '50%',
                              transform: 'translate(-50%, -50%)',
                            }
                          : isCompactScreen
                            ? {
                                top: `${percent}%`,
                                left: '23px',
                                transform: 'translate(-50%, -50%)',
                              }
                            : {
                                top: `${percent}%`,
                                left: '50%',
                                transform: 'translate(-50%, -50%)',
                              }
                      }
                    >
                      {orientation === 'horizontal' ? (
                        <div className="flex flex-col items-center">
                          <div className="w-0.5 h-5 bg-primary/50 rounded-full" />
                          <span className="text-[10px] font-black text-text/60 bg-background/90 px-1 rounded mt-0.5 whitespace-nowrap">
                            {label}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center">
                          <div className="w-5 h-0.5 bg-primary/50 rounded-full" />
                          <span className="text-[10px] font-black text-text/60 bg-background/90 px-1 rounded ml-1 whitespace-nowrap">
                            {label}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Event Bubbles */}
                {renderNodes.map((node, index) => (
                  <TimelineEventBubble
                    key={node.id}
                    node={node}
                    percent={getPositionPercent(node.linearVal)}
                    orientation={orientation}
                    singleSided={isCompactScreen && orientation === 'vertical'}
                    hOffset={orientation === 'horizontal' ? hOffsets[index] ?? 0 : 0}
                    vOffset={orientation === 'vertical' ? vOffsets[index] ?? 0 : 0}
                    studyHide={studyHide}
                    revealedIds={revealedIds}
                    onToggleReveal={onToggleReveal}
                    onEdit={onEditEvent}
                    onDelete={onDeleteEvent}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
