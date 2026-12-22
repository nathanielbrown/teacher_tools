import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Play, Pause, History, Pencil, CheckCircle2, AlertTriangle, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import { useIntl, FormattedMessage } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, formatTime } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, HelpSteps } from '@shared';
import {
  createDefaultExams,
  normalizeExams,
  getMaxReadingSec,
  computeReadingStates,
  computeExamStates,
  computeCombinedTimeline,
  type CombinedTimelineSummary,
  type ExamConfig,
  type ExamCount,
  type ExamPhase,
  type ExamReadingStatus,
  type ExamRunStatus,
} from './ExamClock/schedule';

const EXAM_COUNTS: readonly ExamCount[] = [1, 2, 3, 4];

const EXAM_TRACK_COLORS = [
  {
    bar: 'bg-primary',
    trackTint: 'bg-primary/15',
    dot: 'bg-primary',
  },
  {
    bar: 'bg-emerald-500',
    trackTint: 'bg-emerald-500/15',
    dot: 'bg-emerald-500',
  },
  {
    bar: 'bg-amber-500',
    trackTint: 'bg-amber-500/15',
    dot: 'bg-amber-500',
  },
  {
    bar: 'bg-rose-500',
    trackTint: 'bg-rose-500/15',
    dot: 'bg-rose-500',
  },
] as const;

const HELP_CONTENT = (
  <HelpSteps
    titleId="examclock.help.title"
    titleDefault="How to Use the Exam Clock"
    italic
    steps={[
      {
        id: 'examclock.help.step1',
        defaultMessage: 'Choose <b>1 to 4 Exams</b>, edit each <b>Exam Name</b>, and set reading, exam, and warning times.',
      },
      {
        id: 'examclock.help.step2',
        defaultMessage: 'Tick <b>Auto-start exam after reading</b> to move straight into the exam when reading ends.',
      },
      {
        id: 'examclock.help.step3',
        defaultMessage: 'The single timer shows the <b>next exam to finish</b>, then moves straight into the following exam.',
      },
      {
        id: 'examclock.help.step4',
        defaultMessage: 'All exam times appear below the timer and are <b>crossed off</b> as each finishes.',
      },
    ]}
  />
);

