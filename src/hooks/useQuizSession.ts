import { useState, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';

export type QuizPhase = 'menu' | 'playing' | 'result';

export interface QuizFeedback<TAnswer = number> {
  isCorrect: boolean;
  correctAnswer: TAnswer;
}

export interface UseQuizSessionOptions<TQuestion, TAnswer = number> {
  totalQuestions?: number;
  confettiThreshold?: number;
  onSound?: (isCorrect?: boolean) => void;
  _questionType?: TQuestion;
  _answerType?: TAnswer;
}

/**
 * Manages standard multi-question classroom quiz state (menu -> playing -> result),
 * including score, feedback, history, and celebratory confetti.
 */
export const useQuizSession = <TQuestion, TAnswer = number, THistory = TQuestion & { userVal: string; isCorrect: boolean }>(
  options: UseQuizSessionOptions<TQuestion, TAnswer> = {}
) => {
  const { totalQuestions = 10, confettiThreshold = 8, onSound } = options;

  const [gameState, setGameState] = useState<QuizPhase>('menu');
  const [questions, setQuestions] = useState<TQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<QuizFeedback<TAnswer> | null>(null);
  const [history, setHistory] = useState<THistory[]>([]);

  const startSession = useCallback(
    (generatedQuestions: TQuestion[]) => {
      setQuestions(generatedQuestions);
      setCurrentIndex(0);
      setScore(0);
      setHistory([]);
      setFeedback(null);
      setGameState('playing');
      onSound?.();
    },
    [onSound]
  );

  const resetSession = useCallback(() => {
    setGameState('menu');
    setQuestions([]);
    setCurrentIndex(0);
    setScore(0);
    setHistory([]);
    setFeedback(null);
    onSound?.();
  }, [onSound]);

  const recordAnswer = useCallback(
    (isCorrect: boolean, correctAnswer: TAnswer, historyEntry: THistory) => {
      if (isCorrect) {
        setScore((prev) => prev + 1);
      }
      onSound?.(isCorrect);
      setFeedback({ isCorrect, correctAnswer });
      setHistory((prev) => [...prev, historyEntry]);
    },
    [onSound]
  );

  const nextQuestion = useCallback(() => {
    const lastIdx = (questions.length || totalQuestions) - 1;
    if (currentIndex < lastIdx) {
      setCurrentIndex((prev) => prev + 1);
      setFeedback(null);
      return true;
    }

    setGameState('result');
    if (score >= confettiThreshold) {
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
      });
    }
    return false;
  }, [currentIndex, questions.length, totalQuestions, score, confettiThreshold]);

  const resolvedTotal = questions.length || totalQuestions;
  const currentQuestion = questions[currentIndex];

  return useMemo(
    () => ({
      gameState,
      setGameState,
      questions,
      currentQuestion,
      currentIndex,
      totalQuestions: resolvedTotal,
      score,
      feedback,
      setFeedback,
      history,
      startSession,
      resetSession,
      recordAnswer,
      nextQuestion,
    }),
    [
      gameState,
      questions,
      currentQuestion,
      currentIndex,
      resolvedTotal,
      score,
      feedback,
      history,
      startSession,
      resetSession,
      recordAnswer,
      nextQuestion,
    ]
  );
};
