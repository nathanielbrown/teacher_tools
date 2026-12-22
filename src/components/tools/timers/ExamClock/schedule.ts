export interface ExamConfig {
  id: string;
  name: string;
  readingTime: number;
  examTime: number;
  warningTime: number;
}

export type ExamCount = 1 | 2 | 3 | 4;

export type ExamPhase = 'setup' | 'reading' | 'paused' | 'exam' | 'finished';

export type ExamReadingStatus = 'none' | 'waiting' | 'reading' | 'done';

export interface ExamReadingState {
  exam: ExamConfig;
  index: number;
  readingSec: number;
  startsInSec: number;
  remainingSec: number;
  barStartPct: number;
  barWidthPct: number;
  status: ExamReadingStatus;
}

export interface ReadingScheduleSummary {
  maxReadingSec: number;
  elapsedReadingSec: number;
  playheadPct: number;
  items: ExamReadingState[];
  readingNowItems: ExamReadingState[];
  waitingItems: ExamReadingState[];
}

export type ExamRunStatus = 'running' | 'warning' | 'finished';

export interface ExamRunState {
  exam: ExamConfig;
  index: number;
  totalSec: number;
  remainingSec: number;
  warningSec: number;
  status: ExamRunStatus;
}

export interface ExamScheduleSummary {
  items: ExamRunState[];
  sortedItems: ExamRunState[];
  unfinishedItems: ExamRunState[];
  nextFinishRemainingSec: number;
  focusExams: ExamRunState[];
  otherUnfinishedExams: ExamRunState[];
  isFocusWarning: boolean;
  warningExams: ExamRunState[];
  finishedExams: ExamRunState[];
  allFinished: boolean;
}

export const createDefaultExams = (): [ExamConfig, ExamConfig, ExamConfig, ExamConfig] => [
  { id: 'exam-1', name: 'Exam 1', readingTime: 10, examTime: 60, warningTime: 5 },
  { id: 'exam-2', name: 'Exam 2', readingTime: 5, examTime: 90, warningTime: 10 },
  { id: 'exam-3', name: 'Exam 3', readingTime: 5, examTime: 120, warningTime: 10 },
  { id: 'exam-4', name: 'Exam 4', readingTime: 0, examTime: 45, warningTime: 5 },
];

export const normalizeExams = (
  stored: unknown
): [ExamConfig, ExamConfig, ExamConfig, ExamConfig] => {
  const defaults = createDefaultExams();
  if (!Array.isArray(stored)) return defaults;

  const mergeOne = (idx: number): ExamConfig => {
    const raw = stored[idx];
    if (!raw || typeof raw !== 'object') return defaults[idx];
    const candidate = raw as Partial<ExamConfig>;
    return {
      id: typeof candidate.id === 'string' && candidate.id ? candidate.id : defaults[idx].id,
      name: typeof candidate.name === 'string' ? candidate.name : defaults[idx].name,
      readingTime:
        typeof candidate.readingTime === 'number' && Number.isFinite(candidate.readingTime)
          ? Math.max(0, candidate.readingTime)
          : defaults[idx].readingTime,
      examTime:
        typeof candidate.examTime === 'number' && Number.isFinite(candidate.examTime)
          ? Math.max(0, candidate.examTime)
          : defaults[idx].examTime,
      warningTime:
        typeof candidate.warningTime === 'number' && Number.isFinite(candidate.warningTime)
          ? Math.max(0, candidate.warningTime)
          : defaults[idx].warningTime,
    };
  };

  return [mergeOne(0), mergeOne(1), mergeOne(2), mergeOne(3)];
};

export const getMaxReadingSec = (exams: readonly ExamConfig[]): number =>
  Math.max(0, ...exams.map((exam) => Math.max(0, exam.readingTime) * 60));

export const getMaxExamSec = (exams: readonly ExamConfig[]): number =>
  Math.max(0, ...exams.map((exam) => Math.max(0, exam.examTime) * 60));

export interface ExamTimelineItem {
  exam: ExamConfig;
  index: number;
  readItem: ExamReadingState;
  examItem: ExamRunState;
  readBarLeftPct: number;
  readBarWidthPct: number;
  readingProgressPct: number;
  examBarLeftPct: number;
  examBarWidthPct: number;
  warningZoneWidthPct: number;
  examProgressPct: number;
}

export interface CombinedTimelineSummary {
  maxReadingSec: number;
  maxExamSec: number;
  splitPct: number;
  playheadPct: number;
  items: ExamTimelineItem[];
}

/**
 * Computes synced reading timeline states so all exams finish reading at the exact same moment (Exam Start).
 */
export const computeReadingStates = (
  exams: readonly ExamConfig[],
  readingRemainingSec: number
): ReadingScheduleSummary => {
  const maxReadingSec = getMaxReadingSec(exams);
  const clampedRemaining = Math.max(0, Math.min(maxReadingSec, readingRemainingSec));
  const elapsedReadingSec = Math.max(0, maxReadingSec - clampedRemaining);
  const playheadPct =
    maxReadingSec > 0 ? Math.min(100, (elapsedReadingSec / maxReadingSec) * 100) : 100;

  const items: ExamReadingState[] = exams.map((exam, index) => {
    const readingSec = Math.max(0, exam.readingTime) * 60;
    const barWidthPct = maxReadingSec > 0 ? (readingSec / maxReadingSec) * 100 : 0;
    const barStartPct = Math.max(0, 100 - barWidthPct);
    const startsInSec = Math.max(0, clampedRemaining - readingSec);

    let status: ExamReadingStatus;
    if (readingSec === 0) {
      status = 'none';
    } else if (clampedRemaining <= 0) {
      status = 'done';
    } else if (clampedRemaining > readingSec) {
      status = 'waiting';
    } else {
      status = 'reading';
    }

    return {
      exam,
      index,
      readingSec,
      startsInSec,
      remainingSec: status === 'reading' ? clampedRemaining : readingSec,
      barStartPct,
      barWidthPct,
      status,
    };
  });

  const readingNowItems = items.filter((item) => item.status === 'reading');
  const waitingItems = items.filter(
    (item) => item.status === 'waiting' || item.status === 'none'
  );

  return {
    maxReadingSec,
    elapsedReadingSec,
    playheadPct,
    items,
    readingNowItems,
    waitingItems,
  };
};

