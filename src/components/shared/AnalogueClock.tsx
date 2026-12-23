import React, { useRef, useState } from 'react';
import { getSvgPoint } from '@utils';

export interface ClockHandTime {
  hours: number;
  minutes: number;
}

export interface AnalogueClockProps {
  hours: number;
  minutes: number;
  seconds?: number;
  showSeconds?: boolean;
  interactive?: boolean;
  gearedHands?: boolean;
  showMinuteHelpers?: boolean;
  showPastTo?: boolean;
  ghostTarget?: ClockHandTime | null;
  size?: 'sm' | 'md' | 'lg';
  testId?: string;
  className?: string;
  onChange?: (next: ClockHandTime) => void;
  onTick?: () => void;
}

const CX = 160;
const CY = 160;
const FACE_R = 132;
const DEG_TO_RAD = Math.PI / 180;

const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
  const rad = (angleDeg - 90) * DEG_TO_RAD;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
};

const readClockAngleDeg = (
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): number | null => {
  let pt: { x: number; y: number } | null = null;
  if (typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function') {
    pt = getSvgPoint(svg, clientX, clientY);
  }
  if (!pt) {
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pt = {
      x: ((clientX - rect.left) / rect.width) * 320,
      y: ((clientY - rect.top) / rect.height) * 320,
    };
  }
  const angle = (Math.atan2(pt.y - CY, pt.x - CX) * 180) / Math.PI + 90;
  return ((angle % 360) + 360) % 360;
};

const computeAngles = (hours: number, minutes: number) => {
  const minuteDeg = (minutes % 60) * 6;
  const hourDeg = ((hours % 12) + minutes / 60) * 30;
  return { hourDeg, minuteDeg };
};

const applyGearedMinute = (
  current: ClockHandTime,
  nextMinute: number,
  gearedHands: boolean
): ClockHandTime => {
  if (!gearedHands) {
    return { hours: current.hours, minutes: nextMinute };
  }
  const diff = nextMinute - current.minutes;
  let nextHour = current.hours;
  if (diff < -30) {
    nextHour = (current.hours + 1) % 24;
  } else if (diff > 30) {
    nextHour = (current.hours - 1 + 24) % 24;
  }
  return { hours: nextHour, minutes: nextMinute };
};

/**
 * Shared classroom analogue clock component used by both TellingTime and AnalogueDigitalClock.
 * Supports live seconds, geared drag hands, minute helpers, PAST/TO shading, and ghost target hands.
 */
