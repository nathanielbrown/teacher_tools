import { SoundThemeInput, normalizeTheme } from './types';
import {
  playTickOnContext,
  playToneOnContext,
  playAlarmOnContext,
  playReadyOnContext,
  playErrorOnContext,
  playSuccessOnContext,
} from './sfx';
import { playInstrumentOnContext, playDrumOnContext } from './synth';
import { exportSongToWav } from './wavExport';

export { SOUND_THEMES, SOUND_OPTIONS } from './types';
export type { SoundTheme, SoundThemeInput } from './types';

const createAudioEngine = () => {
  let ctx: AudioContext | null = null;

  const init = () => {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
  };

  const getContext = () => {
    init();
    return ctx;
  };

  const stopAll = () => {
    if (ctx && ctx.state === 'running') {
      ctx.suspend();
    }
  };

  const playTick = (theme: SoundThemeInput, time?: number, accented?: boolean) => {
    const resolved = normalizeTheme(theme);
    if (!resolved) return;
    init();
    if (!ctx) return;
    playTickOnContext(ctx, resolved, time, accented);
  };

  const playTone = (freq: number, duration = 0.4, type: string = 'sine', volume = 0.2) => {
    init();
    if (!ctx) return;
    playToneOnContext(ctx, freq, duration, type, volume);
  };

  const playAlarm = (theme: SoundThemeInput) => {
    const resolved = normalizeTheme(theme);
    if (!resolved) return;
    init();
    if (!ctx) return;
    playAlarmOnContext(ctx, resolved, false);
  };

  const playChildAlarm = (theme: SoundThemeInput) => {
    const resolved = normalizeTheme(theme);
    if (!resolved) return;
    init();
    if (!ctx) return;
    playAlarmOnContext(ctx, resolved, true);
  };

  const playInstrument = (
    freq: number,
    instrument: string,
    duration = 0.4,
    overrideCtx?: BaseAudioContext,
    overrideNow?: number
  ) => {
    if (!overrideCtx) init();
    const context = overrideCtx || ctx;
    if (!context) return;
    const now = overrideNow !== undefined ? overrideNow : context.currentTime;
    playInstrumentOnContext(context, freq, instrument, duration, now, Boolean(overrideCtx));
  };

  const playDrum = (type: string, overrideCtx?: BaseAudioContext, overrideNow?: number) => {
    if (!overrideCtx) init();
    const context = overrideCtx || ctx;
    if (!context) return;
    const now = overrideNow !== undefined ? overrideNow : context.currentTime;
    playDrumOnContext(context, type, now);
  };

  const playReady = (theme: SoundThemeInput) => {
    if (!normalizeTheme(theme)) return;
    init();
    if (!ctx) return;
    playReadyOnContext(ctx);
  };

  const playError = (theme: SoundThemeInput) => {
    if (!normalizeTheme(theme)) return;
    init();
    if (!ctx) return;
    playErrorOnContext(ctx);
  };

  const playSuccess = (theme: SoundThemeInput) => {
    const resolved = normalizeTheme(theme);
    if (!resolved) return;
    init();
    if (!ctx) return;
    playSuccessOnContext(ctx, resolved);
  };

  return {
    init,
    getContext,
    stopAll,
    playTick,
    playTone,
    playInstrument,
    playDrum,
    playAlarm,
    playChildAlarm,
    playReady,
    playError,
    playSuccess,
    exportWav: exportSongToWav,
  };
};

export const audioEngine = createAudioEngine();

if (typeof window !== 'undefined') {
  window.addEventListener('blur', () => audioEngine.stopAll());
}
