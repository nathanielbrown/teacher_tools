import { describe, it, expect, vi } from 'vitest';
import { playInstrumentOnContext, playDrumOnContext } from '../utils/audio/synth';

interface ScheduledEvent {
  method: string;
  value: number;
  time: number;
}

const createTrackedParam = (initial = 0, events?: ScheduledEvent[]) => {
  const record = (method: string) =>
    vi.fn((value: number, time: number) => {
      events?.push({ method, value, time });
    });

  return {
    value: initial,
    setValueAtTime: record('setValueAtTime'),
    linearRampToValueAtTime: record('linearRampToValueAtTime'),
    exponentialRampToValueAtTime: record('exponentialRampToValueAtTime'),
  };
};

const createSpyContext = (opts?: {
  sampleRate?: number;
  includeMasterNodes?: boolean;
}) => {
  const sampleRate = opts?.sampleRate ?? 44100;
  const includeMasterNodes = opts?.includeMasterNodes ?? true;
  const destination = { name: 'destination', connect: vi.fn(), disconnect: vi.fn() };
  const paramTimelines: ScheduledEvent[][] = [];
  const filterFreqs: number[] = [];
  const oscFreqs: number[] = [];
  const connectedTargets: unknown[] = [];

  const trackNode = <T extends Record<string, unknown>>(node: T): T => ({
    ...node,
    connect: vi.fn((target: unknown) => {
      connectedTargets.push(target);
      return target;
    }),
    disconnect: vi.fn(),
  });

  const compressor = trackNode({
    name: 'compressor',
    threshold: createTrackedParam(-24),
    knee: createTrackedParam(30),
    ratio: createTrackedParam(12),
    attack: createTrackedParam(0.003),
    release: createTrackedParam(0.25),
  });

  const convolver = trackNode({
    name: 'convolver',
    buffer: null as AudioBuffer | null,
    normalize: true,
  });

  const createDynamicsCompressor = vi.fn(() => compressor);
  const createConvolver = vi.fn(() => convolver);

  const ctx: Record<string, unknown> = {
    currentTime: 0,
    sampleRate,
    destination,
    createOscillator: vi.fn(() => {
      const freqTimeline: ScheduledEvent[] = [];
      paramTimelines.push(freqTimeline);
      const origSet = (value: number, time: number) => {
        oscFreqs.push(value);
        freqTimeline.push({ method: 'setValueAtTime', value, time });
      };
      return trackNode({
        type: 'sine',
        frequency: {
          value: 440,
          setValueAtTime: vi.fn(origSet),
          linearRampToValueAtTime: vi.fn((value: number, time: number) => {
            oscFreqs.push(value);
            freqTimeline.push({ method: 'linearRampToValueAtTime', value, time });
          }),
          exponentialRampToValueAtTime: vi.fn((value: number, time: number) => {
            oscFreqs.push(value);
            freqTimeline.push({ method: 'exponentialRampToValueAtTime', value, time });
          }),
        },
        start: vi.fn(),
        stop: vi.fn(),
      });
    }),
    createGain: vi.fn(() => {
      const gainTimeline: ScheduledEvent[] = [];
      paramTimelines.push(gainTimeline);
      return trackNode({
        gain: createTrackedParam(0, gainTimeline),
      });
    }),
    createBiquadFilter: vi.fn(() => {
      const filterTimeline: ScheduledEvent[] = [];
      paramTimelines.push(filterTimeline);
      return trackNode({
        type: 'lowpass',
        frequency: {
          value: 350,
          setValueAtTime: vi.fn((value: number, time: number) => {
            filterFreqs.push(value);
            filterTimeline.push({ method: 'setValueAtTime', value, time });
          }),
          linearRampToValueAtTime: vi.fn((value: number, time: number) => {
            filterFreqs.push(value);
            filterTimeline.push({ method: 'linearRampToValueAtTime', value, time });
          }),
          exponentialRampToValueAtTime: vi.fn((value: number, time: number) => {
            filterFreqs.push(value);
            filterTimeline.push({ method: 'exponentialRampToValueAtTime', value, time });
          }),
        },
        Q: createTrackedParam(1),
        gain: createTrackedParam(0),
      });
    }),
    createBuffer: vi.fn((channels: number, length: number, sr: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return {
        numberOfChannels: channels,
        length,
        sampleRate: sr,
        getChannelData: (idx: number) => data[idx],
      };
    }),
    createBufferSource: vi.fn(() =>
      trackNode({
        buffer: null,
        start: vi.fn(),
        stop: vi.fn(),
      })
    ),
  };

  if (includeMasterNodes) {
    ctx.createDynamicsCompressor = createDynamicsCompressor;
    ctx.createConvolver = createConvolver;
  }

  return {
    ctx: ctx as unknown as BaseAudioContext,
    destination,
    compressor,
    convolver,
    createDynamicsCompressor,
    createConvolver,
    paramTimelines,
    oscFreqs,
    filterFreqs,
    connectedTargets,
  };
};