/**
 * Computes synced exam countdown states from shared elapsed seconds,
 * focusing on the next exam(s) to finish while tracking all other exams.
 */
export const computeExamStates = (
  exams: readonly ExamConfig[],
  elapsedExamSec: number
): ExamScheduleSummary => {
  const safeElapsed = Math.max(0, elapsedExamSec);

  const items: ExamRunState[] = exams.map((exam, index) => {
    const totalSec = Math.max(0, exam.examTime) * 60;
    const remainingSec = Math.max(0, totalSec - safeElapsed);
    const warningSec = Math.max(0, exam.warningTime) * 60;

    let status: ExamRunStatus;
    if (remainingSec <= 0) {
      status = 'finished';
    } else if (remainingSec <= warningSec) {
      status = 'warning';
    } else {
      status = 'running';
    }

    return {
      exam,
      index,
      totalSec,
      remainingSec,
      warningSec,
      status,
    };
  });

  const sortedItems = [...items].sort((a, b) =>
    a.totalSec !== b.totalSec ? a.totalSec - b.totalSec : a.index - b.index
  );
  const unfinishedItems = sortedItems.filter((item) => item.status !== 'finished');
  const nextFinishRemainingSec =
    unfinishedItems.length > 0 ? unfinishedItems[0].remainingSec : 0;
  const focusExams = unfinishedItems.filter(
    (item) => item.remainingSec === nextFinishRemainingSec
  );
  const otherUnfinishedExams = unfinishedItems.filter(
    (item) => item.remainingSec > nextFinishRemainingSec
  );
  const isFocusWarning = focusExams.some((item) => item.status === 'warning');

  const warningExams = items.filter((item) => item.status === 'warning');
  const finishedExams = items.filter((item) => item.status === 'finished');
  const allFinished = items.length > 0 && finishedExams.length === items.length;

  return {
    items,
    sortedItems,
    unfinishedItems,
    nextFinishRemainingSec,
    focusExams,
    otherUnfinishedExams,
    isFocusWarning,
    warningExams,
    finishedExams,
    allFinished,
  };
};

/**
 * Computes combined left-reading / right-exam progress bar geometry and real-time fill percentages.
 */
export const computeCombinedTimeline = (
  exams: readonly ExamConfig[],
  phase: ExamPhase,
  readingRemainingSec: number,
  elapsedExamSec: number
): CombinedTimelineSummary => {
  const maxReadingSec = getMaxReadingSec(exams);
  const maxExamSec = getMaxExamSec(exams);
  const splitPct = maxReadingSec > 0 ? 30 : 0;
  const examZonePct = 100 - splitPct;

  const readingSummary = computeReadingStates(exams, readingRemainingSec);
  const examSummary = computeExamStates(exams, elapsedExamSec);

  const playheadPct = (() => {
    if (phase === 'setup') return 0;
    if (phase === 'reading') return (readingSummary.playheadPct / 100) * splitPct;
    if (phase === 'paused') return splitPct;
    if (phase === 'finished') return 100;
    const examFrac =
      maxExamSec > 0 ? Math.min(1, Math.max(0, elapsedExamSec) / maxExamSec) : 1;
    return splitPct + examFrac * examZonePct;
  })();

  const items: ExamTimelineItem[] = examSummary.sortedItems.map((examItem) => {
    const readItem = readingSummary.items[examItem.index];
    const readBarWidthPct =
      maxReadingSec > 0 ? (readItem.readingSec / maxReadingSec) * splitPct : 0;
    const readBarLeftPct = Math.max(0, splitPct - readBarWidthPct);

    const readingProgressPct = (() => {
      if (readItem.readingSec === 0 || phase === 'setup') return 0;
      if (phase === 'reading') {
        if (readItem.status === 'waiting') return 0;
        if (readItem.status === 'done') return 100;
        return Math.min(
          100,
          Math.max(0, ((readItem.readingSec - readItem.remainingSec) / readItem.readingSec) * 100)
        );
      }
      return 100;
    })();

    const examBarLeftPct = splitPct;
    const examBarWidthPct =
      maxExamSec > 0 ? (examItem.totalSec / maxExamSec) * examZonePct : 0;
    const warningZoneWidthPct =
      examItem.totalSec > 0
        ? Math.min(100, (examItem.warningSec / examItem.totalSec) * 100)
        : 0;

    const examProgressPct = (() => {
      if (phase === 'setup' || phase === 'reading' || phase === 'paused') return 0;
      if (phase === 'finished' || examItem.totalSec <= 0) return 100;
      return Math.min(
        100,
        Math.max(0, (Math.max(0, elapsedExamSec) / examItem.totalSec) * 100)
      );
    })();

    return {
      exam: examItem.exam,
      index: examItem.index,
      readItem,
      examItem,
      readBarLeftPct,
      readBarWidthPct,
      readingProgressPct,
      examBarLeftPct,
      examBarWidthPct,
      warningZoneWidthPct,
      examProgressPct,
    };
  });

  return {
    maxReadingSec,
    maxExamSec,
    splitPct,
    playheadPct,
    items,
  };
};
