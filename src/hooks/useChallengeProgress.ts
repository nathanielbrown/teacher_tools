import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { audioEngine } from '@utils';
import { useLocalStorage } from './useLocalStorage';

export interface UseChallengeProgressOptions<T extends { id: string }> {
  challenges: readonly T[];
  storageKey: string;
  isActive: boolean;
  isSolved: boolean | ((challenge: T) => boolean);
  soundTheme?: string;
  confettiOriginY?: number;
  celebrateOnlyFirstTime?: boolean;
}

/**
 * Manages challenge stepping, persisted completion tracking, and once-per-solve celebration.
 */
export const useChallengeProgress = <T extends { id: string }>({
  challenges,
  storageKey,
  isActive,
  isSolved,
  soundTheme,
  confettiOriginY = 0.6,
  celebrateOnlyFirstTime = false,
}: UseChallengeProgressOptions<T>) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [completedIds, setCompletedIds] = useLocalStorage<string[]>(storageKey, []);
  const celebratedIdRef = useRef<string | null>(null);
  const soundThemeRef = useRef(soundTheme);

  useEffect(() => {
    soundThemeRef.current = soundTheme;
  }, [soundTheme]);

  const safeIndex = challenges.length > 0 ? activeIndex % challenges.length : 0;
  const activeChallenge = challenges[safeIndex] ?? challenges[0];

  const isCompleted = activeChallenge ? completedIds.includes(activeChallenge.id) : false;
  const allCompleted = useMemo(
    () => challenges.length > 0 && challenges.every((c) => completedIds.includes(c.id)),
    [challenges, completedIds]
  );

  const resetCelebration = useCallback(() => {
    celebratedIdRef.current = null;
  }, []);

  const prevChallenge = useCallback(() => {
    if (challenges.length === 0) return;
    celebratedIdRef.current = null;
    setActiveIndex((idx) => (idx - 1 + challenges.length) % challenges.length);
  }, [challenges.length]);

  const nextChallenge = useCallback(() => {
    if (challenges.length === 0) return;
    celebratedIdRef.current = null;
    setActiveIndex((idx) => (idx + 1) % challenges.length);
  }, [challenges.length]);

  const isSolvedValue =
    typeof isSolved === 'function' ? Boolean(activeChallenge && isSolved(activeChallenge)) : isSolved;

  useEffect(() => {
    if (!isActive || !isSolvedValue || !activeChallenge) return;
    if (celebratedIdRef.current === activeChallenge.id) return;
    if (celebrateOnlyFirstTime && completedIds.includes(activeChallenge.id)) return;

    celebratedIdRef.current = activeChallenge.id;
    audioEngine.playSuccess(soundThemeRef.current);
    confetti({ particleCount: 55, spread: 60, origin: { y: confettiOriginY } });

    setCompletedIds((prev) =>
      prev.includes(activeChallenge.id) ? prev : [...prev, activeChallenge.id]
    );
  }, [
    isActive,
    isSolvedValue,
    activeChallenge,
    celebrateOnlyFirstTime,
    completedIds,
    confettiOriginY,
    setCompletedIds,
  ]);

  return {
    activeIndex: safeIndex,
    setActiveIndex,
    activeChallenge,
    completedIds,
    setCompletedIds,
    completedCount: completedIds.length,
    isCompleted,
    allCompleted,
    prevChallenge,
    nextChallenge,
    resetCelebration,
  };
};
