import { createNoiseSource, scheduleDisconnect } from './types';

export const playInstrumentOnContext = (
  context: BaseAudioContext,
  freq: number,
  instrument: string,
  duration = 0.4,
  now = context.currentTime,
  isOffline = false
): void => {
  const createPartials = (
    specs: Array<{ type: OscillatorType; freq: number }>,
    target: AudioNode,
    stopTime: number
  ) =>
    specs.map(({ type, freq: f }) => {
      const osc = context.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f, now);
      osc.connect(target);
      osc.start(now);
      osc.stop(stopTime);
      return osc;
    });

  if (instrument === 'marimba') {
    const gain = context.createGain();
    const stopTime = now + 0.5;
    createPartials(
      [
        { type: 'sine', freq },
        { type: 'sine', freq: freq * 3.9 },
        { type: 'sine', freq: freq * 9.2 },
      ],
      gain,
      stopTime
    );

    const strikeSource = createNoiseSource(context, 0.05);
    const strikeFilter = context.createBiquadFilter();
    const strikeGain = context.createGain();
    strikeFilter.type = 'lowpass';
    strikeFilter.frequency.setValueAtTime(freq * 2, now);
    strikeGain.gain.setValueAtTime(0.4, now);
    strikeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.8, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    strikeSource.connect(strikeFilter);
    strikeFilter.connect(strikeGain);
    strikeGain.connect(context.destination);
    gain.connect(context.destination);
    strikeSource.start(now);

    scheduleDisconnect([gain, strikeGain, strikeFilter], stopTime - now, isOffline);
    return;
  }

  if (instrument === 'piano') {
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const stopTime = now + 2.1;

    createPartials(
      [
        { type: 'triangle', freq },
        { type: 'triangle', freq: freq + 0.5 },
        { type: 'sine', freq: freq * 2 },
        { type: 'sine', freq: freq * 3 },
        { type: 'sine', freq: freq * 4 },
      ],
      filter,
      stopTime
    );

    const hammer = context.createOscillator();
    const hammerGain = context.createGain();
    hammer.type = 'sine';
    hammer.frequency.setValueAtTime(freq * 12.5, now);
    hammerGain.gain.setValueAtTime(0.15, now);
    hammerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    hammer.connect(hammerGain);
    hammerGain.connect(filter);
    hammer.start(now);
    hammer.stop(now + 0.04);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 6, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.8);
    filter.Q.setValueAtTime(0.8, now);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.6, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.3, now + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);

    filter.connect(gain);
    gain.connect(context.destination);
    scheduleDisconnect([gain, filter, hammerGain], stopTime - now, isOffline);
    return;
  }

  if (instrument === 'strings') {
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const stopTime = now + duration + 0.5;
    const oscs = createPartials(
      [
        { type: 'sawtooth', freq },
        { type: 'sawtooth', freq: freq * 1.005 },
        { type: 'sawtooth', freq: freq * 0.995 },
      ],
      filter,
      stopTime
    );

    const vibrato = context.createOscillator();
    const vibratoGain = context.createGain();
    vibrato.frequency.setValueAtTime(5, now);
    vibratoGain.gain.setValueAtTime(freq * 0.005, now);
    vibrato.connect(vibratoGain);
    oscs.forEach((o) => vibratoGain.connect(o.frequency));
    vibrato.start(now);
    vibrato.stop(stopTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3, now);
    filter.frequency.linearRampToValueAtTime(freq * 5, now + duration);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.4, now + 0.15);
    gain.gain.setValueAtTime(0.4, now + duration - 0.1);
    gain.gain.linearRampToValueAtTime(0, now + duration + 0.4);

    filter.connect(gain);
    gain.connect(context.destination);
    scheduleDisconnect([gain, filter, vibratoGain], stopTime - now, isOffline);
    return;
  }

  if (instrument === 'woodwind') {
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const stopTime = now + duration + 0.3;
    const [osc] = createPartials([{ type: 'triangle', freq }], filter, stopTime);

    const breathSource = createNoiseSource(context, duration + 0.2);
    const breathFilter = context.createBiquadFilter();
    const breathGain = context.createGain();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.setValueAtTime(freq * 2, now);
    breathFilter.Q.setValueAtTime(1, now);
    breathGain.gain.setValueAtTime(0, now);
    breathGain.gain.linearRampToValueAtTime(0.05, now + 0.1);
    breathGain.gain.linearRampToValueAtTime(0, now + duration + 0.1);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4, now);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.4, now + 0.1);
    gain.gain.setValueAtTime(0.4, now + duration - 0.05);
    gain.gain.linearRampToValueAtTime(0, now + duration + 0.2);

    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.setValueAtTime(6, now);
    lfoGain.gain.setValueAtTime(0, now);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.015, now + 0.3);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(now);
    lfo.stop(stopTime);

    breathSource.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(context.destination);
    filter.connect(gain);
    gain.connect(context.destination);
    breathSource.start(now);

    scheduleDisconnect([gain, filter, lfoGain, breathGain, breathFilter], stopTime - now, isOffline);
    return;
  }

  // Default / Synth
  const gain = context.createGain();
  const filter = context.createBiquadFilter();
  const stopTime = now + duration + 0.1;
  createPartials(
    [
      { type: 'sawtooth', freq },
      { type: 'square', freq: freq * 1.002 },
      { type: 'sawtooth', freq: freq / 2 },
    ],
    filter,
    stopTime
  );

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq * 10, now);
  filter.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.3);
  filter.Q.setValueAtTime(4, now);

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.3, now + 0.01);
  gain.gain.setValueAtTime(0.2, now + 0.1);
  gain.gain.linearRampToValueAtTime(0, now + duration);

  filter.connect(gain);
  gain.connect(context.destination);
  scheduleDisconnect([gain, filter], stopTime - now, isOffline);
};

export const playDrumOnContext = (
  context: BaseAudioContext,
  type: string,
  now = context.currentTime
): void => {
  if (type === 'kick' || type === 'tom') {
    const isKick = type === 'kick';
    const dur = isKick ? 0.5 : 0.2;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.frequency.setValueAtTime(isKick ? 150 : 200, now);
    osc.frequency.exponentialRampToValueAtTime(isKick ? 0.01 : 80, now + dur);
    gain.gain.setValueAtTime(isKick ? 1 : 0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + dur);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + dur);
    return;
  }

  if (type === 'snare') {
    const noise = createNoiseSource(context, 0.1);
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(1, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1000, now);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(context.destination);
    noise.start(now);

    const osc = context.createOscillator();
    const oscGain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(250, now);
    oscGain.gain.setValueAtTime(0.5, now);
    oscGain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
    osc.connect(oscGain);
    oscGain.connect(context.destination);
    osc.start(now);
    osc.stop(now + 0.05);
    return;
  }

  if (type === 'hihat' || type === 'symbol') {
    const isSymbol = type === 'symbol';
    const dur = isSymbol ? 0.3 : 0.05;
    const noise = createNoiseSource(context, dur);
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(isSymbol ? 0.3 : 0.2, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + dur);
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7000, now);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(context.destination);
    noise.start(now);
  }
};
