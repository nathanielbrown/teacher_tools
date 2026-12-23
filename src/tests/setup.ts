import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock requestAnimationFrame and cancelAnimationFrame to avoid infinite loops in JSDOM
global.requestAnimationFrame = window.requestAnimationFrame = vi.fn().mockImplementation(() => 0);
global.cancelAnimationFrame = window.cancelAnimationFrame = vi.fn().mockImplementation(() => {});

// Mock Path2D for JSDOM
(global as any).Path2D = class Path2D {
  moveTo() {}
  lineTo() {}
  closePath() {}
  arc() {}
};

// Mock AudioContext
const createMockAudioParam = (value = 0) => ({
  value,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
});

(global as any).AudioContext = class AudioContext {
  sampleRate = 44100;
  destination = {};
  createOscillator() {
    return {
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      type: 'sine',
      frequency: createMockAudioParam(440),
    };
  }
  createGain() {
    return {
      connect: vi.fn(),
      disconnect: vi.fn(),
      gain: createMockAudioParam(0),
    };
  }
  createBiquadFilter() {
    return {
      connect: vi.fn(),
      disconnect: vi.fn(),
      type: 'lowpass',
      frequency: createMockAudioParam(350),
      Q: createMockAudioParam(1),
      gain: createMockAudioParam(0),
    };
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const channelData = Array.from({ length: channels }, () => new Float32Array(length));
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: (idx: number) => channelData[idx],
    };
  }
  createBufferSource() {
    return {
      buffer: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
  }
  createDynamicsCompressor() {
    return {
      connect: vi.fn(),
      disconnect: vi.fn(),
      threshold: createMockAudioParam(-24),
      knee: createMockAudioParam(30),
      ratio: createMockAudioParam(12),
      attack: createMockAudioParam(0.003),
      release: createMockAudioParam(0.25),
    };
  }
  createConvolver() {
    return {
      buffer: null,
      normalize: true,
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
  }
  decodeAudioData() { return Promise.resolve(); }
  resume() { return Promise.resolve(); }
  close() { return Promise.resolve(); }
  get currentTime() { return 0; }
};
(global as unknown as Record<string, unknown>).webkitAudioContext = (global as unknown as Record<string, unknown>).AudioContext;

// Mock canvas getContext
HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  strokeRect: vi.fn(),
  beginPath: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  stroke: vi.fn(),
  save: vi.fn(),
  restore: vi.fn(),
  translate: vi.fn(),
  rotate: vi.fn(),
  createRadialGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
  createLinearGradient: vi.fn().mockReturnValue({ addColorStop: vi.fn() }),
  fillText: vi.fn(),
  strokeText: vi.fn(),
  setLineDash: vi.fn(),
  measureText: vi.fn().mockReturnValue({ width: 10 }),
  scale: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  closePath: vi.fn(),
  drawImage: vi.fn(),
});

// Mock canvas-confetti
vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

// Mock matter-js as it can be heavy and might not work well in JSDOM
vi.mock('matter-js', () => ({
  default: {
    Engine: { 
      create: vi.fn(() => ({ 
        world: {}, 
        gravity: { x: 0, y: 1 },
        positionIterations: 6,
        velocityIterations: 4
      })), 
      clear: vi.fn(),
      update: vi.fn()
    },
    Render: { create: vi.fn(() => ({ canvas: {} })), run: vi.fn() },
    Runner: { create: vi.fn(), run: vi.fn(), stop: vi.fn() },
    Bodies: { 
      rectangle: vi.fn(() => ({ position: { x: 0, y: 0 }, render: {}, angle: 0 })),
      circle: vi.fn(() => ({ position: { x: 0, y: 0 }, render: {}, angle: 0 }))
    },
    World: { add: vi.fn(), remove: vi.fn(), clear: vi.fn() },
    Events: { on: vi.fn(), off: vi.fn() },
    Query: { point: vi.fn(() => []) },
    Composite: { 
      add: vi.fn(), 
      remove: vi.fn(),
      clear: vi.fn(),
      allBodies: vi.fn(() => [])
    },
    Mouse: { create: vi.fn() },
    MouseConstraint: { create: vi.fn() },
    Constraint: { create: vi.fn(() => ({})) },
  }
}));

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});
