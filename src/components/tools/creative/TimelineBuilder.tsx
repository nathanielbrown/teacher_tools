import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Plus, Download } from 'lucide-react';
import * as htmlToImage from 'html-to-image';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { audioEngine, downloadDataUrl } from '@utils';
import {
  DEFAULT_EVENTS,
  TimelineEvent,
  TimelineOrientation,
  TimelineRenderNode,
  TimelineZoom,
} from './TimelineBuilder/types';
import {
  computeAxisOffsets,
  computeTimelineViewScale,
  formatEventDate,
  getEventLinearValue,
  getEventSortValue,
  validateBulkEvents,
} from './TimelineBuilder/dateUtils';
import { TimelineAxis } from './TimelineBuilder/TimelineAxis';
import { EventFormModal } from './TimelineBuilder/EventFormModal';

export type { TimelineEvent };

const TIMELINE_HELP = (
  <div className="space-y-4 font-['Outfit']">
    <div className="p-4 bg-indigo-50 border-2 border-indigo-100 rounded-2xl">
      <span className="text-[10px] font-black text-indigo-600 uppercase tracking-widest block mb-1">
        educational context
      </span>
      <p className="text-xs text-indigo-900 font-bold leading-relaxed">
        <FormattedMessage
          id="timeline.info.context"
          defaultMessage="Timeline building is a powerful sequencing activity that helps students visualize chronologies, historical events, and cause-and-effect relationships. It encourages active reading, summarization, and historical inquiry."
        />
      </p>
    </div>

    <HelpSteps
      titleId="timeline.help.title"
      titleDefault="How to Use Timeline Builder"
      steps={[
        {
          id: 'timeline.help.step1',
          defaultMessage: 'Click <b>Add Event</b> to add a historical moment to your timeline.',
          badgeClassName: 'bg-primary/5 text-primary',
        },
        {
          id: 'timeline.help.step2',
          defaultMessage: 'Enter the <b>Year</b>, and optionally the month, date, or time.',
          badgeClassName: 'bg-info-bg text-info',
        },
        {
          id: 'timeline.help.step3',
          defaultMessage: 'Choose a cool <b>Emoji</b> symbol and write what happened.',
          badgeClassName: 'bg-success-bg text-success',
        },
        {
          id: 'timeline.help.step4',
          defaultMessage:
            'Toggle <b>Horizontal/Vertical</b> to rotate, or <b>Zoom</b> to show/hide details.',
          badgeClassName: 'bg-caution-bg text-caution',
        },
        {
          id: 'timeline.help.step5',
          defaultMessage:
            'Click <b>Export Image</b> to download a picture of your timeline!',
          badgeClassName: 'bg-primary/5 text-primary',
        },
      ]}
    />
  </div>
);

