import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Plus,
  Download,
  Upload,
  FileSpreadsheet,
  Columns3,
  Presentation,
  ListOrdered,
  AlignJustify,
  Ruler,
  ArrowLeftRight,
  ArrowUpDown,
  Image as ImageIcon,
  Trash2,
  Eye,
  EyeOff,
  Layers,
} from 'lucide-react';
import * as htmlToImage from 'html-to-image';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { audioEngine, downloadBlob, downloadDataUrl } from '@utils';
import {
  DEFAULT_EVENTS,
  DEFAULT_TITLE,
  TIMELINE_TEMPLATES,
  TimelineEvent,
  TimelineOrientation,
  TimelineRenderNode,
  TimelineSpacing,
  TimelineStudyHide,
  TimelineTemplate,
  TimelineViewMode,
} from './TimelineBuilder/types';
import {
  computeAxisOffsets,
  computeProportionalScale,
  formatEventDateRange,
  getEventEndLinearValue,
  getEventLinearValue,
  getEventSortValue,
  groupEventsByDate,
} from './TimelineBuilder/dateUtils';
import { parseTimelineCsv, serializeTimelineCsv } from './TimelineBuilder/csvUtils';
import { TimelineAxis, ProportionalZoomLevel } from './TimelineBuilder/TimelineAxis';
import { EventFormModal } from './TimelineBuilder/EventFormModal';
import { CsvEditorView } from './TimelineBuilder/CsvEditorView';
import { PresentView } from './TimelineBuilder/PresentView';
import { QuizView } from './TimelineBuilder/QuizView';

export type { TimelineEvent };

const TIMELINE_HELP = (
  <HelpSteps
    titleId="timeline.help.title"
    titleDefault="How to Use Timeline Builder"
    steps={[
      {
        id: 'timeline.help.step1',
        defaultMessage: 'Click <b>Add</b> to add an event with a date, color, emoji, and note.',
        badgeClassName: 'bg-primary/10 text-primary',
      },
      {
        id: 'timeline.help.step2',
        defaultMessage:
          'Switch between <b>Even</b> (equal steps) and <b>Scale</b> (true time spacing).',
        badgeClassName: 'bg-info-bg text-info',
      },
      {
        id: 'timeline.help.step3',
        defaultMessage:
          'Open the <b>CSV</b> tab to type or edit lines directly — bad lines turn red and are ignored.',
        badgeClassName: 'bg-success-bg text-success',
      },
      {
        id: 'timeline.help.step4',
        defaultMessage:
          'Use <b>Present</b> for big-screen slides or <b>Quiz</b> to put events in order.',
        badgeClassName: 'bg-warning-bg text-warning',
      },
      {
        id: 'timeline.help.step5',
        defaultMessage: 'Click <b>PNG</b> or <b>CSV</b> to save and share your timeline!',
        badgeClassName: 'bg-primary/10 text-primary',
      },
    ]}
  />
);

const slugifyFilename = (name: string): string => {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'timeline';
};

