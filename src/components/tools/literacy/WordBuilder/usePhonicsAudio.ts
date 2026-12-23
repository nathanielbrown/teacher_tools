import { useState, useRef, useCallback, useEffect } from 'react';
import { speakAsync as speakAsyncUtility } from '@utils';
import type { PhonicsTile, PlacedTile, PlaybackSpeed } from './phonicsData';

const missingAudioStems = new Set<string>();

interface UsePhonicsAudioReturn {
  speakingId: number | null;
  isSpeakingWord: boolean;
  isPlaying: boolean;
  stopAudio: () => void;
  playTileSound: (tile: PhonicsTile, tileId?: number) => Promise<void>;
  speakWholeWord: (wordText: string) => Promise<void>;
  soundOutTiles: (tiles: PlacedTile[]) => Promise<void>;
  blendTiles: (tiles: PlacedTile[], onComplete?: () => void) => Promise<void>;
}

export const usePhonicsAudio = (speed: PlaybackSpeed): UsePhonicsAudioReturn => {
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [isSpeakingWord, setIsSpeakingWord] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runIdRef = useRef(0);
  const pendingFinishRef = useRef<(() => void) | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const speedRef = useRef<PlaybackSpeed>(speed);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const cancelActiveMedia = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (pendingFinishRef.current) {
      const finish = pendingFinishRef.current;
      pendingFinishRef.current = null;
      finish();
    }
  }, []);

  const stopAudio = useCallback(() => {
    runIdRef.current += 1;
    cancelActiveMedia();
    setSpeakingId(null);
    setIsSpeakingWord(false);
    setIsPlaying(false);
  }, [cancelActiveMedia]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      cancelActiveMedia();
      if (audioRef.current) {
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, [cancelActiveMedia]);

  const wait = useCallback(
    (ms: number, runId: number): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        if (runId !== runIdRef.current) {
          resolve(false);
          return;
        }
        let settled = false;
        const done = (completed: boolean) => {
          if (settled) return;
          settled = true;
          if (timeoutRef.current !== null) {
            clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
          }
          if (pendingFinishRef.current === cancel) {
            pendingFinishRef.current = null;
          }
          resolve(completed);
        };
        const cancel = () => done(false);
        pendingFinishRef.current = cancel;
        timeoutRef.current = setTimeout(() => done(runId === runIdRef.current), ms);
      }),
    []
  );

  const speakWithCancel = useCallback((text: string, rate: number, runId: number): Promise<void> => {
    return new Promise<void>((resolve) => {
      if (runId !== runIdRef.current) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        if (pendingFinishRef.current === done) {
          pendingFinishRef.current = null;
        }
        resolve();
      };
      pendingFinishRef.current = done;
      speakAsyncUtility(text, rate).then(done).catch(done);
    });
  }, []);

  const playStemClip = useCallback(
    (stem: string, playbackRate: number, runId: number): Promise<boolean> => {
      const normalized = stem.toLowerCase();
      if (missingAudioStems.has(normalized) || runId !== runIdRef.current) {
        return Promise.resolve(false);
      }

      if (typeof Audio === 'undefined') {
        return Promise.resolve(false);
      }

      return new Promise<boolean>((resolve) => {
        if (!audioRef.current) {
          audioRef.current = new Audio();
        }
        const audio = audioRef.current;
        audio.pause();
        audio.onended = null;
        audio.onerror = null;

        let settled = false;
        const done = (ok: boolean) => {
          if (settled) return;
          settled = true;
          audio.onended = null;
          audio.onerror = null;
          if (pendingFinishRef.current === cancel) {
            pendingFinishRef.current = null;
          }
          resolve(ok);
        };
        const cancel = () => done(false);
        pendingFinishRef.current = cancel;

        audio.src = `/assets/audio/phonics/${normalized}.ogg`;
        audio.playbackRate = playbackRate;

        audio.onended = () => done(runId === runIdRef.current);
        audio.onerror = () => {
          missingAudioStems.add(normalized);
          done(false);
        };

        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (runId === runIdRef.current) {
              missingAudioStems.add(normalized);
            }
            done(false);
          });
        }
      });
    },
    []
  );

  const playTileInternal = useCallback(
    async (tile: PhonicsTile, tileId: number | undefined, runId: number) => {
      if (runId !== runIdRef.current) return;

      const isSlow = speedRef.current === 'slow';
      const clipRate = isSlow ? 0.78 : 1;
      const ttsRate = isSlow ? 0.72 : 0.9;

      if (tileId !== undefined) {
        setSpeakingId(tileId);
      }

      const stem = tile.audioStem ?? tile.char;
      let played = await playStemClip(stem, clipRate, runId);

      if (!played && runId === runIdRef.current) {
        if (tile.fallbackStems && tile.fallbackStems.length > 0) {
          let allPlayed = true;
          for (const part of tile.fallbackStems) {
            if (runId !== runIdRef.current) break;
            const ok = await playStemClip(part, Math.min(1.5, clipRate * 1.15), runId);
            if (!ok) {
              allPlayed = false;
              break;
            }
          }
          played = allPlayed;
        }
      }

      if (!played && runId === runIdRef.current) {
        await speakWithCancel(tile.char, ttsRate, runId);
      }

      if (tileId !== undefined && runId === runIdRef.current) {
        setSpeakingId(null);
      }
    },
    [playStemClip, speakWithCancel]
  );

  const playTileSound = useCallback(
    async (tile: PhonicsTile, tileId?: number) => {
      const runId = ++runIdRef.current;
      cancelActiveMedia();
      setIsSpeakingWord(false);
      setIsPlaying(false);
      await playTileInternal(tile, tileId, runId);
    },
    [cancelActiveMedia, playTileInternal]
  );

  const speakWholeWordInternal = useCallback(
    async (wordText: string, runId: number) => {
      if (!wordText || runId !== runIdRef.current) return;
      const ttsRate = speedRef.current === 'slow' ? 0.72 : 0.92;
      setIsSpeakingWord(true);
      await speakWithCancel(wordText, ttsRate, runId);
      if (runId === runIdRef.current) {
        setIsSpeakingWord(false);
      }
    },
    [speakWithCancel]
  );

  const speakWholeWord = useCallback(
    async (wordText: string) => {
      if (!wordText.trim()) return;
      const runId = ++runIdRef.current;
      cancelActiveMedia();
      setSpeakingId(null);
      setIsPlaying(true);
      await speakWholeWordInternal(wordText.toLowerCase(), runId);
      if (runId === runIdRef.current) {
        setIsPlaying(false);
      }
    },
    [cancelActiveMedia, speakWholeWordInternal]
  );

  const soundOutTiles = useCallback(
    async (tiles: PlacedTile[]) => {
      if (tiles.length === 0) return;
      const runId = ++runIdRef.current;
      cancelActiveMedia();
      setIsSpeakingWord(false);
      setIsPlaying(true);

      const gapMs = speedRef.current === 'slow' ? 280 : 110;
      for (let i = 0; i < tiles.length; i += 1) {
        if (runId !== runIdRef.current) return;
        const tile = tiles[i];
        await playTileInternal(tile, tile.id, runId);
        if (i < tiles.length - 1 && runId === runIdRef.current) {
          const ok = await wait(gapMs, runId);
          if (!ok) return;
        }
      }

      if (runId === runIdRef.current) {
        setSpeakingId(null);
        setIsPlaying(false);
      }
    },
    [cancelActiveMedia, playTileInternal, wait]
  );

  const blendTiles = useCallback(
    async (tiles: PlacedTile[], onComplete?: () => void) => {
      if (tiles.length === 0) return;
      const runId = ++runIdRef.current;
      cancelActiveMedia();
      setIsSpeakingWord(false);
      setIsPlaying(true);

      const gapMs = speedRef.current === 'slow' ? 280 : 110;
      for (let i = 0; i < tiles.length; i += 1) {
        if (runId !== runIdRef.current) return;
        const tile = tiles[i];
        await playTileInternal(tile, tile.id, runId);
        if (i < tiles.length - 1 && runId === runIdRef.current) {
          const ok = await wait(gapMs, runId);
          if (!ok) return;
        }
      }

      if (runId !== runIdRef.current) return;
      const ok = await wait(320, runId);
      if (!ok || runId !== runIdRef.current) return;

      const fullWord = tiles.map((tile) => tile.char).join('').toLowerCase();
      await speakWholeWordInternal(fullWord, runId);

      if (runId === runIdRef.current) {
        setSpeakingId(null);
        setIsSpeakingWord(false);
        setIsPlaying(false);
        onComplete?.();
      }
    },
    [cancelActiveMedia, playTileInternal, speakWholeWordInternal, wait]
  );

  return {
    speakingId,
    isSpeakingWord,
    isPlaying,
    stopAudio,
    playTileSound,
    speakWholeWord,
    soundOutTiles,
    blendTiles,
  };
};