export const TimelineBuilder: React.FC = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile(1024);
  const timelineRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const verticalContainerRef = useRef<HTMLDivElement>(null);

  const [events, setEvents] = useLocalStorage<TimelineEvent[]>(
    'timeline_events_student',
    DEFAULT_EVENTS
  );
  const [orientation, setOrientation] = useState<TimelineOrientation>(
    isMobile ? 'vertical' : 'horizontal'
  );
  const [zoom, setZoom] = useState<TimelineZoom>('out');
  const [activeIndex, setActiveIndex] = useState(0);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 700 });

  // Event Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [formDateType, setFormDateType] = useState<TimelineEvent['dateType']>('year');
  const [formYear, setFormYear] = useState<number>(2026);
  const [formMonth, setFormMonth] = useState<number>(0);
  const [formDay, setFormDay] = useState<number>(0);
  const [formTime, setFormTime] = useState<string>('12:00');
  const [formIncludeTime, setFormIncludeTime] = useState<boolean>(false);
  const [formText, setFormText] = useState<string>('');
  const [formEmoji, setFormEmoji] = useState<string>('ℹ️');
  const [bulkText, setBulkText] = useState('');

  useEffect(() => {
    setOrientation(isMobile ? 'vertical' : 'horizontal');
  }, [isMobile]);

  const playSoundTheme = useCallback(() => {
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: TIMELINE_HELP,
    hasConfig: true,
    onReset: () => {
      playSoundTheme();
      setEvents(DEFAULT_EVENTS);
      if (isMobile) setIsConfigOpen(false);
    },
  });

  useEffect(() => {
    const el = verticalContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const nextWidth = el.offsetWidth || 800;
      const nextHeight = el.offsetHeight || 700;
      setContainerSize((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [orientation, zoom, events.length, isMobile, isConfigOpen]);

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const loadDefaultTimeline = useCallback(() => {
    playSoundTheme();
    setEvents(DEFAULT_EVENTS);
    if (isMobile) setIsConfigOpen(false);
  }, [playSoundTheme, setEvents, isMobile, setIsConfigOpen]);

  const toggleOrientation = (newOrientation: TimelineOrientation) => {
    playSoundTheme();
    setOrientation(newOrientation);
  };

  const toggleZoom = (newZoom: TimelineZoom) => {
    playSoundTheme();
    setZoom(newZoom);
  };

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => getEventSortValue(a) - getEventSortValue(b)),
    [events]
  );

  const minYear = sortedEvents.length > 0 ? sortedEvents[0].year : 0;
  const maxYear = sortedEvents.length > 0 ? sortedEvents[sortedEvents.length - 1].year : 0;
  const totalDiff = maxYear - minYear;

  const visibleEvents =
    zoom === 'in' ? sortedEvents.slice(activeIndex, activeIndex + 6) : sortedEvents;

  const { scale, startBound, endBound, ticks } = computeTimelineViewScale(
    visibleEvents,
    minYear,
    maxYear,
    zoom
  );

  const span = endBound - startBound;
  const getPositionPercent = (val: number) =>
    span <= 0 ? 50 : ((val - startBound) / span) * 100;

  const scrollTimeline = (direction: 'left' | 'right' | 'up' | 'down') => {
    playSoundTheme();

    if (zoom === 'in') {
      const maxIndex = Math.max(0, sortedEvents.length - 6);
      if (direction === 'left' || direction === 'up') {
        setActiveIndex((prev) => Math.max(0, prev - 1));
      } else {
        setActiveIndex((prev) => Math.min(maxIndex, prev + 1));
      }
      return;
    }

    if (!scrollContainerRef.current) return;
    const scrollAmount = 350;
    if (direction === 'left') {
      scrollContainerRef.current.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    } else if (direction === 'right') {
      scrollContainerRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    } else if (direction === 'up') {
      scrollContainerRef.current.scrollBy({ top: -scrollAmount, behavior: 'smooth' });
    } else if (direction === 'down') {
      scrollContainerRef.current.scrollBy({ top: scrollAmount, behavior: 'smooth' });
    }
  };

  const handleOpenSingleAddForm = () => {
    playSoundTheme();
    setEditingEventId('new_single');
    setFormDateType('year');
    setFormYear(new Date().getFullYear());
    setFormMonth(0);
    setFormDay(0);
    setFormTime('12:00');
    setFormIncludeTime(false);
    setFormText('');
    setFormEmoji('ℹ️');
    setIsFormOpen(true);
  };

  const handleOpenAddForm = () => {
    playSoundTheme();
    setEditingEventId(null);
    setBulkText('');
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (event: TimelineEvent) => {
    playSoundTheme();
    setEditingEventId(event.id);
    setFormDateType(event.dateType);
    setFormYear(event.year);
    setFormMonth(event.month ?? 0);
    setFormDay(event.day ?? 0);
    setFormTime(event.time ?? '12:00');
    setFormIncludeTime(event.dateType === 'datetime');
    setFormText(event.text);
    setFormEmoji(event.emoji);
    setIsFormOpen(true);
  };

  const handleDeleteEvent = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playSoundTheme();
    setEvents(events.filter((ev) => ev.id !== id));
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    playSoundTheme();

    if (editingEventId) {
      if (!formText.trim()) return;

      let resolvedDateType: TimelineEvent['dateType'] = 'year';
      if (formIncludeTime) resolvedDateType = 'datetime';
      else if (formDay > 0) resolvedDateType = 'date';
      else if (formMonth > 0) resolvedDateType = 'month';

      const eventData: Omit<TimelineEvent, 'id'> = {
        dateType: resolvedDateType,
        year: formYear,
        month: resolvedDateType !== 'year' ? formMonth : undefined,
        day:
          resolvedDateType === 'date' || resolvedDateType === 'datetime' ? formDay : undefined,
        time: resolvedDateType === 'datetime' ? formTime : undefined,
        text: formText.trim(),
        emoji: formEmoji,
      };

      if (editingEventId === 'new_single') {
        setEvents([...events, { id: Date.now().toString(), ...eventData }]);
      } else {
        setEvents(events.map((ev) => (ev.id === editingEventId ? { ...ev, ...eventData } : ev)));
      }
      setIsFormOpen(false);
      return;
    }

    const validation = validateBulkEvents(bulkText);
    if (!validation.isValid) return;

    const newEvents = validation.parsedEvents.map((pe, idx) => ({
      id: (Date.now() + idx).toString(),
      ...pe,
    }));

    setEvents([...events, ...newEvents]);
    setBulkText('');
    setIsFormOpen(false);
  };

  const handleExportPNG = async () => {
    if (!timelineRef.current) return;
    try {
      playSoundTheme();
      const dataUrl = await htmlToImage.toPng(timelineRef.current, {
        backgroundColor: '#f8fafc',
        pixelRatio: 2,
        style: {
          transform: 'none',
          margin: '0',
          width: 'max-content',
          height: 'max-content',
          padding: '40px',
          borderRadius: '24px',
        },
      });
      downloadDataUrl(dataUrl, `timeline-${Date.now()}.png`);
    } catch (err) {
      console.error('Export timeline failed', err);
    }
  };

  const renderNodes: TimelineRenderNode[] =
    zoom === 'in'
      ? visibleEvents.map((event, idx) => ({
          id: event.id,
          year: event.year,
          linearVal: getEventLinearValue(event),
          events: [event],
          dateString: formatEventDate(
            event.dateType,
            event.year,
            event.month,
            event.day,
            event.time
          ),
          isEven: idx % 2 === 0,
        }))
      : (() => {
          const yearMap: Record<number, TimelineEvent[]> = {};
          visibleEvents.forEach((ev) => {
            if (!yearMap[ev.year]) yearMap[ev.year] = [];
            yearMap[ev.year].push(ev);
          });
          return Object.keys(yearMap)
            .map(Number)
            .sort((a, b) => a - b)
            .map((yr, idx) => ({
              id: `group-${yr}`,
              year: yr,
              linearVal: yr,
              events: yearMap[yr],
              dateString: formatEventDate('year', yr),
              isEven: idx % 2 === 0,
            }));
        })();

  const hOffsets = computeAxisOffsets(
    renderNodes,
    containerSize.width,
    getPositionPercent,
    () => (zoom === 'out' ? 80 : 220)
  );
  const vOffsets = computeAxisOffsets(
    renderNodes,
    containerSize.height,
    getPositionPercent,
    (node) => (zoom === 'out' ? 40 + node.events.length * 25 : 110)
  );

  const isZoomedIn = zoom === 'in';
  const spanLabel =
    zoom === 'in' && scale !== 'dynamic'
      ? {
          daily: '1 Day',
          monthly: '1 Month',
          yearly: '1 Year',
          decade: '10 Years',
          century: '100 Years',
        }[scale]
      : totalDiff > 1000000
        ? `${(totalDiff / 1000000).toFixed(1)}M Years`
        : `${totalDiff} Years`;

  const eventsBefore = activeIndex;
  const eventsAfter = Math.max(0, sortedEvents.length - (activeIndex + 6));

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 h-full w-full italic overflow-hidden">
      {/* Settings Side Panel */}
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'timeline.title',
          defaultMessage: 'Timeline Builder',
        })}
        className="h-full"
        compact
        side="left"
      >
        <div className="space-y-6 text-text text-left font-['Outfit']">
          <div className="space-y-2">
            <h4 className="text-sm font-black text-indigo-600 uppercase tracking-widest leading-none">
              default
            </h4>
            <button
              onClick={loadDefaultTimeline}
              className="w-full py-2.5 rounded-xl bg-indigo-50 border-2 border-indigo-200 text-indigo-600 hover:bg-indigo-600 hover:text-white transition-all text-xs font-black uppercase tracking-wider active:scale-95"
            >
              <FormattedMessage id="timeline.reset" defaultMessage="Reset to Default" />
            </button>
          </div>

          <hr className="border-t-2 border-border" />

          <div className="space-y-4">
            <h4 className="text-sm font-black text-indigo-600 uppercase tracking-widest leading-none">
              config
            </h4>

            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Layout Direction
              </span>
              <div className="flex gap-2">
                {(['horizontal', 'vertical'] as const).map((dir) => (
                  <button
                    key={dir}
                    onClick={() => toggleOrientation(dir)}
                    className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border-2 transition-all ${
                      orientation === dir
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-surface text-slate-500 border-border hover:border-slate-300'
                    }`}
                  >
                    {dir === 'horizontal' ? 'Horizontal' : 'Vertical'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 mt-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                Detail Mode (Zoom)
              </span>
              <div className="flex gap-2">
                {(['out', 'in'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => toggleZoom(mode)}
                    className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider border-2 transition-all ${
                      zoom === mode
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-surface text-slate-500 border-border hover:border-slate-300'
                    }`}
                  >
                    {mode === 'out' ? 'Zoom Out' : 'Zoom In'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </SettingsPanel>

      {/* Main Timeline Board */}
      {(!isMobile || !isConfigOpen) && (
        <ToolPanel
          className="flex-1"
          baseWidth={isMobile ? 400 : 1200}
          baseHeight={800}
          fluid={isMobile}
        >
          <div className="w-full flex flex-col h-full overflow-hidden relative z-10">
            <div className="w-full flex items-center justify-end shrink-0 mb-4 px-4 sm:px-6">
              <div className="flex items-center gap-2 sm:gap-4">
                <button
                  onClick={handleOpenAddForm}
                  className="px-4 py-2 bg-indigo-600 border-4 border-indigo-400 text-white rounded-2xl flex items-center gap-2 text-xs sm:text-sm font-black uppercase tracking-wider transition-transform hover:scale-105 active:scale-95"
                >
                  <Plus size={16} strokeWidth={4} />
                  <FormattedMessage id="timeline.add_events" defaultMessage="Add Events" />
                </button>

                <button
                  onClick={handleExportPNG}
                  disabled={events.length === 0}
                  className="px-4 py-2 bg-background border-4 border-white text-indigo-600 rounded-2xl flex items-center gap-2 text-xs sm:text-sm font-black uppercase tracking-wider transition-all hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none active:scale-95"
                >
                  <Download size={16} strokeWidth={3} />
                  <span className="hidden sm:inline">
                    <FormattedMessage id="timeline.export" defaultMessage="Export" />
                  </span>
                </button>
              </div>
            </div>

            <div className="flex justify-center gap-4 shrink-0 mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400 font-bold">
              <div className="flex items-center gap-1.5">
                <span>Layout:</span>
                <span className="text-indigo-600">{orientation}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>Mode:</span>
                <span className="text-indigo-600">{zoom === 'in' ? 'Zoom In' : 'Zoom Out'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span>Span:</span>
                <span className="text-indigo-600">{spanLabel}</span>
              </div>
            </div>

            <TimelineAxis
              eventsCount={events.length}
              orientation={orientation}
              zoom={zoom}
              isZoomedIn={isZoomedIn}
              eventsBefore={eventsBefore}
              eventsAfter={eventsAfter}
              ticks={ticks}
              scale={scale}
              renderNodes={renderNodes}
              hOffsets={hOffsets}
              vOffsets={vOffsets}
              scrollContainerRef={scrollContainerRef}
              timelineRef={timelineRef}
              verticalContainerRef={verticalContainerRef}
              getPositionPercent={getPositionPercent}
              onScrollTimeline={scrollTimeline}
              onOpenAddForm={handleOpenAddForm}
              onOpenSingleAddForm={handleOpenSingleAddForm}
              onEditEvent={handleOpenEditForm}
              onDeleteEvent={handleDeleteEvent}
            />

            <EventFormModal
              isOpen={isFormOpen}
              editingEventId={editingEventId}
              formDateType={formDateType}
              formYear={formYear}
              formMonth={formMonth}
              formDay={formDay}
              formTime={formTime}
              formIncludeTime={formIncludeTime}
              formText={formText}
              formEmoji={formEmoji}
              bulkText={bulkText}
              onDateTypeChange={setFormDateType}
              onYearChange={setFormYear}
              onMonthChange={setFormMonth}
              onDayChange={setFormDay}
              onTimeChange={setFormTime}
              onIncludeTimeChange={setFormIncludeTime}
              onTextChange={setFormText}
              onEmojiChange={setFormEmoji}
              onBulkTextChange={setBulkText}
              onSubmit={handleSaveEvent}
              onClose={() => {
                playSoundTheme();
                setIsFormOpen(false);
              }}
              onPlayTick={playSoundTheme}
            />
          </div>
        </ToolPanel>
      )}
    </div>
  );
};
