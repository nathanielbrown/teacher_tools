import { useEffect, useRef, useState, RefObject } from 'react';

/**
 * Runs a requestAnimationFrame loop while `isActive` is true.
 * Stores the callback in a ref so the loop is never torn down on re-renders.
 */
export const useAnimationFrame = (
  callback: (deltaMs: number, timestamp: number) => void,
  isActive = true
): void => {
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!isActive) return;

    let frameId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const deltaMs = Math.max(0, now - lastTime);
      lastTime = now;
      callbackRef.current(deltaMs, now);
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isActive]);
};

/**
 * Keeps a canvas element's backing dimensions synced with its container.
 */
export const useCanvasResize = (
  canvasRef: RefObject<HTMLCanvasElement | null>,
  containerRef: RefObject<HTMLElement | null>,
  onResize?: (width: number, height: number) => void
): void => {
  const onResizeRef = useRef(onResize);
  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      onResizeRef.current?.(width, height);
    };

    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    window.addEventListener('resize', updateSize);
    updateSize();

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [canvasRef, containerRef]);
};

export interface UseResizeObserverOptions {
  includeWindowResize?: boolean;
}

/**
 * Observes size changes on an element ref via ResizeObserver (and optionally window resize).
 * Stores `onResize` in a ref so the observer does not re-subscribe on callback identity changes.
 */
export const useResizeObserver = (
  ref: RefObject<HTMLElement | null>,
  onResize: (element: HTMLElement) => void,
  deps: readonly unknown[] = [],
  options?: UseResizeObserverOptions
): void => {
  const includeWindowResize = options?.includeWindowResize ?? false;
  const onResizeRef = useRef(onResize);
  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handleResize = () => {
      if (ref.current) onResizeRef.current(ref.current);
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(el);
    if (includeWindowResize) {
      window.addEventListener('resize', handleResize);
    }

    return () => {
      observer.disconnect();
      if (includeWindowResize) {
        window.removeEventListener('resize', handleResize);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, includeWindowResize, ...deps]);
};

/**
 * Tracks an element's rendered bounding-box dimensions via ResizeObserver.
 */
export const useElementSize = (
  ref: RefObject<HTMLElement | null>,
  initialSize: { width: number; height: number } = { width: 0, height: 0 },
  deps: readonly unknown[] = []
): { width: number; height: number } => {
  const [size, setSize] = useState(initialSize);

  useResizeObserver(
    ref,
    (el) => {
      const rect = el.getBoundingClientRect();
      setSize((prev) =>
        prev.width === rect.width && prev.height === rect.height
          ? prev
          : { width: rect.width, height: rect.height }
      );
    },
    deps
  );

  return size;
};

/**
 * Converts a pointer/mouse/touch event into canvas-space coordinates.
 */
export const getCanvasPoint = (
  clientX: number,
  clientY: number,
  canvas: HTMLCanvasElement,
  logicalWidth?: number,
  logicalHeight?: number
): { x: number; y: number } => {
  const rect = canvas.getBoundingClientRect();
  const targetWidth = logicalWidth ?? canvas.width;
  const targetHeight = logicalHeight ?? canvas.height;
  const scaleX = rect.width > 0 ? targetWidth / rect.width : 1;
  const scaleY = rect.height > 0 ? targetHeight / rect.height : 1;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
};
