import { SoundTheme, RampType, applyParamRamp } from './types';

interface TickPreset {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  freqRamp?: RampType;
  freqStepAt?: number;
  gain: number;
  accentGain: number;
  gainEnd: number;
  gainRamp: RampType;
  duration: number;
}

const TICK_PRESETS: Record<SoundTheme, TickPreset> = {
  classic: { type: 'sine', startFreq: 800, endFreq: 100, freqRamp: 'exponential', gain: 0.3, accentGain: 0.4, gainEnd: 0.01, gainRamp: 'exponential', duration: 0.05 },
  digital: { type: 'square', startFreq: 1200, endFreq: 600, freqRamp: 'exponential', gain: 0.1, accentGain: 0.15, gainEnd: 0, gainRamp: 'linear', duration: 0.03 },
  soft: { type: 'triangle', startFreq: 400, endFreq: 350, freqRamp: 'linear', gain: 0.2, accentGain: 0.3, gainEnd: 0, gainRamp: 'linear', duration: 0.1 },
  bubbly: { type: 'sine', startFreq: 300, endFreq: 800, freqRamp: 'exponential', gain: 0.3, accentGain: 0.4, gainEnd: 0, gainRamp: 'linear', duration: 0.08 },
  chime: { type: 'sine', startFreq: 1500, gain: 0.2, accentGain: 0.3, gainEnd: 0.01, gainRamp: 'exponential', duration: 0.1 },
  synth: { type: 'sawtooth', startFreq: 200, endFreq: 10, freqRamp: 'exponential', gain: 0.15, accentGain: 0.25, gainEnd: 0, gainRamp: 'linear', duration: 0.1 },
  beep: { type: 'sine', startFreq: 1000, gain: 0.2, accentGain: 0.3, gainEnd: 0, gainRamp: 'set', duration: 0.05 },
  siren: { type: 'square', startFreq: 800, endFreq: 600, freqRamp: 'set', freqStepAt: 0.05, gain: 0.1, accentGain: 0.15, gainEnd: 0, gainRamp: 'linear', duration: 0.1 },
  cosmic: { type: 'sine', startFreq: 2000, endFreq: 10, freqRamp: 'exponential', gain: 0.2, accentGain: 0.3, gainEnd: 0, gainRamp: 'linear', duration: 0.15 },
};

interface AlarmConfig {
  type: OscillatorType;
  duration: number;
  configure: (osc: OscillatorNode, gain: GainNode, now: number, isChild: boolean) => void;
}

const applyStandardEnvelope = (
  gain: GainNode,
  now: number,
  duration: number,
  peak: number,
  attack = 0.1,
  release = 0.1
) => {
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(peak, now + attack);
  gain.gain.setValueAtTime(peak, now + duration - release);
  gain.gain.linearRampToValueAtTime(0, now + duration);
};

