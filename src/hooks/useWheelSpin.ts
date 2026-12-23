import { useCallback, useEffect, useRef, useState } from 'react';
import { useAnimation } from 'framer-motion';
import { audioEngine } from '@utils';

export interface SpinWheelParams {
  itemCount: number;
  durationSec?: number;
  soundTheme: string;
  extraSpinsMin?: number;
  extraSpinsSpan?: number;
  jitterScale?: number;
  computeTargetRotation?: (
    currentRotation: number,
    winningIndex: number,
    itemCount: number,
    extraSpins: number,
    jitter: number
  ) => number;
  onComplete: (winningIndex: number) => void;
}

const defaultComputeTargetRotation = (
  currentRotation: number,
  winningIndex: number,
  itemCount: number,
  extraSpins: number,
  jitter: number
): number => {
  const segmentAngle = 360 / itemCount;
  const extraFullSpins = extraSpins * 360;
  const segmentCenter = (winningIndex + 0.5) * segmentAngle;
  const randomOffset = jitter * (segmentAngle * 0.7);
  const resetRotation = 360 - (currentRotation % 360);
  const targetFromZero = 360 - segmentCenter;
  return currentRotation + extraFullSpins + resetRotation + targetFromZero - randomOffset;
};

/**
 * Shared Framer Motion wheel-spin lifecycle hook with tick audio and unmount cleanup.
 */
export const useWheelSpin = () => {
  const controls = useAnimation();
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const isMountedRef = useRef(true);
  const tickIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTicks = useCallback(() => {
    if (tickIntervalRef.current) {
      clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopTicks();
    };
  }, [stopTicks]);

  const spin = useCallback(
    async ({
      itemCount,
      durationSec = 3.6,
      soundTheme,
      extraSpinsMin = 5,
      extraSpinsSpan = 3,
      jitterScale = 1,
      computeTargetRotation = defaultComputeTargetRotation,
      onComplete,
    }: SpinWheelParams) => {
      if (isSpinning || itemCount <= 0) return;

      setIsSpinning(true);
      const winningIndex = Math.floor(Math.random() * itemCount);
      const extraSpins = extraSpinsMin + Math.floor(Math.random() * extraSpinsSpan);
      const jitter = (Math.random() - 0.5) * jitterScale;
      const nextRotation = computeTargetRotation(
        rotation,
        winningIndex,
        itemCount,
        extraSpins,
        jitter
      );
      setRotation(nextRotation);

      stopTicks();
      if (soundTheme !== 'none') {
        const maxTicks = Math.max(1, Math.floor((durationSec * 1000) / 150) - 1);
        let ticks = 0;
        tickIntervalRef.current = setInterval(() => {
          audioEngine.playTick(soundTheme);
          ticks += 1;
          if (ticks > maxTicks) stopTicks();
        }, 150);
      }

      await controls.start({
        rotate: nextRotation,
        transition: { duration: durationSec, ease: [0.15, 0.85, 0.15, 1] },
      });

      stopTicks();
      if (!isMountedRef.current) return;

      setIsSpinning(false);
      audioEngine.playSuccess(soundTheme);
      onComplete(winningIndex);
    },
    [controls, isSpinning, rotation, stopTicks]
  );

  const resetRotation = useCallback(() => {
    stopTicks();
    setIsSpinning(false);
    setRotation(0);
    controls.set({ rotate: 0 });
  }, [controls, stopTicks]);

  return { controls, isSpinning, rotation, spin, resetRotation };
};
