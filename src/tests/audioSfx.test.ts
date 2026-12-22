import { describe, it, expect, vi } from 'vitest';
import {
  playTickOnContext,
  playAlarmOnContext,
  playSuccessOnContext,
} from '../utils/audio/sfx';

interface CreatedOscillator {
  type: OscillatorType;
  setValueAtTime: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

const createSpyAudioContext = () => {
  const oscillators: CreatedOscillator[] = [];

  const ctx = {
    currentTime: 0,
    destination: {},
    createOscillator: vi.fn(() => {
      const setValueAtTime = vi.fn();
      const start = vi.fn();
      const stop = vi.fn();
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: {
          value: 440,
          setValueAtTime,
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start,
        stop,
      };
      const record: CreatedOscillator = {
        get type() {
          return osc.type;
        },
        setValueAtTime,
        start,
        stop,
      };
      oscillators.push(record);
      return osc;
    }),
    createGain: vi.fn(() => ({
      connect: vi.fn(),
      gain: {
        value: 0,
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
    })),
  } as unknown as AudioContext;

  return { ctx, oscillators };
};

describe('classic chime audio synthesis', () => {
  it('plays classic tick as a layered sine chime without pitch drop', () => {
    const { ctx, oscillators } = createSpyAudioContext();

    playTickOnContext(ctx, 'classic', 1.0, false);

    // Fundamental + chime overtone
    expect(oscillators).toHaveLength(2);
    expect(oscillators.every((o) => o.type === 'sine')).toBe(true);
    expect(oscillators[0].setValueAtTime).toHaveBeenCalledWith(1046.5, 1.0);
    expect(oscillators[1].setValueAtTime).toHaveBeenCalledWith(1046.5 * 2.756, 1.0);
  });

  it('plays classic alarm as an overlapping 4-note major chime arpeggio with sine oscillators', () => {
    const { ctx, oscillators } = createSpyAudioContext();

    playAlarmOnContext(ctx, 'classic', false);

    // 4 notes × (fundamental + overtone) = 8 sine oscillators, no harsh square wave
    expect(oscillators).toHaveLength(8);
    expect(oscillators.every((o) => o.type === 'sine')).toBe(true);
    expect(oscillators.some((o) => o.type === 'square')).toBe(false);

    const startTimes = oscillators.map((o) => o.start.mock.calls[0][0]);
    expect(startTimes).toEqual([0, 0, 0.18, 0.18, 0.36, 0.36, 0.54, 0.54]);
  });

  it('skips ultrasonic overtones when classic alarm runs in child mode', () => {
    const { ctx, oscillators } = createSpyAudioContext();

    playAlarmOnContext(ctx, 'classic', true);

    expect(oscillators).toHaveLength(4);
    expect(oscillators.every((o) => o.type === 'sine')).toBe(true);
  });

  it('plays classic success as a 3-note ascending chime triad', () => {
    const { ctx, oscillators } = createSpyAudioContext();

    playSuccessOnContext(ctx, 'classic');

    expect(oscillators).toHaveLength(6);
    expect(oscillators.every((o) => o.type === 'sine')).toBe(true);
  });
});
