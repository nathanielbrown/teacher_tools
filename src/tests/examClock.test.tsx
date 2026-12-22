import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { IntlProvider } from 'react-intl';
import enMessages from '../i18n/en.json';
import { SettingsProvider } from '../contexts/SettingsContext';
import { HeaderProvider } from '../contexts/HeaderContext';
import { storage } from '@utils';
import { ExamClock } from '../components/tools/timers/ExamClock';
import {
  computeReadingStates,
  computeExamStates,
  computeCombinedTimeline,
  createDefaultExams,
  normalizeExams,
} from '../components/tools/timers/ExamClock/schedule';

const renderExamClock = () =>
  render(
    <SettingsProvider>
      <HeaderProvider>
        <IntlProvider locale="en" messages={enMessages} defaultLocale="en">
          <ExamClock />
        </IntlProvider>
      </HeaderProvider>
    </SettingsProvider>
  );

describe('ExamClock schedule helpers', () => {
  it('supports 4 default exams and normalizes legacy stored arrays', () => {
    const defaults = createDefaultExams();
    expect(defaults).toHaveLength(4);
    expect(defaults.map((e) => e.name)).toEqual(['Exam 1', 'Exam 2', 'Exam 3', 'Exam 4']);

    const upgraded = normalizeExams([
      { id: 'exam-1', name: 'Biology', readingTime: 8, examTime: 50, warningTime: 5 },
      { id: 'exam-2', name: 'Chemistry', readingTime: 4, examTime: 75, warningTime: 10 },
    ]);
    expect(upgraded).toHaveLength(4);
    expect(upgraded[0].name).toBe('Biology');
    expect(upgraded[1].name).toBe('Chemistry');
    expect(upgraded[2].name).toBe('Exam 3');
    expect(upgraded[3].name).toBe('Exam 4');
  });

  it('aligns reading times so all exams finish reading and start writing in sync', () => {
    const exams = [
      { id: 'exam-1', name: 'Maths', readingTime: 10, examTime: 60, warningTime: 5 },
      { id: 'exam-2', name: 'Science', readingTime: 5, examTime: 90, warningTime: 10 },
      { id: 'exam-3', name: 'History', readingTime: 0, examTime: 120, warningTime: 10 },
    ];

    const start = computeReadingStates(exams, 600);
    expect(start.maxReadingSec).toBe(600);
    expect(start.readingNowItems.map((i) => i.exam.name)).toEqual(['Maths']);
    expect(start.waitingItems.map((i) => i.exam.name)).toEqual(['Science', 'History']);
    expect(start.items[1]).toMatchObject({
      status: 'waiting',
      barStartPct: 50,
      barWidthPct: 50,
    });
    expect(start.items[2].status).toBe('none');

    const mid = computeReadingStates(exams, 300);
    expect(mid.readingNowItems.map((i) => i.exam.name)).toEqual(['Maths', 'Science']);
  });

  it('computes single-timer focus, ties, sorted order, and transitions straight into the next exam', () => {
    const exams = [
      { id: 'exam-1', name: 'History', readingTime: 5, examTime: 3, warningTime: 1 },
      { id: 'exam-2', name: 'Maths', readingTime: 5, examTime: 1, warningTime: 1 },
      { id: 'exam-3', name: 'Art', readingTime: 5, examTime: 1, warningTime: 1 },
      { id: 'exam-4', name: 'Science', readingTime: 5, examTime: 5, warningTime: 1 },
    ];

    const first = computeExamStates(exams, 30);
    expect(first.sortedItems.map((i) => i.exam.name)).toEqual([
      'Maths',
      'Art',
      'History',
      'Science',
    ]);
    expect(first.focusExams.map((i) => i.exam.name)).toEqual(['Maths', 'Art']);
    expect(first.otherUnfinishedExams.map((i) => i.exam.name)).toEqual(['History', 'Science']);
    expect(first.nextFinishRemainingSec).toBe(30);
    expect(first.isFocusWarning).toBe(true);

    const second = computeExamStates(exams, 60);
    expect(second.finishedExams.map((i) => i.exam.name)).toEqual(['Maths', 'Art']);
    expect(second.focusExams.map((i) => i.exam.name)).toEqual(['History']);
    expect(second.otherUnfinishedExams.map((i) => i.exam.name)).toEqual(['Science']);
    expect(second.nextFinishRemainingSec).toBe(120);
    expect(second.isFocusWarning).toBe(false);
    expect(second.allFinished).toBe(false);

    const done = computeExamStates(exams, 300);
    expect(done.allFinished).toBe(true);
  });

  it('computes combined left-reading / right-exam geometry and real-time progress percentages', () => {
    const exams = [
      { id: 'exam-1', name: 'Biology', readingTime: 2, examTime: 1, warningTime: 1 },
      { id: 'exam-2', name: 'Chemistry', readingTime: 1, examTime: 2, warningTime: 1 },
    ];

    // Halfway through reading (60s left out of 120s max)
    const midRead = computeCombinedTimeline(exams, 'reading', 60, 0);
    expect(midRead.splitPct).toBe(30);
    expect(midRead.playheadPct).toBe(15);
    expect(midRead.items[0].readBarLeftPct + midRead.items[0].readBarWidthPct).toBe(30);
    expect(midRead.items[1].readBarLeftPct + midRead.items[1].readBarWidthPct).toBe(30);
    expect(midRead.items[0].examBarLeftPct).toBe(30);
    expect(midRead.items[0].readingProgressPct).toBe(50);
    expect(midRead.items[1].readingProgressPct).toBe(0);

    // 30s into exam (Biology 50% done, Chemistry 25% done)
    const midExam = computeCombinedTimeline(exams, 'exam', 0, 30);
    expect(midExam.playheadPct).toBeCloseTo(30 + (30 / 120) * 70, 5);
    expect(midExam.items[0].readingProgressPct).toBe(100);
    expect(midExam.items[1].readingProgressPct).toBe(100);
    expect(midExam.items[0].examProgressPct).toBe(50);
    expect(midExam.items[1].examProgressPct).toBe(25);
  });
});