const ALARM_PRESETS: Record<SoundTheme, AlarmConfig> = {
  classic: {
    type: 'square',
    duration: 1.0,
    configure: (osc, gain, now, isChild) => {
      const [low, high] = isChild ? [15500, 17500] : [400, 600];
      [0, 0.2, 0.4, 0.6, 0.8].forEach((offset, idx) => {
        osc.frequency.setValueAtTime(idx % 2 === 0 ? low : high, now + offset);
      });
      applyStandardEnvelope(gain, now, 1.0, isChild ? 0.4 : 0.5);
    },
  },
  digital: {
    type: 'sawtooth',
    duration: 0.8,
    configure: (osc, gain, now, isChild) => {
      const [low, high] = isChild ? [16000, 17500] : [800, 1200];
      for (let i = 0; i < 8; i++) {
        osc.frequency.setValueAtTime(low, now + i * 0.1);
        osc.frequency.setValueAtTime(high, now + i * 0.1 + 0.05);
      }
      applyStandardEnvelope(gain, now, 0.8, 0.2, 0.05, 0.1);
    },
  },
  soft: {
    type: 'sine',
    duration: 1.5,
    configure: (osc, gain, now, isChild) => {
      const [low, high] = isChild ? [15500, 17000] : [400, 500];
      osc.frequency.setValueAtTime(low, now);
      osc.frequency.linearRampToValueAtTime(high, now + 0.5);
      osc.frequency.linearRampToValueAtTime(low, now + 1.0);
      osc.frequency.linearRampToValueAtTime(high, now + 1.5);
      applyStandardEnvelope(gain, now, 1.5, 0.3, 0.3, 0.3);
    },
  },
  bubbly: {
    type: 'sine',
    duration: 1.0,
    configure: (osc, gain, now, isChild) => {
      const [low, high] = isChild ? [15000, 17500] : [400, 1000];
      for (let i = 0; i < 5; i++) {
        osc.frequency.setValueAtTime(low, now + i * 0.2);
        osc.frequency.exponentialRampToValueAtTime(high, now + i * 0.2 + 0.15);
      }
      applyStandardEnvelope(gain, now, 1.0, isChild ? 0.3 : 0.4);
    },
  },
  chime: {
    type: 'sine',
    duration: 1.5,
    configure: (osc, gain, now, isChild) => {
      const freqs = isChild ? [15000, 16000, 16800, 17800] : [800, 1066, 1200, 1600];
      freqs.forEach((f, idx) => osc.frequency.setValueAtTime(f, now + idx * 0.2));
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
      gain.gain.setValueAtTime(0.3, now + 0.6);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 1.5);
    },
  },
  synth: {
    type: 'sawtooth',
    duration: 2.0,
    configure: (osc, gain, now, isChild) => {
      const [low, high] = isChild ? [15500, 17500] : [200, 400];
      osc.frequency.setValueAtTime(low, now);
      osc.frequency.linearRampToValueAtTime(high, now + 1.0);
      osc.frequency.linearRampToValueAtTime(low, now + 2.0);
      applyStandardEnvelope(gain, now, 2.0, 0.2, 0.2, 0.5);
    },
  },
  beep: {
    type: 'sine',
    duration: 1.2,
    configure: (osc, gain, now, isChild) => {
      const freq = isChild ? 16500 : 1000;
      gain.gain.setValueAtTime(0, now);
      for (let i = 0; i < 6; i++) {
        osc.frequency.setValueAtTime(freq, now + i * 0.2);
        gain.gain.setValueAtTime(0.3, now + i * 0.2);
        gain.gain.setValueAtTime(0, now + i * 0.2 + 0.1);
      }
    },
  },
  siren: {
    type: 'square',
    duration: 2.0,
    configure: (osc, gain, now, isChild) => {
      const [high, low] = isChild ? [17500, 15500] : [800, 600];
      for (let i = 0; i < 4; i++) {
        osc.frequency.setValueAtTime(high, now + i * 0.5);
        osc.frequency.setValueAtTime(low, now + i * 0.5 + 0.25);
      }
      applyStandardEnvelope(gain, now, 2.0, 0.15);
    },
  },
  cosmic: {
    type: 'sine',
    duration: 1.5,
    configure: (osc, gain, now, isChild) => {
      const [high, low] = isChild ? [17500, 15000] : [2000, 10];
      for (let i = 0; i < 3; i++) {
        osc.frequency.setValueAtTime(high, now + i * 0.5);
        osc.frequency.exponentialRampToValueAtTime(low, now + i * 0.5 + 0.4);
      }
      applyStandardEnvelope(gain, now, 1.5, 0.3);
    },
  },
};

export const playTickOnContext = (
  ctx: AudioContext,
  theme: SoundTheme,
  time?: number,
  accented?: boolean
): void => {
  const preset = TICK_PRESETS[theme];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = time ?? ctx.currentTime;
  const freqMult = accented ? 1.5 : 1;

  osc.type = preset.type;
  osc.frequency.setValueAtTime(preset.startFreq * freqMult, now);
  if (preset.endFreq !== undefined && preset.freqRamp) {
    const targetTime = now + (preset.freqStepAt ?? preset.duration);
    applyParamRamp(osc.frequency, preset.freqRamp, preset.endFreq * freqMult, targetTime);
  }

  gain.gain.setValueAtTime(accented ? preset.accentGain : preset.gain, now);
  applyParamRamp(gain.gain, preset.gainRamp, preset.gainEnd, now + preset.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + preset.duration);
};

export const playToneOnContext = (
  ctx: AudioContext,
  freq: number,
  duration = 0.4,
  type: string = 'sine',
  volume = 0.2
): void => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;

  osc.type = type as OscillatorType;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.02);
  gain.gain.setValueAtTime(volume, now + duration - 0.05);
  gain.gain.linearRampToValueAtTime(0, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(now + duration);
};

export const playAlarmOnContext = (
  ctx: AudioContext,
  theme: SoundTheme,
  isChild: boolean
): void => {
  const preset = ALARM_PRESETS[theme];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;

  osc.type = isChild ? 'sine' : preset.type;
  preset.configure(osc, gain, now, isChild);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(now + preset.duration);
};

export const playReadyOnContext = (ctx: AudioContext): void => {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(440, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
  gain.gain.setValueAtTime(0.2, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(now + 0.1);
};

export const playErrorOnContext = (ctx: AudioContext): void => {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.linearRampToValueAtTime(100, now + 0.2);
  gain.gain.setValueAtTime(0.2, now);
  gain.gain.linearRampToValueAtTime(0, now + 0.2);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(now + 0.2);
};

export const playSuccessOnContext = (ctx: AudioContext, theme: SoundTheme): void => {
  if (theme === 'classic' || theme === 'soft') {
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    osc2.frequency.setValueAtTime(659.25, now + 0.1);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.3);
  } else {
    playTickOnContext(ctx, theme);
  }
};
