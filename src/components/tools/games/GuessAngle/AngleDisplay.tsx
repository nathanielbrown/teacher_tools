import React from 'react';

interface AngleDisplayProps {
  angle: number;
  rotationOffset: number;
  isRevealed: boolean;
}

const CX = 160;
const CY = 160;
const RAY_RADIUS = 118;
const ARC_RADIUS = 52;
const PROTRACTOR_RADIUS = 132;

const degToRad = (deg: number): number => (deg * Math.PI) / 180;

const polarPoint = (deg: number, radius: number): { x: number; y: number } => {
  const rad = degToRad(deg);
  return {
    x: CX + Math.cos(rad) * radius,
    y: CY + Math.sin(rad) * radius,
  };
};

/**
 * SVG geometric angle renderer with optional post-reveal degree protractor ticks.
 */
export const AngleDisplay: React.FC<AngleDisplayProps> = ({
  angle,
  rotationOffset,
  isRevealed,
}) => {
  // SVG y grows downward, so subtracting `angle` sweeps counter-clockwise visually
  const startDeg = rotationOffset;
  const endDeg = rotationOffset - angle;

  const ray1 = polarPoint(startDeg, RAY_RADIUS);
  const ray2 = polarPoint(endDeg, RAY_RADIUS);

  const arcStart = polarPoint(startDeg, ARC_RADIUS);
  const arcEnd = polarPoint(endDeg, ARC_RADIUS);
  const largeArcFlag = angle > 180 ? 1 : 0;

  const sectorPath =
    angle >= 360
      ? `M ${CX} ${CY - ARC_RADIUS} A ${ARC_RADIUS} ${ARC_RADIUS} 0 1 0 ${CX} ${CY + ARC_RADIUS} A ${ARC_RADIUS} ${ARC_RADIUS} 0 1 0 ${CX} ${CY - ARC_RADIUS} Z`
      : `M ${CX} ${CY} L ${arcStart.x} ${arcStart.y} A ${ARC_RADIUS} ${ARC_RADIUS} 0 ${largeArcFlag} 0 ${arcEnd.x} ${arcEnd.y} Z`;

  const arcStrokePath =
    angle >= 360
      ? `M ${CX} ${CY - ARC_RADIUS} A ${ARC_RADIUS} ${ARC_RADIUS} 0 1 0 ${CX} ${CY + ARC_RADIUS} A ${ARC_RADIUS} ${ARC_RADIUS} 0 1 0 ${CX} ${CY - ARC_RADIUS}`
      : `M ${arcStart.x} ${arcStart.y} A ${ARC_RADIUS} ${ARC_RADIUS} 0 ${largeArcFlag} 0 ${arcEnd.x} ${arcEnd.y}`;

  const ticks = isRevealed ? Array.from({ length: 36 }, (_, i) => i * 10) : [];

  return (
    <div className="w-full max-w-[230px] sm:max-w-[260px] lg:max-w-[360px] aspect-square mx-auto flex items-center justify-center bg-surface-muted rounded-[2rem] border-4 border-border p-3">
      <svg
        viewBox="0 0 320 320"
        className="w-full h-full overflow-visible"
        role="img"
        aria-label={isRevealed ? `${angle}°` : 'Angle to guess'}
      >
        {/* Protractor Ticks (shown only after reveal) */}
        {isRevealed && (
          <g aria-hidden="true">
            <circle
              cx={CX}
              cy={CY}
              r={PROTRACTOR_RADIUS}
              fill="none"
              stroke="var(--color-border)"
              strokeWidth="2"
            />
            {ticks.map((deg) => {
              const isMajor = deg % 90 === 0;
              const isMedium = deg % 30 === 0;
              const innerR = isMajor
                ? PROTRACTOR_RADIUS - 14
                : isMedium
                ? PROTRACTOR_RADIUS - 10
                : PROTRACTOR_RADIUS - 6;
              const p1 = polarPoint(startDeg - deg, innerR);
              const p2 = polarPoint(startDeg - deg, PROTRACTOR_RADIUS);
              return (
                <line
                  key={deg}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={isMajor ? 'var(--color-primary)' : 'var(--color-neutral-400)'}
                  strokeWidth={isMajor ? 2.5 : 1.25}
                  opacity={isMajor ? 0.85 : 0.45}
                />
              );
            })}
          </g>
        )}

        {/* Filled Angle Sector */}
        <path
          d={sectorPath}
          fill="var(--color-primary)"
          fillOpacity={0.18}
        />

        {/* Arc Outline */}
        <path
          d={arcStrokePath}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* Two Rays */}
        <line
          x1={CX}
          y1={CY}
          x2={ray1.x}
          y2={ray1.y}
          stroke="var(--color-text)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <line
          x1={CX}
          y1={CY}
          x2={ray2.x}
          y2={ray2.y}
          stroke="var(--color-text)"
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Vertex Dot */}
        <circle
          cx={CX}
          cy={CY}
          r="7"
          fill="var(--color-primary)"
          stroke="var(--color-surface)"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
};
