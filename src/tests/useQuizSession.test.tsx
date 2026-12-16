import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import confetti from 'canvas-confetti';
import { useQuizSession } from '../hooks/useQuizSession';

describe('useQuizSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('manages menu -> playing -> result transitions and fires confetti at threshold', () => {
    const onSound = vi.fn();
    const { result } = renderHook(() =>
      useQuizSession<{ q: string; a: number }>({
        totalQuestions: 2,
        confettiThreshold: 2,
        onSound,
      })
    );

    expect(result.current.gameState).toBe('menu');

    act(() => {
      result.current.startSession([
        { q: '1+1', a: 2 },
        { q: '2+2', a: 4 },
      ]);
    });

    expect(result.current.gameState).toBe('playing');
    expect(result.current.currentQuestion).toEqual({ q: '1+1', a: 2 });

    act(() => {
      result.current.recordAnswer(true, 2, { q: '1+1', a: 2, userVal: '2', isCorrect: true });
    });
    expect(result.current.score).toBe(1);
    expect(result.current.feedback).toEqual({ isCorrect: true, correctAnswer: 2 });

    act(() => {
      const hasMore = result.current.nextQuestion();
      expect(hasMore).toBe(true);
    });
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.feedback).toBeNull();

    act(() => {
      result.current.recordAnswer(true, 4, { q: '2+2', a: 4, userVal: '4', isCorrect: true });
    });
    expect(result.current.score).toBe(2);

    act(() => {
      const hasMore = result.current.nextQuestion();
      expect(hasMore).toBe(false);
    });
    expect(result.current.gameState).toBe('result');
    expect(confetti).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.resetSession();
    });
    expect(result.current.gameState).toBe('menu');
    expect(result.current.score).toBe(0);
    expect(result.current.history).toEqual([]);
  });
});
