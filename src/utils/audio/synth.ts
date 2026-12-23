import { createNoiseSource, scheduleDisconnect } from './types';

interface MasterBus {
  dry: AudioNode;
  reverb: AudioNode | null;
}

const masterBusCache = new WeakMap<BaseAudioContext, MasterBus>();

const METALLIC_PARTIALS = [320, 429.4, 394, 529, 624.7, 688.7];
const MIN_GAIN = 0.0001;

const getMaxFreq = (context: BaseAudioContext): number =>
  Math.min(18000, (context.sampleRate || 44100) * 0.45);

const clampFreq = (value: number, context: BaseAudioContext): number =>
  Math.max(20, Math.min(value, getMaxFreq(context)));

const createRoomImpulse = (context: BaseAudioContext, durationSec = 0.75): AudioBuffer => {
  const sampleRate = context.sampleRate || 44100;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = context.createBuffer(2, length, sampleRate);

  let seed = 0x13579bdf;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let lpState = 0;
    const damping = channel === 0 ? 0.28 : 0.24;
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      const envelope = Math.pow(1 - progress, 2.8);
      const raw = nextRand();
      lpState += damping * (raw - lpState);
      // Softly fade in over the first few milliseconds to avoid pre-ring clicks
      const fadeIn = Math.min(1, i / (sampleRate * 0.004));
      data[i] = lpState * envelope * fadeIn * 0.65;
    }
  }

  return buffer;
};

const getMasterBus = (context: BaseAudioContext): MasterBus => {
  const cached = masterBusCache.get(context);
  if (cached) return cached;

  let dry: AudioNode = context.destination;
  if (typeof context.createDynamicsCompressor === 'function') {
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, context.currentTime);
    compressor.knee.setValueAtTime(18, context.currentTime);
    compressor.ratio.setValueAtTime(4, context.currentTime);
    compressor.attack.setValueAtTime(0.004, context.currentTime);
    compressor.release.setValueAtTime(0.16, context.currentTime);
    compressor.connect(context.destination);
    dry = compressor;
  }

  let reverb: AudioNode | null = null;
  if (
    typeof context.createConvolver === 'function' &&
    typeof context.createBuffer === 'function' &&
    typeof context.createGain === 'function'
  ) {
    try {
      const reverbInput = context.createGain();
      const convolver = context.createConvolver();
      convolver.buffer = createRoomImpulse(context, 0.75);
      const reverbReturn = context.createGain();
      reverbReturn.gain.setValueAtTime(0.45, context.currentTime);
      reverbInput.connect(convolver);
      convolver.connect(reverbReturn);
      reverbReturn.connect(dry);
      reverb = reverbInput;
    } catch {
      reverb = null;
    }
  }

  const bus: MasterBus = { dry, reverb };
  masterBusCache.set(context, bus);
  return bus;
};

const connectVoiceToBus = (
  context: BaseAudioContext,
  source: AudioNode,
  bus: MasterBus,
  reverbSend: number,
  cleanupNodes: AudioNode[],
  now: number
): void => {
  source.connect(bus.dry);
  if (bus.reverb && reverbSend > 0) {
    const wetGain = context.createGain();
    wetGain.gain.setValueAtTime(reverbSend, now);
    source.connect(wetGain);
    wetGain.connect(bus.reverb);
    cleanupNodes.push(wetGain);
  }
};

const createFilter = (
  context: BaseAudioContext,
  type: BiquadFilterType,
  frequency: number,
  now: number,
  q = 0.7,
  gain = 0
): BiquadFilterNode => {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(clampFreq(frequency, context), now);
  filter.Q.setValueAtTime(q, now);
  if (gain !== 0) {
    filter.gain.setValueAtTime(gain, now);
  }
  return filter;
};