export const AnalogueClock: React.FC<AnalogueClockProps> = ({
  hours,
  minutes,
  seconds = 0,
  showSeconds = false,
  interactive = false,
  gearedHands = true,
  showMinuteHelpers = false,
  showPastTo = false,
  ghostTarget = null,
  size = 'md',
  testId,
  className = '',
  onChange,
  onTick,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ hand: 'hour' | 'minute'; pointerId: number } | null>(null);
  const [touchCallout, setTouchCallout] = useState<{ x: number; y: number } | null>(null);

  const clampCallout = (x: number, y: number) => ({
    x: Math.max(42, Math.min(278, x)),
    y: Math.max(26, Math.min(294, y - 44)),
  });

  const { hourDeg, minuteDeg } = computeAngles(hours, minutes);
  const ghostAngles = ghostTarget
    ? computeAngles(ghostTarget.hours, ghostTarget.minutes)
    : null;

  const hourEnd = polarToCartesian(CX, CY, 68, hourDeg);
  const minuteEnd = polarToCartesian(CX, CY, 102, minuteDeg);
  const secondEnd = polarToCartesian(CX, CY, 114, (seconds % 60) * 6);
  const secondTail = polarToCartesian(CX, CY, 22, ((seconds % 60) * 6 + 180) % 360);
  const hourKnob = polarToCartesian(CX, CY, 52, hourDeg);
  const minuteKnob = polarToCartesian(CX, CY, 88, minuteDeg);

  const readClockPoint = (
    svg: SVGSVGElement,
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    let pt: { x: number; y: number } | null = null;
    if (typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function') {
      pt = getSvgPoint(svg, clientX, clientY);
    }
    if (!pt) {
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pt = {
        x: ((clientX - rect.left) / rect.width) * 320,
        y: ((clientY - rect.top) / rect.height) * 320,
      };
    }
    return pt;
  };

  const startDrag = (
    e: React.PointerEvent<SVGElement>,
    hand: 'hour' | 'minute'
  ) => {
    if (!interactive) return;
    e.stopPropagation();
    let chosenHand = hand;
    const svg = svgRef.current;
    const angleDiff = Math.abs((((hourDeg - minuteDeg) % 360) + 540) % 360 - 180);
    if (svg && angleDiff < 18) {
      const pt = readClockPoint(svg, e.clientX, e.clientY);
      if (pt) {
        const dist = Math.hypot(pt.x - CX, pt.y - CY);
        chosenHand = dist < 68 ? 'hour' : 'minute';
      }
    }
    dragRef.current = { hand: chosenHand, pointerId: e.pointerId };
    if (e.pointerType === 'touch') {
      const pt = svg ? readClockPoint(svg, e.clientX, e.clientY) : null;
      const anchor = pt ?? (chosenHand === 'hour' ? hourKnob : minuteKnob);
      setTouchCallout(clampCallout(anchor.x, anchor.y));
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events in tests without pointer capture
    }
    onTick?.();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const svg = svgRef.current;
    if (!drag || !svg || !onChange || drag.pointerId !== e.pointerId) return;

    if (touchCallout !== null) {
      const pt = readClockPoint(svg, e.clientX, e.clientY);
      if (pt) {
        setTouchCallout(clampCallout(pt.x, pt.y));
      }
    }

    const deg = readClockAngleDeg(svg, e.clientX, e.clientY);
    if (deg === null) return;

    if (drag.hand === 'minute') {
      const nextMinute = ((Math.round(deg / 6) % 60) + 60) % 60;
      if (nextMinute !== minutes) {
        onChange(applyGearedMinute({ hours, minutes }, nextMinute, gearedHands));
      }
      return;
    }

    const nextHour12 = ((Math.round(deg / 30) % 12) + 12) % 12;
    const isPm = hours >= 12;
    const nextHour = isPm ? nextHour12 + 12 : nextHour12;
    if (nextHour !== hours) {
      onChange({ hours: nextHour, minutes });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setTouchCallout(null);
    }
  };

  const sizeClass =
    size === 'sm'
      ? 'w-32 h-32 sm:w-36 sm:h-36'
      : size === 'lg'
      ? 'w-full h-full max-w-[440px] max-h-[440px]'
      : 'w-full h-full max-w-[340px] max-h-[340px]';

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 320 320"
      role="img"
      aria-label="Analogue clock"
      data-testid={testId ?? (size === 'sm' ? 'practice-clock-mini' : 'practice-clock')}
      data-hours={hours}
      data-minutes={minutes}
      className={`${sizeClass} touch-none select-none block mx-auto ${className}`}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Outer Bezel */}
      <circle
        cx={CX}
        cy={CY}
        r={FACE_R + 14}
        className="fill-surface-muted stroke-border"
        strokeWidth={4}
      />

      {/* Clock Face */}
      <circle
        cx={CX}
        cy={CY}
        r={FACE_R}
        className="fill-surface stroke-border"
        strokeWidth={2}
      />

      {/* Optional Past (right half) / To (left half) Shading */}
      {showPastTo && (
        <g pointerEvents="none">
          <path
            d={`M ${CX} ${CY - FACE_R} A ${FACE_R} ${FACE_R} 0 0 1 ${CX} ${CY + FACE_R} Z`}
            fill="#10b981"
            fillOpacity={0.09}
          />
          <path
            d={`M ${CX} ${CY + FACE_R} A ${FACE_R} ${FACE_R} 0 0 1 ${CX} ${CY - FACE_R} Z`}
            fill="#0ea5e9"
            fillOpacity={0.09}
          />
          <line
            x1={CX}
            y1={CY - FACE_R}
            x2={CX}
            y2={CY + FACE_R}
            stroke="#64748b"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            opacity={0.35}
          />
          {size !== 'sm' && (
            <>
              <text
                x={CX + 56}
                y={CY + 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                letterSpacing="0.08em"
                fill="#059669"
                opacity={0.65}
              >
                PAST
              </text>
              <text
                x={CX - 56}
                y={CY + 4}
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                letterSpacing="0.08em"
                fill="#0284c7"
                opacity={0.65}
              >
                TO
              </text>
            </>
          )}
        </g>
      )}

      {/* 60 Minute Tick Marks */}
      <g pointerEvents="none">
        {Array.from({ length: 60 }).map((_, idx) => {
          const isHourTick = idx % 5 === 0;
          const p1 = polarToCartesian(CX, CY, FACE_R - (isHourTick ? 14 : 7), idx * 6);
          const p2 = polarToCartesian(CX, CY, FACE_R - 2, idx * 6);
          return (
            <line
              key={idx}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              className="stroke-text"
              strokeWidth={isHourTick ? 3 : 1.4}
              strokeLinecap="round"
              opacity={isHourTick ? 0.75 : 0.35}
            />
          );
        })}
      </g>

      {/* Outer Minute Helper Numbers (05..00) */}
      {showMinuteHelpers && size !== 'sm' && (
        <g pointerEvents="none">
          {Array.from({ length: 12 }).map((_, i) => {
            const val = (i + 1) * 5;
            const pos = polarToCartesian(CX, CY, FACE_R + 7, val * 6);
            return (
              <text
                key={val}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="10"
                fontWeight="800"
                fill="#0284c7"
              >
                {val === 60 ? '00' : String(val).padStart(2, '0')}
              </text>
            );
          })}
        </g>
      )}

      {/* 12 Hour Numerals */}
      <g pointerEvents="none">
        {Array.from({ length: 12 }).map((_, i) => {
          const hour = i + 1;
          const pos = polarToCartesian(CX, CY, FACE_R - 30, hour * 30);
          return (
            <text
              key={hour}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={size === 'sm' ? '22' : '24'}
              fontWeight="900"
              className="fill-text"
            >
              {hour}
            </text>
          );
        })}
      </g>

      {/* Ghost Target Hands */}
      {ghostAngles && (
        <g data-testid="clock-ghost-hands" pointerEvents="none">
          {(() => {
            const gHour = polarToCartesian(CX, CY, 68, ghostAngles.hourDeg);
            const gMin = polarToCartesian(CX, CY, 102, ghostAngles.minuteDeg);
            return (
              <>
                <line
                  x1={CX}
                  y1={CY}
                  x2={gHour.x}
                  y2={gHour.y}
                  stroke="#10b981"
                  strokeWidth={9}
                  strokeLinecap="round"
                  strokeDasharray="6 6"
                  opacity={0.75}
                />
                <line
                  x1={CX}
                  y1={CY}
                  x2={gMin.x}
                  y2={gMin.y}
                  stroke="#10b981"
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeDasharray="6 6"
                  opacity={0.75}
                />
              </>
            );
          })()}
        </g>
      )}

      {/* Hour Hand (Coral/Red, short) */}
      <g
        data-testid="clock-hour-hand"
        className={interactive ? 'cursor-grab active:cursor-grabbing' : ''}
        onPointerDown={(e) => startDrag(e, 'hour')}
      >
        <line
          x1={CX}
          y1={CY}
          x2={hourEnd.x}
          y2={hourEnd.y}
          stroke="transparent"
          strokeWidth={38}
          strokeLinecap="round"
        />
        <line
          x1={CX}
          y1={CY}
          x2={hourEnd.x}
          y2={hourEnd.y}
          stroke="#ef4444"
          strokeWidth={size === 'sm' ? 9 : 10}
          strokeLinecap="round"
        />
        {interactive && (
          <>
            <circle cx={hourKnob.x} cy={hourKnob.y} r={18} fill="transparent" />
            <circle
              cx={hourKnob.x}
              cy={hourKnob.y}
              r={8}
              className="fill-surface"
              stroke="#ef4444"
              strokeWidth={3}
            />
          </>
        )}
      </g>

      {/* Minute Hand (Sky/Blue, long) */}
      <g
        data-testid="clock-minute-hand"
        className={interactive ? 'cursor-grab active:cursor-grabbing' : ''}
        onPointerDown={(e) => startDrag(e, 'minute')}
      >
        <line
          x1={CX}
          y1={CY}
          x2={minuteEnd.x}
          y2={minuteEnd.y}
          stroke="transparent"
          strokeWidth={36}
          strokeLinecap="round"
        />
        <line
          x1={CX}
          y1={CY}
          x2={minuteEnd.x}
          y2={minuteEnd.y}
          stroke="#0284c7"
          strokeWidth={size === 'sm' ? 6 : 7}
          strokeLinecap="round"
        />
        {interactive && (
          <>
            <circle cx={minuteKnob.x} cy={minuteKnob.y} r={18} fill="transparent" />
            <circle
              cx={minuteKnob.x}
              cy={minuteKnob.y}
              r={7}
              className="fill-surface"
              stroke="#0284c7"
              strokeWidth={3}
            />
          </>
        )}
      </g>

      {/* Optional Second Hand */}
      {showSeconds && (
        <g pointerEvents="none">
          <line
            x1={secondTail.x}
            y1={secondTail.y}
            x2={secondEnd.x}
            y2={secondEnd.y}
            stroke="#f59e0b"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <circle cx={CX} cy={CY} r={5} fill="#f59e0b" />
        </g>
      )}

      {/* Center Cap */}
      <circle
        cx={CX}
        cy={CY}
        r={size === 'sm' ? 7 : 9}
        className="fill-text stroke-surface"
        strokeWidth={3}
        pointerEvents="none"
      />

      {/* Touch Anti-Occlusion Time Callout */}
      {touchCallout && (
        <g data-testid="clock-touch-callout" pointerEvents="none">
          <rect
            x={touchCallout.x - 34}
            y={touchCallout.y - 14}
            width={68}
            height={28}
            rx={14}
            className="fill-text stroke-surface"
            strokeWidth={2.5}
          />
          <text
            x={touchCallout.x}
            y={touchCallout.y + 1}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={13}
            fontWeight={900}
            className="fill-surface tabular-nums"
          >
            {`${hours % 12 || 12}:${String(minutes).padStart(2, '0')}`}
          </text>
        </g>
      )}
    </svg>
  );
};