export const TimelineBuilder: React.FC = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile(1024);
  const isCompactScreen = useIsMobile(640);

  const timelineRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const proportionalTrackRef = useRef<HTMLDivElement>(null);
  const settingsFileInputRef = useRef<HTMLInputElement>(null);

  const [events, setEvents] = useLocalStorage<TimelineEvent[]>(
    'timeline_events_student',
    DEFAULT_EVENTS
  );
  const [title, setTitle] = useLocalStorage<string>('timeline_title_student', DEFAULT_TITLE);
  const [spacing, setSpacing] = useLocalStorage<TimelineSpacing>(
    'timeline_spacing_student',
    'even'
  );
  const [isCollapsed, setIsCollapsed] = useLocalStorage<boolean>(
    'timeline_collapsed_student',
    false
  );

  const [orientation, setOrientation] = useState<TimelineOrientation>(
    isMobile ? 'vertical' : 'horizontal'
  );
  const [viewMode, setViewMode] = useState<TimelineViewMode>('timeline');
  const [studyHide, setStudyHide] = useState<TimelineStudyHide>('none');
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [proportionalZoom, setProportionalZoom] = useState<ProportionalZoomLevel>(1);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 500 });

  // Live CSV draft text kept independent while typing so invalid lines remain visible in red
  const [csvDraft, setCsvDraft] = useState<string>(() => serializeTimelineCsv(events));

  // Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<TimelineEvent | null>(null);

  useEffect(() => {
    setOrientation(isMobile ? 'vertical' : 'horizontal');
  }, [isMobile]);

  const playSoundTheme = useCallback(() => {
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const applyExternalEvents = useCallback(
    (nextEvents: TimelineEvent[], nextTitle?: string) => {
      setEvents(nextEvents);
      if (nextTitle !== undefined) {
        setTitle(nextTitle);
      }
      setCsvDraft(serializeTimelineCsv(nextEvents));
      setRevealedIds(new Set());
    },
    [setEvents, setTitle]
  );

  const handleResetToDefault = useCallback(() => {
    playSoundTheme();
    applyExternalEvents(DEFAULT_EVENTS, DEFAULT_TITLE);
    setProportionalZoom(1);
    setStudyHide('none');
    setIsCollapsed(false);
    setViewMode('timeline');
  }, [playSoundTheme, applyExternalEvents, setIsCollapsed]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: TIMELINE_HELP,
    hasConfig: true,
    onReset: handleResetToDefault,
  });

  // Measure scroll container for responsive proportional track width/height
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = el.clientWidth || 800;
      const h = el.clientHeight || 500;
      setContainerSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewMode, spacing, orientation, isMobile, isConfigOpen]);

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => getEventSortValue(a) - getEventSortValue(b)),
    [events]
  );

  const { scale, startBound, endBound, ticks } = useMemo(
    () => computeProportionalScale(sortedEvents),
    [sortedEvents]
  );

  const span = endBound - startBound;
  const getPositionPercent = useCallback(
    (val: number) => (span <= 0 ? 50 : ((val - startBound) / span) * 100),
    [span, startBound]
  );

  const totalDiff = useMemo(() => {
    if (sortedEvents.length === 0) return 0;
    const minY = sortedEvents[0].year;
    let maxY = sortedEvents[sortedEvents.length - 1].year;
    for (const ev of sortedEvents) {
      if (ev.endYear !== undefined && ev.endYear > maxY) maxY = ev.endYear;
      if (ev.year > maxY) maxY = ev.year;
    }
    return Math.max(0, maxY - minY);
  }, [sortedEvents]);

  const spanLabel = useMemo(() => {
    if (totalDiff >= 1000000) return `${(totalDiff / 1000000).toFixed(1)}M yrs`;
    if (totalDiff === 0 && sortedEvents.length > 0) return scale;
    return `${totalDiff.toLocaleString()} yrs`;
  }, [totalDiff, sortedEvents.length, scale]);

  const renderNodes: TimelineRenderNode[] = useMemo(
    () =>
      sortedEvents.map((ev, idx) => ({
        id: ev.id,
        year: ev.year,
        linearVal: getEventLinearValue(ev),
        endLinearVal: getEventEndLinearValue(ev),
        events: [ev],
        dateString: formatEventDateRange(ev),
        isEven: idx % 2 === 0,
        color: ev.color ?? 'indigo',
      })),
    [sortedEvents]
  );

  const dateGroups = useMemo(() => groupEventsByDate(sortedEvents), [sortedEvents]);

  const collapsedRenderNodes: TimelineRenderNode[] = useMemo(
    () =>
      dateGroups.map((group) => ({
        id: group.key,
        year: group.events[0].year,
        linearVal: group.linearVal,
        endLinearVal: group.endLinearVal,
        events: group.events,
        dateString: group.label,
        isEven: true,
        color: group.colors[0] ?? 'indigo',
      })),
    [dateGroups]
  );

  const baseTrackLen =
    orientation === 'horizontal'
      ? Math.max(containerSize.width - 96, 680)
      : Math.max(containerSize.height - 64, 560);
  const trackLengthPx = Math.round(baseTrackLen * proportionalZoom);

  const hOffsets = useMemo(
    () =>
      !isCollapsed && spacing === 'proportional' && orientation === 'horizontal'
        ? computeAxisOffsets(renderNodes, trackLengthPx, getPositionPercent, () => 210)
        : [],
    [isCollapsed, spacing, orientation, renderNodes, trackLengthPx, getPositionPercent]
  );

  const vOffsets = useMemo(
    () =>
      !isCollapsed && spacing === 'proportional' && orientation === 'vertical'
        ? computeAxisOffsets(renderNodes, trackLengthPx, getPositionPercent, () => 108)
        : [],
    [isCollapsed, spacing, orientation, renderNodes, trackLengthPx, getPositionPercent]
  );

  const collapsedHOffsets = useMemo(
    () =>
      isCollapsed && spacing === 'proportional' && orientation === 'horizontal'
        ? computeAxisOffsets(collapsedRenderNodes, trackLengthPx, getPositionPercent, () => 124)
        : [],
    [isCollapsed, spacing, orientation, collapsedRenderNodes, trackLengthPx, getPositionPercent]
  );

  const collapsedVOffsets = useMemo(
    () =>
      isCollapsed && spacing === 'proportional' && orientation === 'vertical'
        ? computeAxisOffsets(collapsedRenderNodes, trackLengthPx, getPositionPercent, () => 64)
        : [],
    [isCollapsed, spacing, orientation, collapsedRenderNodes, trackLengthPx, getPositionPercent]
  );

  const handleCsvChange = useCallback(
    (nextText: string) => {
      setCsvDraft(nextText);
      const parsed = parseTimelineCsv(nextText);
      setEvents(parsed.validEvents);
    },
    [setEvents]
  );

  const handleImportCsvText = useCallback(
    (fileText: string) => {
      playSoundTheme();
      const parsed = parseTimelineCsv(fileText);
      setCsvDraft(fileText);
      setEvents(parsed.validEvents);
      setRevealedIds(new Set());
      if (parsed.errorCount > 0) {
        setViewMode('csv');
      }
      if (isMobile) setIsConfigOpen(false);
    },
    [playSoundTheme, setEvents, isMobile, setIsConfigOpen]
  );

  const handleFormatCsv = useCallback(() => {
    playSoundTheme();
    const formatted = serializeTimelineCsv(sortedEvents);
    setCsvDraft(formatted);
    setEvents(sortedEvents);
  }, [playSoundTheme, sortedEvents, setEvents]);

  const handleExportCsv = useCallback(() => {
    if (sortedEvents.length === 0) return;
    playSoundTheme();
    const csv = serializeTimelineCsv(sortedEvents);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `${slugifyFilename(title)}.csv`);
  }, [sortedEvents, playSoundTheme, title]);

  const handleExportPNG = useCallback(async () => {
    if (!timelineRef.current || sortedEvents.length === 0) return;
    try {
      playSoundTheme();
      const computedBg =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--color-background')
          .trim() || '#f8fafc';
      const dataUrl = await htmlToImage.toPng(timelineRef.current, {
        backgroundColor: computedBg,
        pixelRatio: 2,
        width: timelineRef.current.scrollWidth,
        height: timelineRef.current.scrollHeight,
        style: {
          transform: 'none',
          margin: '0',
          overflow: 'visible',
        },
      });
      downloadDataUrl(dataUrl, `${slugifyFilename(title)}.png`);
    } catch (err) {
      console.error('Export timeline PNG failed', err);
    }
  }, [sortedEvents.length, playSoundTheme, title]);

  const handleLoadTemplate = (template: TimelineTemplate) => {
    playSoundTheme();
    const translatedTitle = intl.formatMessage({
      id: template.titleKey,
      defaultMessage: template.title,
    });
    applyExternalEvents(
      template.events.map((ev) => ({ ...ev })),
      translatedTitle
    );
    setProportionalZoom(1);
    if (isMobile) setIsConfigOpen(false);
  };

  const handleClearAll = () => {
    playSoundTheme();
    applyExternalEvents([]);
    if (isMobile) setIsConfigOpen(false);
  };

  const handleOpenAddModal = () => {
    playSoundTheme();
    setEditingEvent(null);
    setIsFormOpen(true);
  };

  const handleOpenEditModal = (event: TimelineEvent) => {
    playSoundTheme();
    setEditingEvent(event);
    setIsFormOpen(true);
  };

  const handleSaveModal = (eventData: Omit<TimelineEvent, 'id'>, existingId?: string) => {
    const nextEvents = existingId
      ? events.map((ev) => (ev.id === existingId ? { ...eventData, id: existingId } : ev))
      : [...events, { ...eventData, id: `ev-${Date.now()}` }];
    applyExternalEvents(nextEvents);
    setIsFormOpen(false);
  };

  const handleDeleteEvent = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    playSoundTheme();
    const nextEvents = events.filter((ev) => ev.id !== id);
    applyExternalEvents(nextEvents);
    setIsFormOpen(false);
  };

  const handleToggleReveal = (id: string) => {
    playSoundTheme();
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleChangeStudyHide = (mode: TimelineStudyHide) => {
    playSoundTheme();
    setStudyHide(mode);
    setRevealedIds(new Set());
  };

  const handleSettingsFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleImportCsvText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const zoomIn = () => {
    playSoundTheme();
    setProportionalZoom((prev) => (prev < 8 ? ((prev * 2) as ProportionalZoomLevel) : 8));
  };

  const zoomOut = () => {
    playSoundTheme();
    setProportionalZoom((prev) => (prev > 1 ? ((prev / 2) as ProportionalZoomLevel) : 1));
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full overflow-hidden">
      {/* Settings Side Panel */}
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'timeline.title',
          defaultMessage: 'Timeline Builder',
        })}
        className="h-full !not-italic"
        compact
        side="left"
      >
        <div className="space-y-5 text-text text-left">
          {/* Default & Templates */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-black text-primary uppercase tracking-widest leading-none">
              <FormattedMessage id="timeline.settings.default" defaultMessage="default" />
            </h4>

            <div className="grid grid-cols-2 gap-1.5">
              {TIMELINE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleLoadTemplate(tpl)}
                  className="p-2 rounded-xl bg-surface border border-border hover:border-primary/50 text-left flex items-center gap-1.5 text-[11px] font-bold text-text transition-colors active:scale-95"
                >
                  <span className="text-base shrink-0">{tpl.emoji}</span>
                  <span className="truncate">
                    <FormattedMessage id={tpl.titleKey} defaultMessage={tpl.title} />
                  </span>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  handleResetToDefault();
                  if (isMobile) setIsConfigOpen(false);
                }}
                className="flex-1 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-white transition-colors text-[11px] font-black uppercase tracking-wider active:scale-95"
              >
                <FormattedMessage id="timeline.reset" defaultMessage="Reset" />
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white transition-colors text-[11px] font-black uppercase tracking-wider flex items-center gap-1 active:scale-95"
              >
                <Trash2 size={12} />
                <FormattedMessage id="timeline.clear_all" defaultMessage="Clear" />
              </button>
            </div>
          </div>

          <hr className="border-t border-border" />

          {/* Config Section */}
          <div className="space-y-3.5">
            <h4 className="text-xs font-black text-primary uppercase tracking-widest leading-none">
              <FormattedMessage id="timeline.settings.config" defaultMessage="config" />
            </h4>

            {/* Layout Direction */}
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/50">
                <FormattedMessage id="timeline.settings.direction" defaultMessage="Direction" />
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['horizontal', 'vertical'] as const).map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    onClick={() => {
                      playSoundTheme();
                      setOrientation(dir);
                    }}
                    className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition-colors ${
                      orientation === dir
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/70 border-border hover:border-primary/40'
                    }`}
                  >
                    {dir === 'horizontal' ? (
                      <FormattedMessage id="timeline.dir.horizontal" defaultMessage="Horizontal" />
                    ) : (
                      <FormattedMessage id="timeline.dir.vertical" defaultMessage="Vertical" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Spacing Mode */}
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/50">
                <FormattedMessage id="timeline.settings.spacing" defaultMessage="Spacing" />
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['even', 'proportional'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      playSoundTheme();
                      setSpacing(mode);
                    }}
                    className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition-colors ${
                      spacing === mode
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/70 border-border hover:border-primary/40'
                    }`}
                  >
                    {mode === 'even' ? (
                      <FormattedMessage id="timeline.spacing.even" defaultMessage="Even" />
                    ) : (
                      <FormattedMessage id="timeline.spacing.scale" defaultMessage="Scale" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Display Mode (Cards / Collapsed) */}
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/50">
                <FormattedMessage id="timeline.settings.display" defaultMessage="Display" />
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playSoundTheme();
                    setIsCollapsed(false);
                  }}
                  className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition-colors ${
                    !isCollapsed
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/40'
                  }`}
                >
                  <FormattedMessage id="timeline.display.cards" defaultMessage="Cards" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSoundTheme();
                    setIsCollapsed(true);
                  }}
                  className={`py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition-colors ${
                    isCollapsed
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/40'
                  }`}
                >
                  <FormattedMessage id="timeline.display.collapsed" defaultMessage="Collapsed" />
                </button>
              </div>
            </div>

            {/* Study Mode (Hide Dates / Events) */}
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/50">
                <FormattedMessage id="timeline.settings.study" defaultMessage="Study Mode" />
              </span>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => handleChangeStudyHide('none')}
                  className={`py-2 px-1 rounded-xl text-[10px] font-black uppercase border transition-colors flex items-center justify-center gap-1 ${
                    studyHide === 'none'
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/40'
                  }`}
                >
                  <Eye size={11} />
                  <FormattedMessage id="timeline.study.all" defaultMessage="All" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeStudyHide('dates')}
                  className={`py-2 px-1 rounded-xl text-[10px] font-black uppercase border transition-colors flex items-center justify-center gap-1 ${
                    studyHide === 'dates'
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/40'
                  }`}
                >
                  <EyeOff size={11} />
                  <FormattedMessage id="timeline.study.dates" defaultMessage="Dates" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeStudyHide('text')}
                  className={`py-2 px-1 rounded-xl text-[10px] font-black uppercase border transition-colors flex items-center justify-center gap-1 ${
                    studyHide === 'text'
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/70 border-border hover:border-primary/40'
                  }`}
                >
                  <EyeOff size={11} />
                  <FormattedMessage id="timeline.study.events" defaultMessage="Events" />
                </button>
              </div>
            </div>

            {/* Data & Export */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-text/50">
                <FormattedMessage id="timeline.settings.export" defaultMessage="Files" />
              </span>
              <input
                ref={settingsFileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleSettingsFileChange}
                className="hidden"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playSoundTheme();
                    settingsFileInputRef.current?.click();
                  }}
                  className="py-2 px-2 rounded-xl bg-surface border border-border text-text/80 hover:border-primary/40 hover:text-primary text-[11px] font-bold flex items-center justify-center gap-1.5"
                >
                  <Upload size={13} />
                  <FormattedMessage id="timeline.csv.import" defaultMessage="Import CSV" />
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={sortedEvents.length === 0}
                  className="py-2 px-2 rounded-xl bg-surface border border-border text-text/80 hover:border-primary/40 hover:text-primary disabled:opacity-40 text-[11px] font-bold flex items-center justify-center gap-1.5"
                >
                  <Download size={13} />
                  <FormattedMessage id="timeline.export_csv" defaultMessage="Export CSV" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportPNG}
                disabled={sortedEvents.length === 0 || viewMode !== 'timeline'}
                className="w-full py-2 px-3 rounded-xl bg-surface border border-border text-text/80 hover:border-primary/40 hover:text-primary disabled:opacity-40 text-[11px] font-bold flex items-center justify-center gap-1.5"
              >
                <ImageIcon size={13} />
                <FormattedMessage id="timeline.export" defaultMessage="Export Image" />
              </button>
            </div>
          </div>
        </div>
      </SettingsPanel>

      {/* Main Tool Board */}
      {(!isMobile || !isConfigOpen) && (
        <ToolPanel
          className="flex-1"
          baseWidth={isMobile ? 420 : 1180}
          baseHeight={780}
          fluid
          padding={isMobile ? 12 : 20}
        >
          <div className="w-full h-full flex flex-col gap-2.5 overflow-hidden p-1 sm:p-2">
            {/* Primary Toolbar: Editable Title + View Tabs + Add Button */}
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={intl.formatMessage({
                  id: 'timeline.title_placeholder',
                  defaultMessage: 'Timeline Title...',
                })}
                aria-label="Timeline title"
                className="min-w-[140px] flex-1 max-w-xs bg-surface/70 hover:bg-surface focus:bg-surface border border-transparent focus:border-primary rounded-xl px-3 py-1.5 text-sm sm:text-base font-black text-text focus:outline-none transition-colors"
              />

              {/* Mode Tabs */}
              <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-2xl border border-border">
                <button
                  type="button"
                  onClick={() => {
                    playSoundTheme();
                    setViewMode('timeline');
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors ${
                    viewMode === 'timeline'
                      ? 'bg-primary text-white'
                      : 'text-text/70 hover:text-text'
                  }`}
                >
                  <Columns3 size={13} />
                  <span>
                    <FormattedMessage id="timeline.tab.timeline" defaultMessage="Timeline" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSoundTheme();
                    setViewMode('csv');
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors ${
                    viewMode === 'csv'
                      ? 'bg-primary text-white'
                      : 'text-text/70 hover:text-text'
                  }`}
                >
                  <FileSpreadsheet size={13} />
                  <span>
                    <FormattedMessage id="timeline.tab.csv" defaultMessage="CSV" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSoundTheme();
                    setViewMode('present');
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors ${
                    viewMode === 'present'
                      ? 'bg-primary text-white'
                      : 'text-text/70 hover:text-text'
                  }`}
                >
                  <Presentation size={13} />
                  <span className="hidden sm:inline">
                    <FormattedMessage id="timeline.tab.present" defaultMessage="Present" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSoundTheme();
                    setViewMode('quiz');
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors ${
                    viewMode === 'quiz'
                      ? 'bg-primary text-white'
                      : 'text-text/70 hover:text-text'
                  }`}
                >
                  <ListOrdered size={13} />
                  <span className="hidden sm:inline">
                    <FormattedMessage id="timeline.tab.quiz" defaultMessage="Quiz" />
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleOpenAddModal}
                className="px-3.5 py-2 bg-primary text-white rounded-2xl flex items-center gap-1.5 text-xs font-black uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all shrink-0"
              >
                <Plus size={15} strokeWidth={3} />
                <FormattedMessage id="timeline.add_event" defaultMessage="Add Event" />
              </button>
            </div>

            {/* Quick Secondary Bar in Timeline View */}
            {viewMode === 'timeline' && (
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Spacing Toggle */}
                  <div className="flex items-center bg-surface border border-border rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSoundTheme();
                        setSpacing('even');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                        spacing === 'even'
                          ? 'bg-primary/15 text-primary font-black'
                          : 'text-text/65 hover:text-text'
                      }`}
                    >
                      <AlignJustify size={12} />
                      <FormattedMessage id="timeline.spacing.even" defaultMessage="Even" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSoundTheme();
                        setSpacing('proportional');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                        spacing === 'proportional'
                          ? 'bg-primary/15 text-primary font-black'
                          : 'text-text/65 hover:text-text'
                      }`}
                    >
                      <Ruler size={12} />
                      <FormattedMessage id="timeline.spacing.scale" defaultMessage="Scale" />
                    </button>
                  </div>

                  {/* Orientation Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      playSoundTheme();
                      setOrientation((prev) =>
                        prev === 'horizontal' ? 'vertical' : 'horizontal'
                      );
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-[11px] font-bold text-text/75 hover:text-primary hover:border-primary/40 flex items-center gap-1 transition-colors"
                  >
                    {orientation === 'horizontal' ? (
                      <>
                        <ArrowLeftRight size={12} />
                        <FormattedMessage
                          id="timeline.dir.horizontal"
                          defaultMessage="Horizontal"
                        />
                      </>
                    ) : (
                      <>
                        <ArrowUpDown size={12} />
                        <FormattedMessage id="timeline.dir.vertical" defaultMessage="Vertical" />
                      </>
                    )}
                  </button>

                  {/* Collapsed Dates Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      playSoundTheme();
                      setIsCollapsed((prev) => !prev);
                    }}
                    aria-pressed={isCollapsed}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] flex items-center gap-1 transition-colors ${
                      isCollapsed
                        ? 'bg-primary/15 border-primary/40 text-primary font-black'
                        : 'bg-surface border-border text-text/75 hover:text-primary hover:border-primary/40 font-bold'
                    }`}
                  >
                    <Layers size={12} />
                    <FormattedMessage id="timeline.display.collapsed" defaultMessage="Collapsed" />
                  </button>
                </div>

                {/* Quick Export Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportPNG}
                    disabled={sortedEvents.length === 0}
                    className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-[11px] font-bold text-text/75 hover:text-primary hover:border-primary/40 disabled:opacity-40 flex items-center gap-1 transition-colors"
                  >
                    <ImageIcon size={12} />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={sortedEvents.length === 0}
                    className="px-2.5 py-1.5 rounded-xl bg-surface border border-border text-[11px] font-bold text-text/75 hover:text-primary hover:border-primary/40 disabled:opacity-40 flex items-center gap-1 transition-colors"
                  >
                    <Download size={12} />
                    <span>CSV</span>
                  </button>
                </div>
              </div>
            )}

            {/* Active View Body */}
            {viewMode === 'timeline' && (
              <TimelineAxis
                title={title}
                sortedEvents={sortedEvents}
                dateGroups={dateGroups}
                spacing={spacing}
                isCollapsed={isCollapsed}
                orientation={orientation}
                isCompactScreen={isCompactScreen}
                studyHide={studyHide}
                revealedIds={revealedIds}
                proportionalZoom={proportionalZoom}
                spanLabel={spanLabel}
                ticks={ticks}
                scale={scale}
                renderNodes={renderNodes}
                hOffsets={hOffsets}
                vOffsets={vOffsets}
                collapsedHOffsets={collapsedHOffsets}
                collapsedVOffsets={collapsedVOffsets}
                trackLengthPx={trackLengthPx}
                scrollContainerRef={scrollContainerRef}
                timelineRef={timelineRef}
                proportionalTrackRef={proportionalTrackRef}
                getPositionPercent={getPositionPercent}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                onToggleReveal={handleToggleReveal}
                onOpenAddModal={handleOpenAddModal}
                onOpenCsv={() => {
                  playSoundTheme();
                  setViewMode('csv');
                }}
                onLoadDefault={handleResetToDefault}
                onEditEvent={handleOpenEditModal}
                onDeleteEvent={handleDeleteEvent}
                onPlayTick={playSoundTheme}
              />
            )}

            {viewMode === 'csv' && (
              <CsvEditorView
                csvText={csvDraft}
                onCsvChange={handleCsvChange}
                onImportFile={handleImportCsvText}
                onExportCsv={handleExportCsv}
                onFormatCsv={handleFormatCsv}
                onPlayTick={playSoundTheme}
              />
            )}

            {viewMode === 'present' && (
              <PresentView
                sortedEvents={sortedEvents}
                studyHide={studyHide}
                revealedIds={revealedIds}
                onToggleReveal={handleToggleReveal}
                onEditEvent={handleOpenEditModal}
                onPlayTick={playSoundTheme}
              />
            )}

            {viewMode === 'quiz' && (
              <QuizView sortedEvents={sortedEvents} soundTheme={settings.soundTheme} />
            )}

            {/* Single-Event Modal */}
            <EventFormModal
              isOpen={isFormOpen}
              initialEvent={editingEvent}
              onSave={handleSaveModal}
              onDelete={(id) => handleDeleteEvent(id)}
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