const addDecayingPartial = (
  context: BaseAudioContext,
  type: OscillatorType,
  freq: number,
  amplitude: number,
  attackSec: number,
  decaySec: number,
  now: number,
  target: AudioNode,
  cleanupNodes: AudioNode[]
): OscillatorNode | null => {
  if (freq > getMaxFreq(context)) return null;
  const osc = context.createOscillator();
  const partialGain = context.createGain();
  const safeAttack = Math.max(0.002, attackSec);
  const safeDecayEnd = Math.max(now + safeAttack + 0.01, now + decaySec);
  const stopTime = safeDecayEnd + 0.03;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  partialGain.gain.setValueAtTime(MIN_GAIN, now);
  partialGain.gain.linearRampToValueAtTime(amplitude, now + safeAttack);
  partialGain.gain.exponentialRampToValueAtTime(MIN_GAIN, safeDecayEnd);

  osc.connect(partialGain);
  partialGain.connect(target);
  osc.start(now);
  osc.stop(stopTime);

  cleanupNodes.push(partialGain);
  return osc;
};

const addScaledOscillator = (
  context: BaseAudioContext,
  type: OscillatorType,
  freq: number,
  amplitude: number,
  now: number,
  stopTime: number,
  target: AudioNode,
  cleanupNodes: AudioNode[]
): OscillatorNode | null => {
  if (freq > getMaxFreq(context)) return null;
  const osc = context.createOscillator();
  const partialGain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  partialGain.gain.setValueAtTime(amplitude, now);
  osc.connect(partialGain);
  partialGain.connect(target);
  osc.start(now);
  osc.stop(stopTime);
  cleanupNodes.push(partialGain);
  return osc;
};

const addNoiseBurst = (
  context: BaseAudioContext,
  bufferDurSec: number,
  filterType: BiquadFilterType,
  filterFreq: number,
  q: number,
  peakGain: number,
  attackSec: number,
  endSec: number,
  now: number,
  target: AudioNode,
  cleanupNodes: AudioNode[]
): void => {
  const source = createNoiseSource(context, bufferDurSec);
  const filter = createFilter(context, filterType, filterFreq, now, q);
  const gain = context.createGain();
  const safeAttack = Math.max(0.001, attackSec);
  const safeEnd = Math.max(now + safeAttack + 0.005, now + endSec);

  gain.gain.setValueAtTime(MIN_GAIN, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + safeAttack);
  gain.gain.exponentialRampToValueAtTime(MIN_GAIN, safeEnd);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(target);
  source.start(now);
  cleanupNodes.push(filter, gain);
};