const CombinedExamTimeline: React.FC<{
  timeline: CombinedTimelineSummary;
  phase: ExamPhase;
  readingRemainingSec: number;
  focusExamIndices: number[];
  onEditName?: (index: number, name: string) => void;
  isSetupPreview?: boolean;
}> = ({
  timeline,
  phase,
  readingRemainingSec,
  focusExamIndices,
  onEditName,
  isSetupPreview = false,
}) => {
  const intl = useIntl();

  return (
    <div
      data-testid={isSetupPreview ? 'examclock-setup-timeline' : 'examclock-times-list'}
      className="w-full bg-surface-muted rounded-3xl border-2 border-border p-4 md:p-5 space-y-3"
    >
      {/* Zone Header: Reading Time (left) | Synced Exam Start | Exam Time (right) */}
      <div className="flex items-center justify-between gap-2 px-1">
        {timeline.splitPct > 0 ? (
          <div className="w-full flex items-center text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-text/60">
            <div
              className="shrink-0 truncate pr-2"
              style={{ width: `${timeline.splitPct}%` }}
            >
              <FormattedMessage id="examclock.setup.reading" defaultMessage="Reading Time" />
            </div>
            <div className="flex-1 flex items-center justify-between gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/30 text-[9px] sm:text-[10px] font-black uppercase tracking-wider truncate">
                <FormattedMessage
                  id="examclock.timeline.exam_start"
                  defaultMessage="Synced Exam Start (00:00)"
                />
              </span>
              <span className="truncate text-right">
                <FormattedMessage id="examclock.setup.exam" defaultMessage="Exam Time" />
              </span>
            </div>
          </div>
        ) : (
          <span className="text-[11px] font-black uppercase tracking-[0.25em] text-text/60">
            <FormattedMessage id="examclock.setup.exam" defaultMessage="Exam Time" />
          </span>
        )}
      </div>

      {/* Rows */}
      <div className="space-y-3">
        {timeline.items.map((item) => {
          const palette = EXAM_TRACK_COLORS[item.index % EXAM_TRACK_COLORS.length];
          const isRowCompleted =
            (phase === 'exam' || phase === 'finished') && item.examItem.status === 'finished';
          const isRowWarning = phase === 'exam' && item.examItem.status === 'warning';
          const isRowFocus =
            (phase === 'paused' || phase === 'exam') &&
            focusExamIndices.includes(item.index);

          const rowTimeText = (() => {
            if (phase === 'setup') {
              return `${item.exam.examTime}m`;
            }
            if (phase === 'reading') {
              if (item.readItem.status === 'reading') {
                return formatTime(readingRemainingSec);
              }
              return '';
            }
            if (phase === 'paused') {
              return formatTime(item.examItem.totalSec);
            }
            if (phase === 'finished') {
              return formatTime(0);
            }
            return formatTime(item.examItem.remainingSec);
          })();

          const examBarFillClass = isRowCompleted
            ? 'bg-emerald-500/75'
            : isRowWarning
            ? 'bg-caution'
            : palette.bar;

          return (
            <div
              key={item.exam.id}
              data-testid={`examclock-row-${item.index}`}
              data-completed={isRowCompleted ? 'true' : 'false'}
              className={`rounded-2xl p-2.5 md:p-3 space-y-2 border transition-colors ${
                isRowFocus
                  ? 'bg-surface/80 border-primary/30'
                  : 'bg-surface/40 border-border/60'
              }`}
            >
              {/* Row Top Info */}
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className={`w-3 h-3 rounded-full shrink-0 ${
                      isRowCompleted ? 'bg-emerald-500/50' : palette.dot
                    }`}
                  />
                  {onEditName ? (
                    <div className="relative flex items-center min-w-0 flex-1 max-w-xs">
                      <input
                        type="text"
                        aria-label={intl.formatMessage(
                          { id: 'examclock.setup.name_for', defaultMessage: 'Exam {n} Name' },
                          { n: item.index + 1 }
                        )}
                        value={item.exam.name}
                        onChange={(e) => onEditName(item.index, e.target.value)}
                        className={`w-full px-2 py-0.5 pr-7 bg-transparent hover:bg-surface focus:bg-surface border border-transparent hover:border-border focus:border-primary rounded-lg text-sm md:text-base font-black uppercase tracking-tight outline-none transition-all italic ${
                          isRowCompleted ? 'line-through text-text/40' : 'text-text'
                        }`}
                      />
                      <Pencil
                        size={12}
                        className="absolute right-2 text-text/30 pointer-events-none"
                      />
                    </div>
                  ) : (
                    <span className="text-sm font-black uppercase tracking-tight text-text truncate">
                      {item.exam.name.trim() || `Exam ${item.index + 1}`}
                    </span>
                  )}
                  <span
                    className={`text-[11px] font-bold tabular-nums shrink-0 ${
                      isRowCompleted ? 'line-through text-text/35' : 'text-text/50'
                    }`}
                  >
                    {item.exam.readingTime}m / {item.exam.examTime}m ·{' '}
                    <FormattedMessage
                      id="examclock.list.warn_short"
                      defaultMessage="Warn {m}m"
                      values={{ m: item.exam.warningTime }}
                    />
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isRowCompleted && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/30 text-[10px] font-black uppercase tracking-widest">
                      <CheckCircle2 size={12} />
                      <FormattedMessage id="examclock.active.finished" defaultMessage="Finished" />
                    </span>
                  )}
                  <span
                    data-testid={`examclock-row-time-${item.index}`}
                    className={`text-base md:text-xl font-black tabular-nums min-w-[4rem] text-right ${
                      isRowCompleted
                        ? 'line-through text-text/40'
                        : isRowWarning
                        ? 'text-caution'
                        : isRowFocus
                        ? 'text-primary'
                        : 'text-text'
                    }`}
                  >
                    {rowTimeText}
                  </span>
                </div>
              </div>

              {/* Combined Reading (Left) + Exam (Right) Real-Time Progress Bar */}
              <div className="relative h-7 w-full rounded-xl bg-surface border border-border overflow-hidden">
                {/* Left Reading Bar */}
                {item.readBarWidthPct > 0 && (
                  <div
                    className={`absolute top-0 bottom-0 ${palette.trackTint} overflow-hidden flex items-center justify-center`}
                    style={{
                      left: `${item.readBarLeftPct}%`,
                      width: `${item.readBarWidthPct}%`,
                    }}
                  >
                    <div
                      data-testid={`examclock-reading-progress-${item.index}`}
                      className={`absolute left-0 top-0 bottom-0 ${palette.bar} opacity-80 transition-[width] duration-300 ease-linear`}
                      style={{ width: `${item.readingProgressPct}%` }}
                    />
                    <span className="relative z-10 px-1.5 py-0.5 rounded bg-surface/85 text-[10px] font-black text-text uppercase tracking-wider tabular-nums leading-none">
                      {item.exam.readingTime}m
                    </span>
                  </div>
                )}

                {/* Synced Exam Start Divider */}
                {timeline.splitPct > 0 && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-emerald-500/80 z-20 pointer-events-none"
                    style={{ left: `${timeline.splitPct}%` }}
                  />
                )}

                {/* Right Exam Bar */}
                {item.examBarWidthPct > 0 && (
                  <div
                    className="absolute top-0 bottom-0 bg-surface-muted/70 overflow-hidden flex items-center justify-center"
                    style={{
                      left: `${item.examBarLeftPct}%`,
                      width: `${item.examBarWidthPct}%`,
                    }}
                  >
                    {item.warningZoneWidthPct > 0 && (
                      <div
                        className="absolute right-0 top-0 bottom-0 bg-caution/15 pointer-events-none"
                        style={{ width: `${item.warningZoneWidthPct}%` }}
                      />
                    )}
                    <div
                      data-testid={`examclock-exam-progress-${item.index}`}
                      className={`absolute left-0 top-0 bottom-0 ${examBarFillClass} transition-[width] duration-300 ease-linear`}
                      style={{ width: `${item.examProgressPct}%` }}
                    />
                    <span className="relative z-10 px-1.5 py-0.5 rounded bg-surface/85 text-[10px] font-black text-text uppercase tracking-wider tabular-nums leading-none">
                      {item.exam.examTime}m
                    </span>
                  </div>
                )}

                {/* Live Playhead */}
                {!isSetupPreview && (
                  <div
                    data-testid="examclock-playhead"
                    className="absolute top-0 bottom-0 w-0.5 bg-text/80 z-30 pointer-events-none transition-[left] duration-300 ease-linear"
                    style={{ left: `${timeline.playheadPct}%` }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ExamClock = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [storedExamCount, setExamCount] = useLocalStorage<ExamCount>('examclock_count', 1);
  const [storedExams, setExams] = useLocalStorage<[ExamConfig, ExamConfig, ExamConfig, ExamConfig]>(
    'examclock_exams',
    createDefaultExams()
  );
  const [autoStartExam, setAutoStartExam] = useLocalStorage<boolean>('examclock_auto_start', false);

  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const [readingRemainingSec, setReadingRemainingSec] = useState(0);
  const [elapsedExamSec, setElapsedExamSec] = useState(0);

  const examCount: ExamCount =
    storedExamCount >= 1 && storedExamCount <= 4 ? storedExamCount : 1;

  const safeExams = useMemo(() => normalizeExams(storedExams), [storedExams]);

  const activeExams = useMemo(
    () => safeExams.slice(0, examCount),
    [safeExams, examCount]
  );

  const maxReadingSec = useMemo(() => getMaxReadingSec(activeExams), [activeExams]);
  const readingSummary = useMemo(
    () => computeReadingStates(activeExams, readingRemainingSec),
    [activeExams, readingRemainingSec]
  );
  const examSummary = useMemo(
    () => computeExamStates(activeExams, elapsedExamSec),
    [activeExams, elapsedExamSec]
  );
  const combinedTimeline = useMemo(
    () => computeCombinedTimeline(activeExams, phase, readingRemainingSec, elapsedExamSec),
    [activeExams, phase, readingRemainingSec, elapsedExamSec]
  );
  const setupPreviewTimeline = useMemo(
    () => computeCombinedTimeline(activeExams, 'setup', maxReadingSec, 0),
    [activeExams, maxReadingSec]
  );

  const prevReadingStatusesRef = useRef<ExamReadingStatus[]>([]);
  const prevExamStatusesRef = useRef<ExamRunStatus[]>([]);

  const updateExamField = useCallback(
    <K extends keyof ExamConfig>(index: number, field: K, value: ExamConfig[K]) => {
      setExams((prev) => {
        const next = normalizeExams(prev);
        next[index] = { ...next[index], [field]: value };
        return next;
      });
    },
    [setExams]
  );

  const handleEditExamName = useCallback(
    (index: number, name: string) => updateExamField(index, 'name', name),
    [updateExamField]
  );

  const getExamDisplayName = useCallback(
    (exam: ExamConfig, idx: number) =>
      exam.name.trim() ||
      intl.formatMessage({ id: 'examclock.setup.exam_n', defaultMessage: 'Exam {n}' }, { n: idx + 1 }),
    [intl]
  );

  const beginExamPhase = useCallback(() => {
    setElapsedExamSec(0);
    setIsTimerPaused(false);
    prevExamStatusesRef.current = activeExams.map((exam) =>
      exam.examTime <= 0 ? 'finished' : exam.examTime <= exam.warningTime ? 'warning' : 'running'
    );
    setPhase('exam');
  }, [activeExams]);

  const reset = useCallback(() => {
    setPhase('setup');
    setIsTimerPaused(false);
    setReadingRemainingSec(0);
    setElapsedExamSec(0);
    prevReadingStatusesRef.current = [];
    prevExamStatusesRef.current = [];
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: reset,
  });

  // Reading countdown loop
  useEffect(() => {
    if (phase !== 'reading' || isTimerPaused) return;

    if (readingRemainingSec <= 0) {
      audioEngine.playAlarm(settings.soundTheme);
      if (autoStartExam) {
        beginExamPhase();
      } else {
        setPhase('paused');
        setElapsedExamSec(0);
      }
      return;
    }

    const timeoutId = setTimeout(() => {
      setReadingRemainingSec((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [phase, isTimerPaused, readingRemainingSec, autoStartExam, beginExamPhase, settings.soundTheme]);

  // Trigger audio alert when another exam's reading time begins
  useEffect(() => {
    if (phase !== 'reading') {
      prevReadingStatusesRef.current = [];
      return;
    }
    const currentStatuses = readingSummary.items.map((item) => item.status);
    const prevStatuses = prevReadingStatusesRef.current;

    if (prevStatuses.length === currentStatuses.length) {
      const hasNewlyStartedReading = currentStatuses.some(
        (status, idx) => prevStatuses[idx] === 'waiting' && status === 'reading'
      );
      if (hasNewlyStartedReading) {
        audioEngine.playAlarm(settings.soundTheme);
      }
    }
    prevReadingStatusesRef.current = currentStatuses;
  }, [phase, readingSummary.items, settings.soundTheme]);

  // Synced exam countdown loop
  useEffect(() => {
    if (phase !== 'exam' || isTimerPaused) return;

    if (examSummary.allFinished) {
      setPhase('finished');
      return;
    }

    const timeoutId = setTimeout(() => {
      setElapsedExamSec((prev) => prev + 1);
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [phase, isTimerPaused, elapsedExamSec, examSummary.allFinished]);

  // Trigger audio alerts on warning / finish transitions per exam
  useEffect(() => {
    if (phase !== 'exam') {
      prevExamStatusesRef.current = [];
      return;
    }
    const currentStatuses = examSummary.items.map((item) => item.status);
    const prevStatuses = prevExamStatusesRef.current;

    if (prevStatuses.length === currentStatuses.length) {
      const anyFinishedNow = currentStatuses.some(
        (status, idx) => prevStatuses[idx] !== 'finished' && status === 'finished'
      );
      const anyWarningNow = currentStatuses.some(
        (status, idx) => prevStatuses[idx] === 'running' && status === 'warning'
      );

      if (anyFinishedNow) {
        audioEngine.playAlarm(settings.soundTheme);
      } else if (anyWarningNow) {
        audioEngine.playTick(settings.soundTheme);
      }
    }
    prevExamStatusesRef.current = currentStatuses;
  }, [phase, examSummary.items, settings.soundTheme]);

  const startExam = () => {
    beginExamPhase();
    audioEngine.playTick(settings.soundTheme);
  };

  const startReading = () => {
    if (maxReadingSec > 0) {
      setReadingRemainingSec(maxReadingSec);
      setElapsedExamSec(0);
      setIsTimerPaused(false);
      prevReadingStatusesRef.current = computeReadingStates(activeExams, maxReadingSec).items.map(
        (item) => item.status
      );
      setPhase('reading');
      audioEngine.playTick(settings.soundTheme);
    } else {
      startExam();
    }
  };

  const showAlertBanner =
    (phase === 'exam' || phase === 'finished') &&
    (examSummary.finishedExams.length > 0 || examSummary.warningExams.length > 0);

  const isMultiExam = activeExams.length > 1;
  const isMainWarning = phase === 'exam' && examSummary.isFocusWarning;
  const isMainFinished = phase === 'finished';

  const mainTimerSeconds =
    phase === 'reading'
      ? readingRemainingSec
      : phase === 'paused'
      ? examSummary.nextFinishRemainingSec
      : phase === 'exam'
      ? examSummary.nextFinishRemainingSec
      : 0;

  const mainStatusLabel = (() => {
    if (phase === 'reading') {
      return intl.formatMessage({ id: 'examclock.active.reading', defaultMessage: 'Reading' });
    }
    if (phase === 'paused') {
      return intl.formatMessage({ id: 'examclock.active.waiting', defaultMessage: 'Waiting' });
    }
    if (isMainFinished) {
      return intl.formatMessage({ id: 'examclock.active.finished', defaultMessage: 'Finished' });
    }
    if (isMainWarning) {
      return intl.formatMessage({ id: 'examclock.active.warning', defaultMessage: 'Warning' });
    }
    return intl.formatMessage({ id: 'examclock.active.exam', defaultMessage: 'Exam' });
  })();

  const primaryFocusNames = (() => {
    if (phase === 'reading') {
      const names = readingSummary.readingNowItems.map((item) =>
        getExamDisplayName(item.exam, item.index)
      );
      return names.length > 0
        ? names.join(' & ')
        : activeExams.map((e, i) => getExamDisplayName(e, i)).join(' & ');
    }
    if (phase === 'finished') {
      return activeExams.map((e, i) => getExamDisplayName(e, i)).join(' & ');
    }
    return examSummary.focusExams
      .map((item) => getExamDisplayName(item.exam, item.index))
      .join(' & ');
  })();

  const otherExamNamesList = (() => {
    if (!isMultiExam || phase === 'finished') return [];
    if (phase === 'reading') {
      return readingSummary.waitingItems.map((item) =>
        getExamDisplayName(item.exam, item.index)
      );
    }
    return examSummary.otherUnfinishedExams.map((item) =>
      getExamDisplayName(item.exam, item.index)
    );
  })();

  const focusExamIndices = useMemo(
    () => examSummary.focusExams.map((item) => item.index),
    [examSummary.focusExams]
  );

  return (
    <ToolPanel
      className="italic"
      baseWidth={isMobile ? 400 : 1120}
      baseHeight={isMobile ? 900 : 840}
      fluid={true}
      alignTop={isMobile}
    >
      {phase === 'setup' ? (
        <motion.div
          key="setup"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-[1160px] space-y-4 lg:space-y-5 relative z-10 px-3 md:px-8 py-4"
        >
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <h1 className="text-2xl lg:text-4xl font-black text-text tracking-tighter uppercase leading-none">
              <FormattedMessage id="examclock.setup.title" defaultMessage="New Exam" />
            </h1>

            {/* 1 to 4 Exams Switcher */}
            <div className="flex items-center gap-2 bg-surface-muted p-1.5 rounded-2xl border-2 border-border">
              <span className="text-[11px] font-black uppercase tracking-widest text-text/60 pl-2 pr-1">
                <FormattedMessage id="examclock.setup.exams_count" defaultMessage="Exams" />
              </span>
              {EXAM_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  data-testid={`examclock-count-${n}`}
                  aria-label={`${n} ${intl.formatMessage({ id: 'examclock.setup.exams_count', defaultMessage: 'Exams' })}`}
                  onClick={() => {
                    setExamCount(n);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`w-10 h-9 rounded-xl text-sm font-black tabular-nums transition-all ${
                    examCount === n
                      ? 'bg-primary text-white'
                      : 'text-text/65 hover:text-text'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {isMultiExam && (
            <p className="text-xs font-bold text-text/65 text-center sm:text-left">
              <FormattedMessage
                id="examclock.setup.sync_note"
                defaultMessage="All exams start writing together. Shorter reading times start later so reading finishes at the same time."
              />
            </p>
          )}

          <div
            className={`grid gap-4 ${
              isMultiExam ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto w-full'
            }`}
          >
            {activeExams.map((exam, idx) => {
              const palette = EXAM_TRACK_COLORS[idx % EXAM_TRACK_COLORS.length];
              const isCompact = examCount > 2;
              return (
                <div
                  key={exam.id}
                  className={`bg-surface-muted rounded-[2rem] border-2 border-border ${
                    isCompact ? 'p-4 space-y-3' : 'p-5 lg:p-6 space-y-4'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-3 h-3 rounded-full ${palette.dot}`} />
                      <span className="text-[11px] font-black uppercase tracking-[0.25em] text-text/55">
                        <FormattedMessage
                          id="examclock.setup.exam_n"
                          defaultMessage="Exam {n}"
                          values={{ n: idx + 1 }}
                        />
                      </span>
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-text/45 flex items-center gap-1">
                      <Pencil size={12} />
                      <FormattedMessage id="examclock.setup.name" defaultMessage="Exam Name" />
                    </span>
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      aria-label={intl.formatMessage(
                        { id: 'examclock.setup.name_for', defaultMessage: 'Exam {n} Name' },
                        { n: idx + 1 }
                      )}
                      value={exam.name}
                      onChange={(e) => updateExamField(idx, 'name', e.target.value)}
                      className={`w-full px-4 pr-10 bg-surface border-2 border-border focus:border-primary rounded-2xl font-black text-text text-center outline-none transition-all uppercase italic tracking-tight ${
                        isCompact ? 'py-2 text-lg lg:text-xl' : 'py-3 text-xl lg:text-2xl'
                      }`}
                      placeholder={intl.formatMessage({
                        id: 'examclock.setup.name',
                        defaultMessage: 'Exam Name',
                      })}
                    />
                    <Pencil
                      size={16}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-text/35 pointer-events-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 lg:gap-3">
                    {[
                      {
                        label: 'examclock.setup.reading',
                        field: 'readingTime' as const,
                        val: exam.readingTime,
                        color: 'text-primary',
                        defaultMsg: 'Reading Time',
                      },
                      {
                        label: 'examclock.setup.exam',
                        field: 'examTime' as const,
                        val: exam.examTime,
                        color: 'text-emerald-500',
                        defaultMsg: 'Exam Time',
                      },
                      {
                        label: 'examclock.setup.warning',
                        field: 'warningTime' as const,
                        val: exam.warningTime,
                        color: 'text-caution',
                        defaultMsg: 'Warning Time',
                      },
                    ].map((item) => (
                      <div key={item.label} className="space-y-1.5 text-center">
                        <label className="text-[10px] font-black text-text/55 uppercase tracking-widest block truncate">
                          <FormattedMessage id={item.label} defaultMessage={item.defaultMsg} />
                        </label>
                        <input
                          type="number"
                          min={0}
                          aria-label={`${getExamDisplayName(exam, idx)} ${item.defaultMsg}`}
                          value={item.val}
                          onChange={(e) =>
                            updateExamField(
                              idx,
                              item.field,
                              Math.max(0, parseInt(e.target.value, 10) || 0)
                            )
                          }
                          className={`w-full bg-surface border-2 border-border focus:border-primary rounded-xl font-black ${item.color} text-center outline-none transition-all tabular-nums italic leading-none ${
                            isCompact ? 'p-2.5 text-lg lg:text-xl' : 'p-3 text-xl lg:text-2xl'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Setup preview of combined reading (left) + exam (right) timeline */}
          {isMultiExam && (
            <CombinedExamTimeline
              timeline={setupPreviewTimeline}
              phase="setup"
              readingRemainingSec={maxReadingSec}
              focusExamIndices={[]}
              isSetupPreview
            />
          )}

          {/* Auto-start checkbox */}
          <div className="flex items-center justify-center pt-1">
            <label className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-surface-muted border-2 border-border cursor-pointer select-none hover:border-primary/40 transition-colors">
              <input
                type="checkbox"
                checked={autoStartExam}
                onChange={(e) => {
                  setAutoStartExam(e.target.checked);
                  audioEngine.playTick(settings.soundTheme);
                }}
                className="w-5 h-5 accent-primary rounded cursor-pointer"
              />
              <span className="text-xs lg:text-sm font-black uppercase tracking-wider text-text">
                <FormattedMessage
                  id="examclock.setup.auto_start"
                  defaultMessage="Auto-start exam after reading"
                />
              </span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 lg:gap-4 max-w-2xl mx-auto w-full">
            <button
              type="button"
              onClick={startReading}
              className="flex-1 h-14 lg:h-16 bg-surface border-2 border-primary/40 text-primary hover:bg-primary hover:text-white rounded-2xl lg:rounded-[1.5rem] font-black text-sm lg:text-base uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-2 group"
            >
              <History size={16} className="group-hover:rotate-180 transition-transform duration-500" />
              <FormattedMessage id="examclock.setup.start_reading" defaultMessage="Start Reading" />
            </button>
            <button
              type="button"
              onClick={startExam}
              className="flex-1 h-14 lg:h-16 bg-primary text-white rounded-2xl lg:rounded-[1.5rem] font-black text-sm lg:text-base uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-2 hover:bg-primary/90"
            >
              <Play size={16} fill="currentColor" />
              <FormattedMessage id="examclock.setup.skip_reading" defaultMessage="Skip to Exam" />
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="active"
          initial={{ opacity: 0, scale: 1.02, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="w-full max-w-[1100px] space-y-5 flex flex-col items-center relative z-10 px-3 md:px-8 py-4"
        >
          {/* Explicit Finishing / Finished Banners */}
          {showAlertBanner && (
            <div
              data-testid="examclock-alert-banner"
              className="w-full flex flex-col gap-2"
            >
              {examSummary.finishedExams.map((item) => {
                const displayName = getExamDisplayName(item.exam, item.index);
                return (
                  <div
                    key={`fin-${item.exam.id}`}
                    className="w-full px-5 py-3 rounded-2xl bg-emerald-500 text-white font-black uppercase tracking-wider text-sm md:text-base flex items-center justify-center gap-2.5"
                  >
                    <CheckCircle2 size={20} />
                    <FormattedMessage
                      id="examclock.alert.finished"
                      defaultMessage="{name} — Finished!"
                      values={{ name: displayName }}
                    />
                  </div>
                );
              })}
              {examSummary.warningExams.map((item) => {
                const displayName = getExamDisplayName(item.exam, item.index);
                return (
                  <div
                    key={`warn-${item.exam.id}`}
                    className="w-full px-5 py-3 rounded-2xl bg-caution text-white font-black uppercase tracking-wider text-sm md:text-base flex items-center justify-center gap-2.5 animate-pulse"
                  >
                    <AlertTriangle size={20} />
                    <FormattedMessage
                      id="examclock.alert.finishing"
                      defaultMessage="{name} — Finishing Soon ({time} left)"
                      values={{ name: displayName, time: formatTime(item.remainingSec) }}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Single Main Timer Card */}
          <div
            data-testid="examclock-main-timer"
            className={`w-full bg-surface rounded-[2.5rem] border-4 p-6 lg:p-10 flex flex-col items-center justify-center gap-4 relative overflow-hidden transition-colors duration-300 ${
              isMainWarning
                ? 'border-caution bg-caution-bg/20'
                : isMainFinished
                ? 'border-emerald-500 bg-emerald-500/5'
                : 'border-primary/80'
            }`}
          >
            <div className="tool-grid-bg opacity-10 pointer-events-none" />

            {/* Status Pill */}
            <div className="flex items-center gap-2 relative z-10">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isMainWarning
                    ? 'bg-caution animate-ping'
                    : isMainFinished
                    ? 'bg-emerald-500'
                    : phase === 'paused'
                    ? 'bg-amber-500'
                    : 'bg-primary'
                }`}
              />
              <span className="text-xs font-black text-text/70 uppercase tracking-[0.25em]">
                {mainStatusLabel}
              </span>
            </div>

            {/* Primary Exam Name(s) */}
            {!isMultiExam ? (
              <div className="relative w-full max-w-md z-10 flex items-center justify-center">
                <input
                  type="text"
                  aria-label={intl.formatMessage(
                    { id: 'examclock.setup.name_for', defaultMessage: 'Exam {n} Name' },
                    { n: 1 }
                  )}
                  value={activeExams[0].name}
                  onChange={(e) => updateExamField(0, 'name', e.target.value)}
                  className="w-full px-8 py-1.5 bg-transparent hover:bg-surface-muted/60 focus:bg-surface-muted border-2 border-transparent hover:border-border focus:border-primary rounded-2xl text-2xl lg:text-4xl font-black text-text text-center uppercase tracking-tighter outline-none transition-all italic"
                />
                <Pencil
                  size={15}
                  className="absolute right-2.5 text-text/30 pointer-events-none"
                />
              </div>
            ) : (
              <div className="text-center space-y-1.5 relative z-10">
                <h2
                  data-testid="examclock-focus-names"
                  className="text-2xl sm:text-3xl lg:text-5xl font-black text-text uppercase tracking-tighter leading-none"
                >
                  {primaryFocusNames}
                </h2>
                {otherExamNamesList.length > 0 && (
                  <p
                    data-testid="examclock-other-names"
                    className="text-sm lg:text-lg font-bold text-text/55 uppercase tracking-wide"
                  >
                    {otherExamNamesList.join(' · ')}
                  </p>
                )}
              </div>
            )}

            {/* Single Large Countdown */}
            <div
              data-testid="examclock-main-time"
              className={`font-medium tabular-nums tracking-tighter leading-none transition-transform duration-300 relative z-10 text-[4.5rem] sm:text-[6.5rem] md:text-[8.5rem] lg:text-[10.5rem] ${
                isMainWarning
                  ? 'text-caution scale-105'
                  : isMainFinished
                  ? 'text-emerald-600'
                  : 'text-text'
              }`}
            >
              {formatTime(mainTimerSeconds)}
            </div>
          </div>

          {/* Combined Reading (Left) + Exam (Right) Real-Time Progress Panel Directly Under Timer */}
          <CombinedExamTimeline
            timeline={combinedTimeline}
            phase={phase}
            readingRemainingSec={readingRemainingSec}
            focusExamIndices={focusExamIndices}
            onEditName={handleEditExamName}
          />

          {/* Active Phase Controls */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
            {(phase === 'reading' || phase === 'exam') && (
              <button
                type="button"
                onClick={() => {
                  setIsTimerPaused((p) => !p);
                  audioEngine.playTick(settings.soundTheme);
                }}
                className="px-6 py-4 bg-surface border-2 border-border hover:border-primary/50 text-text rounded-2xl font-black text-sm lg:text-base uppercase tracking-widest flex items-center gap-2.5 transition-all active:scale-95"
              >
                {isTimerPaused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}
                {isTimerPaused ? (
                  <FormattedMessage id="examclock.active.resume" defaultMessage="Resume" />
                ) : (
                  <FormattedMessage id="examclock.active.pause" defaultMessage="Pause" />
                )}
              </button>
            )}

            {phase === 'reading' && (
              <button
                type="button"
                onClick={() => {
                  if (autoStartExam) {
                    startExam();
                  } else {
                    setPhase('paused');
                    setIsTimerPaused(false);
                    setElapsedExamSec(0);
                    audioEngine.playTick(settings.soundTheme);
                  }
                }}
                className="px-8 py-4 bg-surface border-2 border-warning-border text-warning hover:bg-amber-600 hover:text-white rounded-2xl font-black text-sm lg:text-base uppercase tracking-widest flex items-center gap-2.5 transition-all active:scale-95"
              >
                <FormattedMessage id="examclock.active.skip_reading" defaultMessage="Skip Reading" />
              </button>
            )}

            {phase === 'paused' && (
              <button
                type="button"
                onClick={startExam}
                className="px-10 py-5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-[2rem] font-black text-lg lg:text-xl uppercase tracking-widest flex items-center gap-3 transition-all active:scale-95 animate-pulse"
              >
                <Play size={22} fill="white" strokeWidth={0} />
                <FormattedMessage id="examclock.active.start_exam" defaultMessage="Start Exam" />
              </button>
            )}

            {phase === 'finished' && (
              <button
                type="button"
                onClick={reset}
                className="px-10 py-5 bg-primary hover:bg-primary/90 text-white rounded-[2rem] font-black text-lg uppercase tracking-widest flex items-center gap-3 transition-all active:scale-95"
              >
                <RotateCcw size={20} />
                <FormattedMessage id="examclock.active.reset" defaultMessage="Reset Exam" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </ToolPanel>
  );
};
