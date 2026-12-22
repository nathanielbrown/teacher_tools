import { shuffle } from '@utils';
import type {
  ClockTime,
  TellingTimeSettings,
  TimeDifficulty,
  TimePracticeMode,
  TimeQuestion,
  TimeWordDescriptor,
} from './types';

export const DEFAULT_TELLING_TIME_SETTINGS: TellingTimeSettings = {
  mode: 'read',
  difficulty: 'quarter',
  showMinuteHelpers: true,
  showPastTo: true,
  showWords: true,
  is24Hour: false,
  gearedHands: true,
  bestScore: 0,
};

export const DIFFICULTY_LEVELS: TimeDifficulty[] = [
  'oclock',
  'half',
  'quarter',
  'five',
  'minute',
];

export const TIME_MODES: TimePracticeMode[] = ['read', 'set', 'elapsed'];

const MINUTES_PER_DAY = 24 * 60;

export const getAllowedMinutes = (difficulty: TimeDifficulty): number[] => {
  switch (difficulty) {
    case 'oclock':
      return [0];
    case 'half':
      return [0, 30];
    case 'quarter':
      return [0, 15, 30, 45];
    case 'five':
      return Array.from({ length: 12 }, (_, i) => i * 5);
    case 'minute':
      return Array.from({ length: 60 }, (_, i) => i);
  }
};

export const normalizeClockTime = (hours: number, minutes: number): ClockTime => {
  const total = Math.round(hours) * 60 + Math.round(minutes);
  const wrapped = ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return {
    hours: Math.floor(wrapped / 60),
    minutes: wrapped % 60,
  };
};

export const addMinutes = (time: ClockTime, deltaMinutes: number): ClockTime =>
  normalizeClockTime(time.hours, time.minutes + deltaMinutes);

export const to12Hour = (hours: number): number => {
  const mod = ((Math.round(hours) % 12) + 12) % 12;
  return mod === 0 ? 12 : mod;
};