export const playInstrumentOnContext = (
  context: BaseAudioContext,
  freq: number,
  instrument: string,
  duration = 0.4,
  now = context.currentTime,
  isOffline = false
): void => {
  const bus = getMasterBus(context);
  const safeFreq = clampFreq(freq, context);
  const safeDuration = Math.max(0.08, duration);
  const cleanupNodes: AudioNode[] = [];

  if (instrument === 'marimba') {
    const ringDuration = Math.max(0.45, safeDuration * 0.85);
    const stopTime = now + ringDuration + 0.05;
    const toneFilter = createFilter(context, 'lowpass', safeFreq * 6, now, 0.7);
    const output = context.createGain();
    output.gain.setValueAtTime(1, now);

    addDecayingPartial(context, 'sine', safeFreq, 0.36, 0.003, ringDuration, now, toneFilter, cleanupNodes);
    addDecayingPartial(
      context,
      'sine',
      safeFreq * 3.98,
      0.08,
      0.002,
      Math.min(0.14, ringDuration * 0.32),
      now,
      toneFilter,
      cleanupNodes
    );
    addDecayingPartial(context, 'sine', safeFreq * 9.2, 0.02, 0.002, 0.035, now, toneFilter, cleanupNodes);

    // Soft rubber-mallet thump
    addNoiseBurst(context, 0.035, 'bandpass', safeFreq * 2.2, 1.6, 0.16, 0.002, 0.024, now, output, cleanupNodes);

    toneFilter.connect(output);
    connectVoiceToBus(context, output, bus, 0.18, cleanupNodes, now);
    cleanupNodes.push(toneFilter, output);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
    return;
  }

  if (instrument === 'piano') {
    const decayDuration = Math.max(1.35, safeDuration + 0.85);
    const stopTime = now + decayDuration + 0.08;
    const filter = createFilter(context, 'lowpass', safeFreq * 7, now, 0.7);
    filter.frequency.exponentialRampToValueAtTime(clampFreq(safeFreq * 2.2, context), now + 0.55);

    const output = context.createGain();
    output.gain.setValueAtTime(1, now);

    // Unison fundamental pair + fast-decaying upper harmonics
    addDecayingPartial(context, 'sine', safeFreq, 0.22, 0.004, decayDuration, now, filter, cleanupNodes);
    addDecayingPartial(
      context,
      'triangle',
      safeFreq * 1.0008,
      0.12,
      0.004,
      decayDuration * 0.92,
      now,
      filter,
      cleanupNodes
    );
    addDecayingPartial(context, 'sine', safeFreq * 2, 0.14, 0.004, decayDuration * 0.62, now, filter, cleanupNodes);
    addDecayingPartial(context, 'sine', safeFreq * 3, 0.075, 0.004, decayDuration * 0.42, now, filter, cleanupNodes);
    addDecayingPartial(context, 'sine', safeFreq * 4, 0.038, 0.004, decayDuration * 0.26, now, filter, cleanupNodes);
    addDecayingPartial(context, 'sine', safeFreq * 5, 0.018, 0.004, decayDuration * 0.16, now, filter, cleanupNodes);

    // Felt-hammer attack transient
    addNoiseBurst(context, 0.04, 'bandpass', safeFreq * 3.5, 1.5, 0.11, 0.003, 0.028, now, filter, cleanupNodes);

    filter.connect(output);
    connectVoiceToBus(context, output, bus, 0.24, cleanupNodes, now);
    cleanupNodes.push(filter, output);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
    return;
  }

  if (instrument === 'woodwind') {
    const attack = Math.min(0.055, safeDuration * 0.25);
    const sustainEnd = Math.max(now + attack + 0.01, now + safeDuration);
    const release = 0.16;
    const stopTime = sustainEnd + release + 0.04;

    const filter = createFilter(context, 'lowpass', safeFreq * 4.5, now, 0.8);
    const voiceGain = context.createGain();
    voiceGain.gain.setValueAtTime(MIN_GAIN, now);
    voiceGain.gain.linearRampToValueAtTime(1.0, now + attack);
    voiceGain.gain.setValueAtTime(1.0, sustainEnd);
    voiceGain.gain.exponentialRampToValueAtTime(MIN_GAIN, sustainEnd + release);

    const oscs = [
      addScaledOscillator(context, 'sine', safeFreq, 0.26, now, stopTime, filter, cleanupNodes),
      addScaledOscillator(context, 'sine', safeFreq * 2, 0.055, now, stopTime, filter, cleanupNodes),
      addScaledOscillator(context, 'sine', safeFreq * 3, 0.03, now, stopTime, filter, cleanupNodes),
      addScaledOscillator(context, 'sine', safeFreq * 4, 0.012, now, stopTime, filter, cleanupNodes),
    ].filter((osc): osc is OscillatorNode => osc !== null);

    // Gentle delayed vibrato
    const vibrato = context.createOscillator();
    const vibratoGain = context.createGain();
    const vibratoRampEnd = Math.max(now + 0.01, now + Math.min(0.22, safeDuration));
    vibrato.frequency.setValueAtTime(5.2, now);
    vibratoGain.gain.setValueAtTime(0, now);
    vibratoGain.gain.linearRampToValueAtTime(safeFreq * 0.006, vibratoRampEnd);
    vibrato.connect(vibratoGain);
    oscs.forEach((osc) => vibratoGain.connect(osc.frequency));
    vibrato.start(now);
    vibrato.stop(stopTime);

    // Brief attack breath chiff
    addNoiseBurst(
      context,
      0.07,
      'bandpass',
      safeFreq * 2.2,
      2.0,
      0.065,
      Math.min(0.02, attack),
      0.065,
      now,
      voiceGain,
      cleanupNodes
    );

    filter.connect(voiceGain);
    connectVoiceToBus(context, voiceGain, bus, 0.24, cleanupNodes, now);
    cleanupNodes.push(filter, voiceGain, vibratoGain);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
    return;
  }

  if (instrument === 'strings') {
    const attack = Math.min(0.11, safeDuration * 0.42);
    const sustainEnd = Math.max(now + attack + 0.01, now + safeDuration);
    const release = 0.28;
    const stopTime = sustainEnd + release + 0.05;

    const filter = createFilter(context, 'lowpass', safeFreq * 2.4, now, 0.6);
    filter.frequency.linearRampToValueAtTime(
      clampFreq(Math.min(safeFreq * 3.8, 4500), context),
      now + safeDuration
    );
    const bodyEq = createFilter(context, 'peaking', 900, now, 1.0, 3);

    const voiceGain = context.createGain();
    voiceGain.gain.setValueAtTime(MIN_GAIN, now);
    voiceGain.gain.linearRampToValueAtTime(0.19, now + attack);
    voiceGain.gain.setValueAtTime(0.19, sustainEnd);
    voiceGain.gain.exponentialRampToValueAtTime(MIN_GAIN, sustainEnd + release);

    const oscs = [0.9965, 1, 1.0035]
      .map((ratio) =>
        addScaledOscillator(context, 'sawtooth', safeFreq * ratio, 0.5, now, stopTime, filter, cleanupNodes)
      )
      .filter((osc): osc is OscillatorNode => osc !== null);

    // Subtle delayed ensemble vibrato
    const vibrato = context.createOscillator();
    const vibratoGain = context.createGain();
    const vibratoRampEnd = Math.max(now + 0.01, now + Math.min(0.18, safeDuration));
    vibrato.frequency.setValueAtTime(5.0, now);
    vibratoGain.gain.setValueAtTime(0, now);
    vibratoGain.gain.linearRampToValueAtTime(safeFreq * 0.004, vibratoRampEnd);
    vibrato.connect(vibratoGain);
    oscs.forEach((osc) => vibratoGain.connect(osc.frequency));
    vibrato.start(now);
    vibrato.stop(stopTime);

    filter.connect(bodyEq);
    bodyEq.connect(voiceGain);
    connectVoiceToBus(context, voiceGain, bus, 0.32, cleanupNodes, now);
    cleanupNodes.push(filter, bodyEq, voiceGain, vibratoGain);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
    return;
  }

  // Default / Synth
  const attack = 0.008;
  const decayEnd = Math.max(now + attack + 0.01, Math.min(now + 0.14, now + safeDuration * 0.6));
  const sustainEnd = Math.max(decayEnd + 0.01, now + safeDuration);
  const release = 0.14;
  const stopTime = sustainEnd + release + 0.04;

  const filter = createFilter(context, 'lowpass', Math.min(safeFreq * 7, 8500), now, 1.8);
  filter.frequency.exponentialRampToValueAtTime(
    clampFreq(Math.min(safeFreq * 2.2, 2600), context),
    now + Math.min(0.24, safeDuration)
  );

  const voiceGain = context.createGain();
  voiceGain.gain.setValueAtTime(MIN_GAIN, now);
  voiceGain.gain.linearRampToValueAtTime(0.95, now + attack);
  voiceGain.gain.exponentialRampToValueAtTime(0.62, decayEnd);
  voiceGain.gain.setValueAtTime(0.62, sustainEnd);
  voiceGain.gain.exponentialRampToValueAtTime(MIN_GAIN, sustainEnd + release);

  addScaledOscillator(context, 'sawtooth', safeFreq * 0.998, 0.14, now, stopTime, filter, cleanupNodes);
  addScaledOscillator(context, 'sawtooth', safeFreq * 1.002, 0.14, now, stopTime, filter, cleanupNodes);
  addScaledOscillator(context, 'triangle', safeFreq * 0.5, 0.1, now, stopTime, filter, cleanupNodes);

  filter.connect(voiceGain);
  connectVoiceToBus(context, voiceGain, bus, 0.2, cleanupNodes, now);
  cleanupNodes.push(filter, voiceGain);
  scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
};

