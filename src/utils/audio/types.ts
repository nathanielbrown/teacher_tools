declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
    webkitOfflineAudioContext?: typeof OfflineAudioContext;
  }
}

export const SOUND_THEMES = [
  'classic',
  'digital',
  'soft',
  'bubbly',
  'chime',
  'synth',
  'beep',
  'siren',
  'cosmic',
] as const;

export const SOUND_OPTIONS = ['default', 'none', ...SOUND_THEMES] as const;

export type SoundTheme = (typeof SOUND_THEMES)[number];
export type SoundThemeInput = SoundTheme | string | boolean | null | undefined;
export type RampType = 'set' | 'linear' | 'exponential';

const THEME_SET = new Set<string>(SOUND_THEMES);

export const normalizeTheme = (theme: unknown): SoundTheme | null => {
  if (!theme || theme === 'none' || theme === false) return null;
  if (theme === true) return 'classic';
  if (typeof theme === 'string' && THEME_SET.has(theme)) {
    return theme as SoundTheme;
  }
  return null;
};

export const createNoiseSource = (
  context: BaseAudioContext,
  durationSec: number
): AudioBufferSourceNode => {
  const bufferSize = Math.max(1, Math.floor(context.sampleRate * durationSec));
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  return source;
};

export const scheduleDisconnect = (
  nodes: AudioNode[],
  delaySec: number,
  isOffline: boolean
): void => {
  if (isOffline) return;
  setTimeout(() => {
    nodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        /* ignore */
      }
    });
  }, delaySec * 1000 + 100);
};

export const applyParamRamp = (
  param: AudioParam,
  ramp: RampType,
  value: number,
  time: number
): void => {
  if (ramp === 'exponential') {
    param.exponentialRampToValueAtTime(value, time);
  } else if (ramp === 'linear') {
    param.linearRampToValueAtTime(value, time);
  } else {
    param.setValueAtTime(value, time);
  }
};
