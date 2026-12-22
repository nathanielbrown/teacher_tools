import { describe, it, expect } from 'vitest';
import {
  DIFFICULTY_LEVELS,
  TIME_MODES,
  addMinutes,
  applyMinuteDrag,
  describeTimeInWords,
  formatDigitalTime,
  formatElapsedJump,
  generateDistractors,
  generateTimeQuestions,
  getAllowedMinutes,
  getHandAngles,
  isExactTimeEqual,
  normalizeClockTime,
} from '../components/tools/math/TellingTime/timeLogic';

describe('TellingTime logic', () => {
  it('returns curriculum-appropriate minute intervals per difficulty', () => {
    expect(getAllowedMinutes('oclock')).toEqual([0]);
    expect(getAllowedMinutes('half')).toEqual([0, 30]);
    expect(getAllowedMinutes('quarter')).toEqual([0, 15, 30, 45]);
    expect(getAllowedMinutes('five')).toHaveLength(12);
    expect(getAllowedMinutes('minute')).toHaveLength(60);
  });

  it('normalizes and adds minutes cleanly across midnight', () => {
    expect(normalizeClockTime(25, 65)).toEqual({ hours: 2, minutes: 5 });
    expect(normalizeClockTime(-1, -15)).toEqual({ hours: 22, minutes: 45 });
    expect(addMinutes({ hours: 23, minutes: 50 }, 20)).toEqual({ hours: 0, minutes: 10 });
    expect(addMinutes({ hours: 0, minutes: 10 }, -20)).toEqual({ hours: 23, minutes: 50 });
  });

  it('formats 12-hour and 24-hour digital times accurately', () => {
    expect(formatDigitalTime({ hours: 0, minutes: 5 }, false)).toBe('12:05');
    expect(formatDigitalTime({ hours: 0, minutes: 5 }, true)).toBe('00:05');
    expect(formatDigitalTime({ hours: 15, minutes: 45 }, false)).toBe('3:45');
    expect(formatDigitalTime({ hours: 15, minutes: 45 }, true)).toBe('15:45');
  });

  it('describes times in words for o’clock, quarter, half, past, and to', () => {
    expect(describeTimeInWords({ hours: 3, minutes: 0 })).toEqual({ kind: 'oclock', hour: 3 });
    expect(describeTimeInWords({ hours: 7, minutes: 15 })).toEqual({
      kind: 'quarterPast',
      hour: 7,
    });
    expect(describeTimeInWords({ hours: 11, minutes: 30 })).toEqual({
      kind: 'halfPast',
      hour: 11,
    });
    expect(describeTimeInWords({ hours: 12, minutes: 45 })).toEqual({
      kind: 'quarterTo',
      hour: 1,
    });
    expect(describeTimeInWords({ hours: 4, minutes: 10 })).toEqual({
      kind: 'past',
      hour: 4,
      minutes: 10,
    });
    expect(describeTimeInWords({ hours: 4, minutes: 50 })).toEqual({
      kind: 'to',
      hour: 5,
      minutes: 10,
    });
  });

  it('computes hand angles and handles geared vs ungeared minute drag wrap-around', () => {
    expect(getHandAngles({ hours: 3, minutes: 30 })).toEqual({
      hourDeg: 105,
      minuteDeg: 180,
    });

    // Forward across 12 with geared hands advances the hour
    expect(applyMinuteDrag({ hours: 3, minutes: 55 }, 5, true)).toEqual({
      hours: 4,
      minutes: 5,
    });
    // Backward across 12 with geared hands rewinds the hour
    expect(applyMinuteDrag({ hours: 4, minutes: 5 }, 55, true)).toEqual({
      hours: 3,
      minutes: 55,
    });
    // Ungeared leaves the hour untouched
    expect(applyMinuteDrag({ hours: 3, minutes: 55 }, 5, false)).toEqual({
      hours: 3,
      minutes: 5,
    });
  });

  it('formats elapsed jumps clearly', () => {
    expect(formatElapsedJump(30)).toBe('+30 min');
    expect(formatElapsedJump(-15)).toBe('-15 min');
    expect(formatElapsedJump(60)).toBe('+1 hr');
    expect(formatElapsedJump(75)).toBe('+1 hr 15 min');
  });

  it('generates 4 unique distractors including the target', () => {
    for (const diff of DIFFICULTY_LEVELS) {
      const target = { hours: 14, minutes: diff === 'oclock' ? 0 : diff === 'half' ? 30 : 15 };
      const choices = generateDistractors(target, diff, true);
      expect(choices).toHaveLength(4);
      expect(choices.some((c) => isExactTimeEqual(c, target, true))).toBe(true);

      const keys = new Set(choices.map((c) => `${c.hours}:${c.minutes}`));
      expect(keys.size).toBe(4);
    }
  });

  it('generates valid question sets for all 3 modes and 5 difficulty levels', () => {
    for (const mode of TIME_MODES) {
      for (const diff of DIFFICULTY_LEVELS) {
        const questions = generateTimeQuestions(mode, diff, false, 10);
        expect(questions).toHaveLength(10);
        for (const q of questions) {
          if (mode === 'read') {
            expect(q.choices).toHaveLength(4);
          }
          if (mode === 'elapsed') {
            expect(q.startTime).toBeDefined();
            expect(q.deltaMinutes).toBeDefined();
            const expected = addMinutes(q.startTime!, q.deltaMinutes!);
            expect(isExactTimeEqual(expected, q.target, false)).toBe(true);
          }
        }
      }
    }
  });
});
