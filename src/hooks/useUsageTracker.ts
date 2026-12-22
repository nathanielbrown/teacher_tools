import { useEffect, useRef } from 'react';
import { isTrackableTool, recordToolDuration, recordToolVisit } from '@utils';

const DURATION_FLUSH_INTERVAL_MS = 60_000;

/**
 * Tracks visits and active foreground duration for the currently open tool.
 */
export const useUsageTracker = (currentTool: string): void => {
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isTrackableTool(currentTool)) {
      startedAtRef.current = null;
      return;
    }

    recordToolVisit(currentTool);
    startedAtRef.current = document.visibilityState === 'hidden' ? null : Date.now();

    const flushDuration = () => {
      if (startedAtRef.current === null) return;
      const now = Date.now();
      const elapsedSeconds = Math.floor((now - startedAtRef.current) / 1000);
      startedAtRef.current = now;
      if (elapsedSeconds >= 1) {
        recordToolDuration(currentTool, elapsedSeconds);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushDuration();
        startedAtRef.current = null;
      } else {
        startedAtRef.current = Date.now();
      }
    };

    const handleBeforeUnload = () => {
      flushDuration();
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        flushDuration();
      }
    }, DURATION_FLUSH_INTERVAL_MS);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      flushDuration();
      startedAtRef.current = null;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [currentTool]);
};