export const playDrumOnContext = (
  context: BaseAudioContext,
  type: string,
  now = context.currentTime,
  isOffline = false
): void => {
  const bus = getMasterBus(context);
  const cleanupNodes: AudioNode[] = [];

  if (type === 'kick') {
    const dur = 0.28;
    const stopTime = now + dur + 0.04;
    const output = context.createGain();
    output.gain.setValueAtTime(1, now);

    const osc = context.createOscillator();
    const oscGain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.065);
    oscGain.gain.setValueAtTime(MIN_GAIN, now);
    oscGain.gain.linearRampToValueAtTime(0.55, now + 0.003);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(now);
    osc.stop(stopTime);
    cleanupNodes.push(oscGain, output);

    // Subtle beater click
    addNoiseBurst(context, 0.025, 'bandpass', 1800, 1.5, 0.16, 0.001, 0.018, now, output, cleanupNodes);

    connectVoiceToBus(context, output, bus, 0.04, cleanupNodes, now);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
    return;
  }

  if (type === 'tom') {
    const dur = 0.26;
    const stopTime = now + dur + 0.04;
    const output = context.createGain();
    output.gain.setValueAtTime(1, now);

    const osc = context.createOscillator();
    const oscGain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.09);
    oscGain.gain.setValueAtTime(MIN_GAIN, now);
    oscGain.gain.linearRampToValueAtTime(0.45, now + 0.003);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(now);
    osc.stop(stopTime);
    cleanupNodes.push(oscGain, output);

    // Light stick transient
    addNoiseBurst(context, 0.025, 'bandpass', 900, 1.6, 0.1, 0.001, 0.018, now, output, cleanupNodes);

    connectVoiceToBus(context, output, bus, 0.16, cleanupNodes, now);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
    return;
  }

  if (type === 'snare') {
    const stopTime = now + 0.2;
    const output = context.createGain();
    output.gain.setValueAtTime(1, now);

    // Shell body sweep
    const osc = context.createOscillator();
    const oscGain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(215, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.05);
    oscGain.gain.setValueAtTime(MIN_GAIN, now);
    oscGain.gain.linearRampToValueAtTime(0.32, now + 0.002);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
    osc.connect(oscGain);
    oscGain.connect(output);
    osc.start(now);
    osc.stop(now + 0.13);

    // Snare wires: highpass + crisp midrange peaking
    const noise = createNoiseSource(context, 0.18);
    const hp = createFilter(context, 'highpass', 1200, now, 0.7);
    const peak = createFilter(context, 'peaking', 2800, now, 1.2, 4);
    const noiseGain = context.createGain();
    noiseGain.gain.setValueAtTime(MIN_GAIN, now);
    noiseGain.gain.linearRampToValueAtTime(0.36, now + 0.002);
    noiseGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    noise.connect(hp);
    hp.connect(peak);
    peak.connect(noiseGain);
    noiseGain.connect(output);
    noise.start(now);

    connectVoiceToBus(context, output, bus, 0.18, cleanupNodes, now);
    cleanupNodes.push(oscGain, hp, peak, noiseGain, output);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
    return;
  }

  if (type === 'hihat' || type === 'symbol') {
    const isSymbol = type === 'symbol';
    const dur = isSymbol ? 0.55 : 0.065;
    const stopTime = now + dur + 0.04;
    const output = context.createGain();
    output.gain.setValueAtTime(1, now);

    // Inharmonic metallic partials
    const metalBus = context.createGain();
    const metalFilter = createFilter(context, 'highpass', isSymbol ? 4500 : 7000, now, 0.8);
    metalBus.gain.setValueAtTime(MIN_GAIN, now);
    metalBus.gain.linearRampToValueAtTime(isSymbol ? 0.18 : 0.14, now + 0.002);
    metalBus.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    METALLIC_PARTIALS.forEach((partialFreq) => {
      addScaledOscillator(
        context,
        'square',
        clampFreq(partialFreq * (isSymbol ? 1.15 : 1.0), context),
        0.16,
        now,
        stopTime,
        metalFilter,
        cleanupNodes
      );
    });
    metalFilter.connect(metalBus);
    metalBus.connect(output);

    // Shimmer noise layer
    addNoiseBurst(
      context,
      dur + 0.02,
      'highpass',
      isSymbol ? 5500 : 8000,
      0.7,
      isSymbol ? 0.2 : 0.14,
      0.002,
      dur,
      now,
      output,
      cleanupNodes
    );

    connectVoiceToBus(context, output, bus, isSymbol ? 0.26 : 0.06, cleanupNodes, now);
    cleanupNodes.push(metalFilter, metalBus, output);
    scheduleDisconnect(cleanupNodes, stopTime - now, isOffline);
  }
};