export const formatDigitalTime = (time: ClockTime, is24Hour: boolean): string => {
  const mm = String(time.minutes).padStart(2, '0');
  if (is24Hour) {
    const hh = String(((time.hours % 24) + 24) % 24).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  return `${to12Hour(time.hours)}:${mm}`;
};

export const describeTimeInWords = (time: ClockTime): TimeWordDescriptor => {
  const h = ((time.hours % 24) + 24) % 24;
  const m = ((time.minutes % 60) + 60) % 60;

  if (m === 0) return { kind: 'oclock', hour: to12Hour(h) };
  if (m === 15) return { kind: 'quarterPast', hour: to12Hour(h) };
  if (m === 30) return { kind: 'halfPast', hour: to12Hour(h) };
  if (m === 45) return { kind: 'quarterTo', hour: to12Hour((h + 1) % 24) };
  if (m < 30) return { kind: 'past', hour: to12Hour(h), minutes: m };
  return { kind: 'to', hour: to12Hour((h + 1) % 24), minutes: 60 - m };
};

export const formatElapsedJump = (deltaMinutes: number): string => {
  const sign = deltaMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(deltaMinutes);
  const hrs = Math.floor(abs / 60);
  const mins = abs % 60;
  if (hrs > 0 && mins > 0) return `${sign}${hrs} hr ${mins} min`;
  if (hrs > 0) return `${sign}${hrs} hr`;
  return `${sign}${mins} min`;
};

export const isAnalogueTimeEqual = (a: ClockTime, b: ClockTime): boolean =>
  ((a.hours % 12) + 12) % 12 === ((b.hours % 12) + 12) % 12 &&
  a.minutes === b.minutes;

export const isExactTimeEqual = (
  a: ClockTime,
  b: ClockTime,
  is24Hour: boolean
): boolean => {
  if (is24Hour) {
    return (
      ((a.hours % 24) + 24) % 24 === ((b.hours % 24) + 24) % 24 &&
      a.minutes === b.minutes
    );
  }
  return isAnalogueTimeEqual(a, b);
};

export const getHandAngles = (
  time: ClockTime
): { hourDeg: number; minuteDeg: number } => {
  const hour12 = ((time.hours % 12) + 12) % 12;
  const minute = ((time.minutes % 60) + 60) % 60;
  return {
    minuteDeg: minute * 6,
    hourDeg: (hour12 + minute / 60) * 30,
  };
};

/**
 * Updates a clock time when dragging the minute hand to `newMinute` (0..59).
 * When `geared` is true, crossing 12 smoothly advances or rewinds the hour hand.
 */
export const applyMinuteDrag = (
  current: ClockTime,
  newMinute: number,
  geared: boolean
): ClockTime => {
  const safeMinute = ((Math.round(newMinute) % 60) + 60) % 60;
  if (!geared) {
    return { hours: current.hours, minutes: safeMinute };
  }
  const rawDelta = ((safeMinute - current.minutes + 90) % 60) - 30;
  return addMinutes(current, rawDelta);
};

const pickRandom = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const generateRandomTime = (
  difficulty: TimeDifficulty,
  is24Hour: boolean
): ClockTime => {
  const hour = is24Hour
    ? Math.floor(Math.random() * 24)
    : Math.floor(Math.random() * 12);
  const minutes = pickRandom(getAllowedMinutes(difficulty));
  return { hours: hour, minutes };
};

export const generateDistractors = (
  target: ClockTime,
  difficulty: TimeDifficulty,
  is24Hour: boolean
): ClockTime[] => {
  const choices: ClockTime[] = [target];
  const exists = (candidate: ClockTime) =>
    choices.some((c) => isExactTimeEqual(c, candidate, is24Hour));

  const tryAdd = (candidate: ClockTime) => {
    const normalized = is24Hour
      ? normalizeClockTime(candidate.hours, candidate.minutes)
      : {
          hours: ((candidate.hours % 12) + 12) % 12,
          minutes: ((candidate.minutes % 60) + 60) % 60,
        };
    if (!exists(normalized) && choices.length < 4) {
      choices.push(normalized);
    }
  };

  // Common student mistakes: +/- 1 hour, swapped hour/minute reading, shifted minutes
  const minuteShifts =
    difficulty === 'oclock'
      ? [0]
      : difficulty === 'half'
      ? [30]
      : difficulty === 'quarter'
      ? [15, -15, 30]
      : difficulty === 'five'
      ? [5, -5, 10, -10, 15, -15, 30]
      : [1, -1, 5, -5, 10, 15, -15];

  // Try swapped hands when meaningful (e.g. 3:20 -> 4:15)
  const swappedMinute = to12Hour(target.hours) === 12 ? 0 : to12Hour(target.hours) * 5;
  const swappedHour = Math.round(target.minutes / 5) % 12;
  if (swappedMinute !== target.minutes || swappedHour !== target.hours % 12) {
    tryAdd({
      hours: is24Hour && target.hours >= 12 ? swappedHour + 12 : swappedHour,
      minutes: difficulty === 'oclock' ? 0 : swappedMinute,
    });
  }

  for (const candidate of shuffle([
    addMinutes(target, 60),
    addMinutes(target, -60),
    addMinutes(target, 120),
    ...minuteShifts.filter((s) => s !== 0).map((s) => addMinutes(target, s)),
  ])) {
    tryAdd(candidate);
    if (choices.length >= 4) break;
  }

  // Fallback fill to guarantee 4 unique options
  let guard = 0;
  while (choices.length < 4 && guard < 40) {
    guard++;
    tryAdd(generateRandomTime(difficulty, is24Hour));
  }

  return shuffle(choices);
};

export const generateElapsedDelta = (difficulty: TimeDifficulty): number => {
  switch (difficulty) {
    case 'oclock':
      return pickRandom([60, 120, 180, -60, -120]);
    case 'half':
      return pickRandom([30, 60, 90, 120, -30, -60]);
    case 'quarter':
      return pickRandom([15, 30, 45, 60, 75, -15, -30, -45]);
    case 'five':
      return pickRandom([10, 15, 20, 25, 35, 45, 50, 75, -15, -20, -30]);
    case 'minute': {
      const magnitude = 12 + Math.floor(Math.random() * 74); // 12..85 min
      return Math.random() < 0.75 ? magnitude : -magnitude;
    }
  }
};

export const generateTimeQuestions = (
  mode: TimePracticeMode,
  difficulty: TimeDifficulty,
  is24Hour: boolean,
  count = 10
): TimeQuestion[] => {
  const questions: TimeQuestion[] = [];
  let prevTarget: ClockTime | null = null;

  for (let i = 0; i < count; i++) {
    let target = generateRandomTime(difficulty, is24Hour);
    let attempts = 0;
    while (
      prevTarget &&
      isExactTimeEqual(target, prevTarget, is24Hour) &&
      attempts < 20
    ) {
      target = generateRandomTime(difficulty, is24Hour);
      attempts++;
    }

    if (mode === 'read') {
      questions.push({
        id: i + 1,
        target,
        choices: generateDistractors(target, difficulty, is24Hour),
      });
    } else if (mode === 'elapsed') {
      const startTime = generateRandomTime(difficulty, is24Hour);
      const deltaMinutes = generateElapsedDelta(difficulty);
      const endTime = addMinutes(startTime, deltaMinutes);
      target = is24Hour
        ? endTime
        : { hours: endTime.hours % 12, minutes: endTime.minutes };
      questions.push({
        id: i + 1,
        startTime,
        deltaMinutes,
        target,
      });
    } else {
      questions.push({
        id: i + 1,
        target,
      });
    }

    prevTarget = target;
  }

  return questions;
};

export const getSampleTimeForDifficulty = (difficulty: TimeDifficulty): ClockTime => {
  switch (difficulty) {
    case 'oclock':
      return { hours: 3, minutes: 0 };
    case 'half':
      return { hours: 7, minutes: 30 };
    case 'quarter':
      return { hours: 10, minutes: 15 };
    case 'five':
      return { hours: 2, minutes: 40 };
    case 'minute':
      return { hours: 4, minutes: 23 };
  }
};