describe('ExamClock component', () => {
  beforeEach(() => {
    storage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows combined left-reading / right-exam real-time progress bars under the single timer and crosses off completed exams', () => {
    renderExamClock();

    expect(screen.getByTestId('examclock-count-4')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('examclock-count-3'));

    fireEvent.change(screen.getByLabelText('Exam 1 Name'), { target: { value: 'Biology' } });
    fireEvent.change(screen.getByLabelText('Exam 2 Name'), { target: { value: 'Chemistry' } });
    fireEvent.change(screen.getByLabelText('Exam 3 Name'), { target: { value: 'Physics' } });

    fireEvent.change(screen.getByLabelText('Biology Reading Time'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Chemistry Reading Time'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Physics Reading Time'), { target: { value: '0' } });

    fireEvent.change(screen.getByLabelText('Biology Exam Time'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Biology Warning Time'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Chemistry Exam Time'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Chemistry Warning Time'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Physics Exam Time'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Physics Warning Time'), { target: { value: '1' } });

    fireEvent.click(screen.getByLabelText(/Auto-start exam after reading/i));

    // Start Reading -> combined timeline sits directly under the main timer, waiting slots remain empty
    fireEvent.click(screen.getByRole('button', { name: /Start Reading/i }));
    expect(screen.getByTestId('examclock-times-list')).toBeInTheDocument();
    expect(screen.getByTestId('examclock-row-time-0')).toHaveTextContent('02:00');
    expect(screen.getByTestId('examclock-row-time-1')).toHaveTextContent('');
    expect(screen.getByTestId('examclock-row-time-2')).toHaveTextContent('');
    expect(screen.getByTestId('examclock-reading-progress-0')).toHaveStyle({ width: '0%' });

    // Advance 60s -> Biology reading progress bar reaches 50% in real time, Chemistry begins reading
    for (let i = 0; i < 60; i++) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    expect(screen.getByTestId('examclock-reading-progress-0')).toHaveStyle({ width: '50%' });
    expect(screen.getByTestId('examclock-reading-progress-1')).toHaveStyle({ width: '0%' });

    // Advance remaining 60s -> reading reaches 00:00 and auto-starts exam
    for (let i = 0; i < 60; i++) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }

    expect(screen.getByTestId('examclock-focus-names')).toHaveTextContent('Biology');
    expect(screen.getByTestId('examclock-other-names')).toHaveTextContent('Chemistry · Physics');
    expect(screen.getByTestId('examclock-main-time')).toHaveTextContent('01:00');
    expect(screen.getByTestId('examclock-alert-banner')).toHaveTextContent('Biology — Finishing Soon');

    // Advance 30s -> Biology exam bar is 50%, Chemistry is 25%
    for (let i = 0; i < 30; i++) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    expect(screen.getByTestId('examclock-exam-progress-0')).toHaveStyle({ width: '50%' });
    expect(screen.getByTestId('examclock-exam-progress-1')).toHaveStyle({ width: '25%' });

    // Advance remaining 30s -> Biology finishes (100%, crossed off) and timer goes straight to Chemistry
    for (let i = 0; i < 30; i++) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }

    expect(screen.getByTestId('examclock-alert-banner')).toHaveTextContent('Biology — Finished!');
    expect(screen.getByTestId('examclock-exam-progress-0')).toHaveStyle({ width: '100%' });
    expect(screen.getByTestId('examclock-exam-progress-1')).toHaveStyle({ width: '50%' });
    expect(screen.getByTestId('examclock-row-0')).toHaveAttribute('data-completed', 'true');
    expect(screen.getByTestId('examclock-row-time-0').className).toContain('line-through');

    expect(screen.getByTestId('examclock-focus-names')).toHaveTextContent('Chemistry');
    expect(screen.getByTestId('examclock-other-names')).toHaveTextContent('Physics');
    expect(screen.getByTestId('examclock-main-time')).toHaveTextContent('01:00');
  });
});