const INSTRUMENTS = ['marimba', 'piano', 'woodwind', 'strings', 'synth'] as const;
const DRUMS = ['kick', 'tom', 'snare', 'hihat', 'symbol'] as const;

describe('upgraded Web Audio synthesizer', () => {
  it('reuses a single master compressor and room reverb convolver per AudioContext', () => {
    const spy = createSpyContext();

    INSTRUMENTS.forEach((instrument, idx) => {
      playInstrumentOnContext(spy.ctx, 261.63 + idx * 40, instrument, 0.4, idx * 0.1, true);
    });
    DRUMS.forEach((drum, idx) => {
      playDrumOnContext(spy.ctx, drum, idx * 0.1, true);
    });

    expect(spy.createDynamicsCompressor).toHaveBeenCalledTimes(1);
    expect(spy.createConvolver).toHaveBeenCalledTimes(1);
    expect(spy.convolver.buffer).not.toBeNull();
    expect(spy.connectedTargets).toContain(spy.compressor);
    expect(spy.connectedTargets).toContain(spy.destination);
  });

  it('keeps all scheduled AudioParam times monotonically non-decreasing even for short durations', () => {
    [0.1, 0.2, 0.4].forEach((duration) => {
      INSTRUMENTS.forEach((instrument) => {
        const spy = createSpyContext();
        playInstrumentOnContext(spy.ctx, 440, instrument, duration, 1.0, true);

        spy.paramTimelines.forEach((timeline) => {
          for (let i = 1; i < timeline.length; i++) {
            expect(timeline[i].time).toBeGreaterThanOrEqual(timeline[i - 1].time);
          }
        });
      });

      DRUMS.forEach((drum) => {
        const spy = createSpyContext();
        playDrumOnContext(spy.ctx, drum, 1.0, true);

        spy.paramTimelines.forEach((timeline) => {
          for (let i = 1; i < timeline.length; i++) {
            expect(timeline[i].time).toBeGreaterThanOrEqual(timeline[i - 1].time);
          }
        });
      });
    });
  });

  it('clamps oscillator and filter frequencies safely below Nyquist for high notes', () => {
    const sampleRate = 44100;
    const nyquistSafe = Math.min(18000, sampleRate * 0.45);

    INSTRUMENTS.forEach((instrument) => {
      const spy = createSpyContext({ sampleRate });
      playInstrumentOnContext(spy.ctx, 3520, instrument, 0.4, 0, true);

      spy.oscFreqs.forEach((f) => {
        expect(f).toBeLessThanOrEqual(nyquistSafe);
      });
      spy.filterFreqs.forEach((f) => {
        expect(f).toBeLessThanOrEqual(nyquistSafe);
      });
    });
  });

  it('falls back cleanly to destination when compressor or convolver are unavailable', () => {
    const spy = createSpyContext({ includeMasterNodes: false });

    expect(() => {
      playInstrumentOnContext(spy.ctx, 440, 'piano', 0.4, 0, true);
      playDrumOnContext(spy.ctx, 'snare', 0, true);
    }).not.toThrow();

    expect(spy.connectedTargets).toContain(spy.destination);
  });
});
