/// <reference types="vite/client" />

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface Window {
  deferredPrompt?: BeforeInstallPromptEvent | null;
}

interface Navigator {
  standalone?: boolean;
}

declare module '*.css' {
  const content: { [className: string]: string };
  export default content;
}

declare module '*.png' {
  const value: string;
  export default value;
}

declare module '*.jpg' {
  const value: string;
  export default value;
}

declare module '*.svg' {
  const value: string;
  export default value;
}

declare module 'canvas-confetti' {
  interface ConfettiOptions {
    particleCount?: number;
    angle?: number;
    spread?: number;
    startVelocity?: number;
    decay?: number;
    gravity?: number;
    drift?: number;
    ticks?: number;
    origin?: { x?: number; y?: number };
    colors?: string[];
    shapes?: string[];
    scalar?: number;
    zIndex?: number;
    disableForReducedMotion?: boolean;
  }
  export default function confetti(options?: ConfettiOptions): Promise<null> | null;
}

declare module 'matter-js' {
  namespace Matter {
    export interface Vector {
      x: number;
      y: number;
    }
    export interface Body {
      id: number;
      label: string;
      position: Vector;
      velocity: Vector;
      angle: number;
      isStatic?: boolean;
      circleRadius?: number;
      render: Record<string, unknown>;
    }
    export interface World {
      bodies: Body[];
    }
    export interface Engine {
      world: World;
      gravity: Vector;
      positionIterations: number;
      velocityIterations: number;
    }
    export interface Render {
      canvas: HTMLCanvasElement;
    }
    export interface Runner {
      enabled?: boolean;
    }
    export interface CollisionPair {
      bodyA: Body;
      bodyB: Body;
    }
    export interface CollisionEvent {
      pairs: CollisionPair[];
    }
    export const Engine: {
      create(options?: Record<string, unknown>): Engine;
      clear(engine: Engine): void;
      update(engine: Engine, delta?: number): void;
    };
    export const Render: {
      create(options: Record<string, unknown>): Render;
      run(render: Render): void;
      stop(render: Render): void;
    };
    export const Runner: {
      create(): Runner;
      run(runner: Runner, engine: Engine): void;
      stop(runner: Runner): void;
    };
    export const Bodies: {
      rectangle(x: number, y: number, w: number, h: number, options?: Record<string, unknown>): Body;
      circle(x: number, y: number, r: number, options?: Record<string, unknown>): Body;
      fromVertices(x: number, y: number, vertexSets: Vector[][], options?: Record<string, unknown>): Body;
    };
    export const Body: {
      setPosition(body: Body, pos: Vector): void;
      setVelocity(body: Body, vel: Vector): void;
      setAngularVelocity(body: Body, vel: number): void;
      applyForce(body: Body, pos: Vector, force: Vector): void;
    };
    export const Vector: {
      magnitude(v: Vector): number;
    };
    export const World: {
      add(world: World, bodies: Body | Body[]): void;
      remove(world: World, bodies: Body | Body[]): void;
      clear(world: World, keepStatic?: boolean): void;
    };
    export const Composite: {
      add(world: World, bodies: Body | Body[]): void;
      remove(world: World, bodies: Body | Body[]): void;
      clear(world: World, keepStatic?: boolean): void;
      allBodies(world: World): Body[];
    };
    export const Query: {
      point(bodies: Body[], point: Vector): Body[];
    };
    export const Events: {
      on(obj: Engine, eventName: string, callback: (event: CollisionEvent) => void): void;
      off(obj: Engine, eventName: string, callback?: (event: CollisionEvent) => void): void;
    };
  }
  export default Matter;
}

declare module 'midi-writer-js' {
  namespace MidiWriter {
    class Track {
      setTempo(bpm: number): void;
      addEvent(event: unknown): void;
    }
    class NoteEvent {
      constructor(fields: {
        pitch: number[] | string[];
        duration: string;
        tick?: number;
        channel?: number;
      });
    }
    class ProgramChangeEvent {
      constructor(fields: { instrument: number });
    }
    class Writer {
      constructor(tracks: Track[]);
      base64(): string;
    }
  }
  export default MidiWriter;
}
