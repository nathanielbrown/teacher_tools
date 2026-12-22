import React, { useCallback, useRef, useState } from 'react';
import { getSvgPoint } from '@utils';
import { CLOUD_HEIGHT, CLOUD_WIDTH } from './shapeMask';
import type { OutlineStroke, Point } from './types';

interface OutlinePadProps {
  strokes: OutlineStroke[];
  onChange: (next: OutlineStroke[]) => void;
  compact?: boolean;
  hintText?: string;
  className?: string;
}

const MIN_POINT_DIST_SQ = 0.012 * 0.012;

const round3 = (n: number): number => Math.round(n * 1000) / 1000;

const toNormalizedPoint = (svg: SVGSVGElement, clientX: number, clientY: number): Point | null => {
  const pt = getSvgPoint(svg, clientX, clientY);
  if (pt) {
    return {
      x: round3(Math.max(0.01, Math.min(0.99, pt.x / CLOUD_WIDTH))),
      y: round3(Math.max(0.01, Math.min(0.99, pt.y / CLOUD_HEIGHT))),
    };
  }
  const rect = svg.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: round3(Math.max(0.01, Math.min(0.99, (clientX - rect.left) / rect.width))),
    y: round3(Math.max(0.01, Math.min(0.99, (clientY - rect.top) / rect.height))),
  };
};

const pointsToPathD = (points: Point[], closed: boolean): string => {
  if (points.length === 0) return '';
  const cmds = points.map((p, idx) => {
    const prefix = idx === 0 ? 'M' : 'L';
    return `${prefix}${(p.x * CLOUD_WIDTH).toFixed(1)},${(p.y * CLOUD_HEIGHT).toFixed(1)}`;
  });
  if (closed && points.length >= 3) {
    cmds.push('Z');
  }
  return cmds.join(' ');
};

/**
 * Interactive SVG drawing pad that records normalized outline strokes for custom word cloud shapes.
 */
export const OutlinePad: React.FC<OutlinePadProps> = ({
  strokes,
  onChange,
  compact = false,
  hintText,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const activePointsRef = useRef<Point[]>([]);
  const [activePoints, setActivePoints] = useState<Point[]>([]);

  const handlePointerDown = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    if (typeof svg.setPointerCapture === 'function') {
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors in synthetic events / JSDOM
      }
    }

    const pt = toNormalizedPoint(svg, e.clientX, e.clientY);
    if (!pt) return;
    activePointsRef.current = [pt];
    setActivePoints([pt]);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (activePointsRef.current.length === 0) return;
    const svg = svgRef.current;
    if (!svg) return;

    e.preventDefault();
    const pt = toNormalizedPoint(svg, e.clientX, e.clientY);
    if (!pt) return;
    const prev = activePointsRef.current[activePointsRef.current.length - 1];
    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    if (dx * dx + dy * dy < MIN_POINT_DIST_SQ) return;

    const next = [...activePointsRef.current, pt];
    activePointsRef.current = next;
    setActivePoints(next);
  }, []);

  const finishStroke = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (svg && typeof svg.releasePointerCapture === 'function') {
        try {
          svg.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore release errors when capture wasn't acquired
        }
      }

      const pts = activePointsRef.current;
      activePointsRef.current = [];
      setActivePoints([]);

      if (pts.length >= 2) {
        onChange([...strokes, { points: pts }]);
      }
    },
    [onChange, strokes]
  );

  const hasContent = strokes.length > 0 || activePoints.length > 0;
  const activeFirst = activePoints[0];
  const activeLast = activePoints[activePoints.length - 1];

  return (
    <div
      className={`relative rounded-2xl border-2 border-dashed border-border bg-surface-muted overflow-hidden ${className}`}
    >
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CLOUD_WIDTH} ${CLOUD_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className="w-full h-full block touch-none cursor-crosshair select-none"
        role="img"
        aria-label={hintText ?? 'Draw an outline shape'}
      >
        {/* Subtle guide crosshair */}
        <line
          x1={CLOUD_WIDTH / 2}
          y1={40}
          x2={CLOUD_WIDTH / 2}
          y2={CLOUD_HEIGHT - 40}
          className="stroke-border"
          strokeWidth={compact ? 6 : 2}
          strokeDasharray={compact ? '18 18' : '10 10'}
        />
        <line
          x1={40}
          y1={CLOUD_HEIGHT / 2}
          x2={CLOUD_WIDTH - 40}
          y2={CLOUD_HEIGHT / 2}
          className="stroke-border"
          strokeWidth={compact ? 6 : 2}
          strokeDasharray={compact ? '18 18' : '10 10'}
        />

        {/* Committed strokes */}
        {strokes.map((stroke, idx) => {
          const isClosed = stroke.points.length >= 3;
          return (
            <path
              key={idx}
              d={pointsToPathD(stroke.points, isClosed)}
              className="fill-primary/15 stroke-primary"
              strokeWidth={compact ? 16 : 8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Active stroke preview */}
        {activePoints.length >= 2 && (
          <>
            {activePoints.length >= 3 && (
              <path
                d={pointsToPathD(activePoints, true)}
                className="fill-primary/10 stroke-none"
              />
            )}
            <path
              d={pointsToPathD(activePoints, false)}
              fill="none"
              className="stroke-primary"
              strokeWidth={compact ? 16 : 8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {activePoints.length >= 3 && activeFirst && activeLast && (
              <line
                x1={activeLast.x * CLOUD_WIDTH}
                y1={activeLast.y * CLOUD_HEIGHT}
                x2={activeFirst.x * CLOUD_WIDTH}
                y2={activeFirst.y * CLOUD_HEIGHT}
                className="stroke-primary/50"
                strokeWidth={compact ? 10 : 5}
                strokeDasharray="16 14"
                strokeLinecap="round"
              />
            )}
          </>
        )}
      </svg>

      {!hasContent && hintText && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
          <span
            className={`font-bold text-text/50 ${
              compact ? 'text-[11px]' : 'text-sm md:text-base'
            }`}
          >
            {hintText}
          </span>
        </div>
      )}
    </div>
  );
};
