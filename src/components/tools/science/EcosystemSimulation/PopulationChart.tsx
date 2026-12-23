import React from 'react';
import type { PopulationSnapshot } from './simulation';

interface PopulationChartProps {
  history: PopulationSnapshot[];
  labels: {
    title: string;
    plants: string;
    rabbits: string;
    wolves: string;
    time: string;
  };
}

const CHART_W = 600;
const CHART_H = 120;
const PAD_LEFT = 32;
const PAD_RIGHT = 12;
const PAD_TOP = 10;
const PAD_BOTTOM = 12;

const buildPolylinePoints = (
  values: number[],
  maxVal: number,
  plotW: number,
  plotH: number
): string => {
  if (values.length === 0) return '';
  if (values.length === 1) {
    const y = PAD_TOP + plotH - (values[0] / maxVal) * plotH;
    return `${PAD_LEFT},${y.toFixed(1)} ${(PAD_LEFT + plotW).toFixed(1)},${y.toFixed(1)}`;
  }

  return values
    .map((val, idx) => {
      const x = PAD_LEFT + (idx / (values.length - 1)) * plotW;
      const y = PAD_TOP + plotH - (val / maxVal) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
};

/**
 * Pure SVG population-over-time line chart (replaces external Chartist dependency).
 */
export const PopulationChart: React.FC<PopulationChartProps> = ({ history, labels }) => {
  const plotW = CHART_W - PAD_LEFT - PAD_RIGHT;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;

  const rawMax = history.reduce(
    (acc, item) => Math.max(acc, item.grass, item.rabbits, item.wolves),
    20
  );
  const maxVal = Math.ceil(rawMax / 20) * 20;
  const midVal = Math.round(maxVal / 2);

  const grassValues = history.map((s) => s.grass);
  const rabbitValues = history.map((s) => s.rabbits);
  const wolfValues = history.map((s) => s.wolves);

  const grassPoints = buildPolylinePoints(grassValues, maxVal, plotW, plotH);
  const rabbitPoints = buildPolylinePoints(rabbitValues, maxVal, plotW, plotH);
  const wolfPoints = buildPolylinePoints(wolfValues, maxVal, plotW, plotH);

  const lastX = PAD_LEFT + plotW;
  const last = history[history.length - 1] ?? { grass: 0, rabbits: 0, wolves: 0 };
  const lastY = (val: number) => PAD_TOP + plotH - (val / maxVal) * plotH;

  return (
    <div className="bg-surface rounded-[var(--radius-inner)] border-2 border-border p-2.5 sm:p-3 flex flex-col gap-1.5 h-24 sm:h-32 lg:h-40 shrink-0">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] font-black text-text/70 uppercase tracking-widest">
          {labels.title}
        </span>
        <div className="flex items-center gap-3 text-[10px] font-black">
          <span className="flex items-center gap-1 text-success">
            <span className="w-2 h-2 rounded-full bg-success" />
            {labels.plants}
          </span>
          <span className="flex items-center gap-1 text-primary">
            <span className="w-2 h-2 rounded-full bg-primary" />
            {labels.rabbits}
          </span>
          <span className="flex items-center gap-1 text-caution">
            <span className="w-2 h-2 rounded-full bg-caution" />
            {labels.wolves}
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={labels.title}
          className="w-full h-full overflow-visible"
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((frac) => {
            const y = PAD_TOP + plotH * (1 - frac);
            const labelVal = frac === 0 ? 0 : frac === 0.5 ? midVal : maxVal;
            return (
              <g key={frac}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={PAD_LEFT + plotW}
                  y2={y}
                  stroke="var(--color-border)"
                  strokeWidth="1"
                  strokeDasharray={frac === 0 ? undefined : '4 4'}
                />
                <text
                  x={PAD_LEFT - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight="700"
                  fill="var(--color-neutral-400)"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {history.length > 0 && (
            <>
              <polyline
                fill="none"
                stroke="var(--color-success-text)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={grassPoints}
              />
              <polyline
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={rabbitPoints}
              />
              <polyline
                fill="none"
                stroke="var(--color-caution-text)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={wolfPoints}
              />

              <circle cx={lastX} cy={lastY(last.grass)} r="3.5" fill="var(--color-success-text)" />
              <circle cx={lastX} cy={lastY(last.rabbits)} r="3.5" fill="var(--color-primary)" />
              <circle cx={lastX} cy={lastY(last.wolves)} r="3.5" fill="var(--color-caution-text)" />
            </>
          )}
        </svg>
      </div>
    </div>
  );
};
