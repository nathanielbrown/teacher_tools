import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import {
  computeHistogramBins,
  computeLinearRegression,
  computeStemAndLeaf,
  formatStat,
} from './statsLogic';
import type { SummaryStats } from './types';

const VIEW_W = 680;
const PAD_L = 44;
const PAD_R = 28;
const PLOT_W = VIEW_W - PAD_L - PAD_R;

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

const readDomainX = (
  svg: SVGSVGElement,
  clientX: number,
  domainMin: number,
  domainMax: number
): number => {
  let svgX = 0;
  if (typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function') {
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = 0;
      svgX = pt.matrixTransform(ctm.inverse()).x;
    }
  } else {
    const rect = svg.getBoundingClientRect();
    const ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
    svgX = ratio * VIEW_W;
  }
  const t = clamp((svgX - PAD_L) / PLOT_W, 0, 1);
  return Math.round(domainMin + t * (domainMax - domainMin));
};

const buildTicks = (min: number, max: number, count = 6): number[] => {
  if (max <= min) return [min];
  const step = (max - min) / count;
  return Array.from({ length: count + 1 }, (_, i) => min + i * step);
};

interface DotPlotProps {
  valuesA: number[];
  statsA: SummaryStats | null;
  domain: [number, number];
  showFulcrum: boolean;
  onUpdatePointA: (index: number, nextValue: number) => void;
}

export const DotPlotChart: React.FC<DotPlotProps> = ({
  valuesA,
  statsA,
  domain,
  showFulcrum,
  onUpdatePointA,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dMin, dMax] = domain;

  const xOf = useCallback(
    (v: number) =>
      dMax === dMin ? PAD_L + PLOT_W / 2 : PAD_L + ((v - dMin) / (dMax - dMin)) * PLOT_W,
    [dMax, dMin]
  );

  // Stack dots with identical/very close values vertically
  const stacked = useMemo(() => {
    const bucketCounts = new Map<number, number>();
    const tol = Math.max(0.5, (dMax - dMin) / 60);
    return valuesA.map((val, index) => {
      const bucket = Math.round(val / tol);
      const stack = bucketCounts.get(bucket) ?? 0;
      bucketCounts.set(bucket, stack + 1);
      return { val, index, stack };
    });
  }, [dMax, dMin, valuesA]);

  const maxStack = stacked.reduce((m, d) => Math.max(m, d.stack + 1), 1);
  const dotR = maxStack > 8 ? 5.5 : 7;
  const rowGap = dotR * 2.25;
  const axisY = Math.max(122, 34 + maxStack * rowGap);
  const height = axisY + 46;
  const ticks = buildTicks(dMin, dMax, 6);

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null || !svgRef.current) return;
    const next = readDomainX(svgRef.current, e.clientX, dMin, dMax);
    onUpdatePointA(dragIdx, next);
  };

  const endDrag = () => setDragIdx(null);

  return (
    <div className="bg-surface border border-border rounded-2xl p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-sm font-black text-text">
          <FormattedMessage
            id="statsexplorer.chart.dot"
            defaultMessage="Dot Plot"
          />
        </div>
        <div className="text-[11px] font-bold text-text-muted">
          <FormattedMessage
            id="statsexplorer.dragHint"
            defaultMessage="Drag dots to test outliers & balance"
          />
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${height}`}
        className="w-full h-auto touch-none select-none"
        role="img"
        aria-label="Dot plot"
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
      >
        {/* Axis line */}
        <line
          x1={PAD_L}
          y1={axisY}
          x2={VIEW_W - PAD_R}
          y2={axisY}
          className="stroke-border"
          strokeWidth={2}
        />

        {ticks.map((t, i) => {
          const x = xOf(t);
          return (
            <g key={i}>
              <line
                x1={x}
                y1={axisY}
                x2={x}
                y2={axisY + 6}
                className="stroke-border"
                strokeWidth={1.5}
              />
              <text
                x={x}
                y={axisY + 20}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                className="fill-text-muted"
              >
                {formatStat(t, 1)}
              </text>
            </g>
          );
        })}

        {/* Median vertical dashed line */}
        {showFulcrum && statsA && (
          <g className="pointer-events-none">
            <line
              x1={xOf(statsA.median)}
              y1={14}
              x2={xOf(statsA.median)}
              y2={axisY}
              stroke="#10b981"
              strokeWidth={2}
              strokeDasharray="4 4"
            />
            <text
              x={xOf(statsA.median)}
              y={11}
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill="#10b981"
            >
              {`Med ${formatStat(statsA.median, 1)}`}
            </text>
          </g>
        )}

        {/* Mean fulcrum triangle */}
        {showFulcrum && statsA && (
          <g className="pointer-events-none">
            <polygon
              points={`${xOf(statsA.mean)},${axisY + 1} ${xOf(statsA.mean) - 9},${axisY + 16} ${xOf(statsA.mean) + 9},${axisY + 16}`}
              fill="#f59e0b"
              stroke="#92400e"
              strokeWidth={1.2}
            />
            <text
              x={xOf(statsA.mean)}
              y={axisY + 34}
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill="#d97706"
            >
              {`Mean ${formatStat(statsA.mean, 1)}`}
            </text>
          </g>
        )}

        {/* Draggable dots */}
        {stacked.map((d) => {
          const cx = xOf(d.val);
          const cy = axisY - dotR - 4 - d.stack * rowGap;
          const isOutlier = statsA
            ? d.val < statsA.lowerFence || d.val > statsA.upperFence
            : false;
          const isDragging = dragIdx === d.index;

          return (
            <g
              key={`dot-${d.index}`}
              className="cursor-ew-resize"
              onPointerDown={(ev) => {
                ev.stopPropagation();
                try {
                  svgRef.current?.setPointerCapture?.(ev.pointerId);
                } catch {
                  // Ignore synthetic events
                }
                setDragIdx(d.index);
              }}
            >
              <circle cx={cx} cy={cy} r={18} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isDragging ? dotR + 2 : dotR}
                fill={isOutlier ? '#ef4444' : '#3b82f6'}
                stroke={isDragging ? '#991b1b' : isOutlier ? '#991b1b' : '#1d4ed8'}
                strokeWidth={isDragging ? 2.5 : 1.4}
              >
                <title>{`${d.val}`}</title>
              </circle>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface BoxPlotProps {
  statsA: SummaryStats | null;
  statsB: SummaryStats | null;
  compareEnabled: boolean;
  showOutlierFences: boolean;
  domain: [number, number];
}

export const BoxPlotChart: React.FC<BoxPlotProps> = ({
  statsA,
  statsB,
  compareEnabled,
  showOutlierFences,
  domain,
}) => {
  const [dMin, dMax] = domain;
  const xOf = (v: number) =>
    dMax === dMin ? PAD_L + PLOT_W / 2 : PAD_L + ((v - dMin) / (dMax - dMin)) * PLOT_W;

  const hasB = compareEnabled && statsB !== null;
  const height = hasB ? 185 : 126;
  const axisY = height - 28;
  const ticks = buildTicks(dMin, dMax, 6);

  const renderRow = (
    stats: SummaryStats,
    cy: number,
    color: string,
    label: string
  ) => {
    const lowW = showOutlierFences ? stats.whiskerMin : stats.min;
    const highW = showOutlierFences ? stats.whiskerMax : stats.max;
    const xLow = xOf(lowW);
    const xQ1 = xOf(stats.q1);
    const xMed = xOf(stats.median);
    const xQ3 = xOf(stats.q3);
    const xHigh = xOf(highW);
    const boxH = 32;

    return (
      <g>
        <text
          x={14}
          y={cy + 4}
          fontSize="12"
          fontWeight="900"
          fill={color}
        >
          {label}
        </text>
        {/* Whiskers */}
        <line x1={xLow} y1={cy} x2={xQ1} y2={cy} stroke={color} strokeWidth={2.5} />
        <line x1={xQ3} y1={cy} x2={xHigh} y2={cy} stroke={color} strokeWidth={2.5} />
        <line x1={xLow} y1={cy - 10} x2={xLow} y2={cy + 10} stroke={color} strokeWidth={2.5} />
        <line x1={xHigh} y1={cy - 10} x2={xHigh} y2={cy + 10} stroke={color} strokeWidth={2.5} />
        {/* Box */}
        <rect
          x={xQ1}
          y={cy - boxH / 2}
          width={Math.max(2, xQ3 - xQ1)}
          height={boxH}
          fill={color}
          fillOpacity={0.22}
          stroke={color}
          strokeWidth={2.5}
          rx={4}
        />
        {/* Median line */}
        <line
          x1={xMed}
          y1={cy - boxH / 2}
          x2={xMed}
          y2={cy + boxH / 2}
          stroke={color}
          strokeWidth={3.5}
        />
        {/* Labels */}
        <text x={xLow} y={cy - 22} textAnchor="middle" fontSize="9.5" fontWeight="700" className="fill-text-muted">
          {formatStat(lowW, 1)}
        </text>
        <text x={xMed} y={cy - 22} textAnchor="middle" fontSize="10" fontWeight="900" fill={color}>
          {formatStat(stats.median, 1)}
        </text>
        <text x={xHigh} y={cy - 22} textAnchor="middle" fontSize="9.5" fontWeight="700" className="fill-text-muted">
          {formatStat(highW, 1)}
        </text>
        {/* Outliers */}
        {showOutlierFences &&
          stats.outliers.map((outVal, i) => (
            <circle
              key={`out-${label}-${i}`}
              cx={xOf(outVal)}
              cy={cy}
              r={5}
              fill="#ef4444"
              stroke="#991b1b"
              strokeWidth={1.5}
            >
              <title>{`Outlier: ${outVal}`}</title>
            </circle>
          ))}
      </g>
    );
  };

  return (
    <div className="bg-surface border border-border rounded-2xl p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-sm font-black text-text">
          <FormattedMessage
            id="statsexplorer.chart.box"
            defaultMessage="Box-and-Whisker Plot"
          />
        </div>
        {showOutlierFences && (
          <div className="text-[11px] font-bold text-text-muted">
            <FormattedMessage
              id="statsexplorer.fencesNote"
              defaultMessage="1.5×IQR outlier fences"
            />
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${VIEW_W} ${height}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="Box-and-whisker plot"
      >
        <line
          x1={PAD_L}
          y1={axisY}
          x2={VIEW_W - PAD_R}
          y2={axisY}
          className="stroke-border"
          strokeWidth={2}
        />
        {ticks.map((t, i) => {
          const x = xOf(t);
          return (
            <g key={i}>
              <line x1={x} y1={axisY} x2={x} y2={axisY + 5} className="stroke-border" strokeWidth={1.5} />
              <text
                x={x}
                y={axisY + 18}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                className="fill-text-muted"
              >
                {formatStat(t, 1)}
              </text>
            </g>
          );
        })}

        {statsA && renderRow(statsA, 50, '#3b82f6', 'A')}
        {hasB && statsB && renderRow(statsB, 114, '#8b5cf6', 'B')}
      </svg>
    </div>
  );
};

interface HistogramProps {
  valuesA: number[];
  valuesB: number[];
  compareEnabled: boolean;
  binCount: number;
  domain: [number, number];
}

export const HistogramChart: React.FC<HistogramProps> = ({
  valuesA,
  valuesB,
  compareEnabled,
  binCount,
  domain,
}) => {
  const [dMin, dMax] = domain;
  const binsA = useMemo(
    () => computeHistogramBins(valuesA, binCount, dMin, dMax),
    [binCount, dMax, dMin, valuesA]
  );
  const binsB = useMemo(
    () =>
      compareEnabled ? computeHistogramBins(valuesB, binCount, dMin, dMax) : [],
    [binCount, compareEnabled, dMax, dMin, valuesB]
  );

  const maxFreq = Math.max(
    1,
    ...binsA.map((b) => b.count),
    ...binsB.map((b) => b.count)
  );
  const chartH = 150;
  const topPad = 24;
  const baseY = topPad + chartH;
  const barSlot = binsA.length > 0 ? PLOT_W / binsA.length : PLOT_W;

  return (
    <div className="bg-surface border border-border rounded-2xl p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-sm font-black text-text">
          <FormattedMessage
            id="statsexplorer.chart.histogram"
            defaultMessage="Histogram"
          />
        </div>
        <div className="text-[11px] font-bold text-text-muted">
          <FormattedMessage
            id="statsexplorer.binsLabel"
            defaultMessage="{count} bins"
            values={{ count: binCount }}
          />
        </div>
      </div>

      <svg
        viewBox={`0 0 ${VIEW_W} ${baseY + 34}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="Histogram"
      >
        {/* Horizontal baseline */}
        <line
          x1={PAD_L}
          y1={baseY}
          x2={VIEW_W - PAD_R}
          y2={baseY}
          className="stroke-border"
          strokeWidth={2}
        />

        {binsA.map((bin, i) => {
          const x = PAD_L + i * barSlot;
          const hA = (bin.count / maxFreq) * chartH;
          const bCount = binsB[i]?.count ?? 0;
          const hB = (bCount / maxFreq) * chartH;
          const barW = compareEnabled ? Math.max(4, barSlot * 0.44) : Math.max(6, barSlot - 3);

          return (
            <g key={i}>
              <rect
                x={x + (compareEnabled ? barSlot * 0.04 : 1.5)}
                y={baseY - hA}
                width={barW}
                height={Math.max(0, hA)}
                fill="#3b82f6"
                fillOpacity={0.82}
                rx={3}
              >
                <title>{`A (${bin.label}): ${bin.count}`}</title>
              </rect>
              {bin.count > 0 && (
                <text
                  x={x + (compareEnabled ? barSlot * 0.04 + barW / 2 : barSlot / 2)}
                  y={baseY - hA - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  className="fill-text"
                >
                  {bin.count}
                </text>
              )}

              {compareEnabled && (
                <>
                  <rect
                    x={x + barSlot * 0.5}
                    y={baseY - hB}
                    width={barW}
                    height={Math.max(0, hB)}
                    fill="#8b5cf6"
                    fillOpacity={0.78}
                    rx={3}
                  >
                    <title>{`B (${bin.label}): ${bCount}`}</title>
                  </rect>
                  {bCount > 0 && (
                    <text
                      x={x + barSlot * 0.5 + barW / 2}
                      y={baseY - hB - 5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="800"
                      fill="#8b5cf6"
                    >
                      {bCount}
                    </text>
                  )}
                </>
              )}

              {(binsA.length <= 8 || i % 2 === 0) && (
                <text
                  x={x + barSlot / 2}
                  y={baseY + 18}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  className="fill-text-muted"
                >
                  {formatStat(bin.start, 0)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface StemLeafProps {
  valuesA: number[];
}

export const StemLeafChart: React.FC<StemLeafProps> = ({ valuesA }) => {
  const { rows, leafUnitLabel, stemMultiplier } = useMemo(
    () => computeStemAndLeaf(valuesA),
    [valuesA]
  );

  return (
    <div className="bg-surface border border-border rounded-2xl p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="text-sm font-black text-text">
          <FormattedMessage
            id="statsexplorer.chart.stem"
            defaultMessage="Stem-and-Leaf Plot"
          />
        </div>
        <div className="text-[11px] font-bold text-text-muted font-mono">
          {`Key: 1 | 4 = ${formatStat(stemMultiplier + 4 * Number(leafUnitLabel), 1)}`}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="text-xs text-text-muted py-4 text-center">
          <FormattedMessage
            id="statsexplorer.emptyData"
            defaultMessage="Add at least one number to see plots and statistics."
          />
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto font-mono text-sm">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border text-xs text-text-muted">
                <th className="py-1 pr-3 text-right w-16 font-extrabold">
                  <FormattedMessage
                    id="statsexplorer.stem"
                    defaultMessage="Stem"
                  />
                </th>
                <th className="py-1 pl-3 text-left font-extrabold">
                  <FormattedMessage
                    id="statsexplorer.leaf"
                    defaultMessage="Leaf"
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.stem} className="border-b border-border/40">
                  <td className="py-1 pr-3 text-right font-black text-primary border-r-2 border-border">
                    {row.stem}
                  </td>
                  <td className="py-1 pl-3 tracking-widest text-text font-bold">
                    {row.leaves.length > 0 ? row.leaves.join(' ') : '·'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

interface ScatterPlotProps {
  valuesX: number[];
  valuesY: number[];
  showTrendLine: boolean;
}

export const ScatterPlotChart: React.FC<ScatterPlotProps> = ({
  valuesX,
  valuesY,
  showTrendLine,
}) => {
  const pairCount = Math.min(valuesX.length, valuesY.length);
  const points = useMemo(
    () =>
      Array.from({ length: pairCount }, (_, i) => ({
        x: valuesX[i],
        y: valuesY[i],
        idx: i,
      })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    [pairCount, valuesX, valuesY]
  );

  const reg = useMemo(
    () => computeLinearRegression(valuesX, valuesY),
    [valuesX, valuesY]
  );

  const height = 240;
  const padT = 20;
  const padB = 38;
  const plotH = height - padT - padB;

  const [xMin, xMax] = useMemo(() => {
    if (points.length === 0) return [0, 10];
    const min = Math.min(...points.map((p) => p.x));
    const max = Math.max(...points.map((p) => p.x));
    if (min === max) return [min - 5, max + 5];
    const pad = (max - min) * 0.1;
    return [min - pad, max + pad];
  }, [points]);

  const [yMin, yMax] = useMemo(() => {
    if (points.length === 0) return [0, 10];
    const min = Math.min(...points.map((p) => p.y));
    const max = Math.max(...points.map((p) => p.y));
    if (min === max) return [min - 5, max + 5];
    const pad = (max - min) * 0.12;
    return [min - pad, max + pad];
  }, [points]);

  const xOf = (x: number) => PAD_L + ((x - xMin) / (xMax - xMin)) * PLOT_W;
  const yOf = (y: number) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;
  const xTicks = buildTicks(xMin, xMax, 5);
  const yTicks = buildTicks(yMin, yMax, 4);

  return (
    <div
      data-testid="scatter-plot-card"
      className="bg-surface border border-border rounded-2xl p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-sm font-black text-text">
          <FormattedMessage
            id="statsexplorer.chart.scatter"
            defaultMessage="Scatter Graph (A vs B)"
          />
        </div>
        <div className="text-[11px] font-bold text-text-muted font-mono">
          {reg
            ? `y = ${formatStat(reg.slope, 2)}x ${reg.intercept >= 0 ? '+' : '−'} ${formatStat(Math.abs(reg.intercept), 2)} · r = ${formatStat(reg.r, 2)} · R² = ${formatStat(reg.rSquared, 2)}`
            : `n = ${points.length} pairs`}
        </div>
      </div>

      {points.length === 0 ? (
        <div className="text-xs text-text-muted py-6 text-center">
          <FormattedMessage
            id="statsexplorer.scatterEmpty"
            defaultMessage="Add values to both Dataset A (X) and Dataset B (Y) to plot pairs."
          />
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${VIEW_W} ${height}`}
          className="w-full h-auto select-none"
          role="img"
          aria-label="Scatter graph"
        >
          {/* Grid lines & Y ticks */}
          {yTicks.map((t, i) => {
            const sy = yOf(t);
            return (
              <g key={`sy-${i}`}>
                <line
                  x1={PAD_L}
                  y1={sy}
                  x2={VIEW_W - PAD_R}
                  y2={sy}
                  className="stroke-border"
                  strokeOpacity={i === 0 ? 1 : 0.4}
                  strokeWidth={i === 0 ? 2 : 1}
                />
                <text
                  x={PAD_L - 8}
                  y={sy + 4}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight="700"
                  className="fill-text-muted"
                >
                  {formatStat(t, 1)}
                </text>
              </g>
            );
          })}

          {/* X axis & ticks */}
          <line
            x1={PAD_L}
            y1={padT}
            x2={PAD_L}
            y2={padT + plotH}
            className="stroke-border"
            strokeWidth={2}
          />
          {xTicks.map((t, i) => {
            const sx = xOf(t);
            return (
              <g key={`sx-${i}`}>
                <line
                  x1={sx}
                  y1={padT + plotH}
                  x2={sx}
                  y2={padT + plotH + 5}
                  className="stroke-border"
                  strokeWidth={1.5}
                />
                <text
                  x={sx}
                  y={padT + plotH + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  className="fill-text-muted"
                >
                  {formatStat(t, 1)}
                </text>
              </g>
            );
          })}

          {/* Axis titles */}
          <text
            x={PAD_L + PLOT_W / 2}
            y={height - 4}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="800"
            className="fill-blue-600 dark:fill-blue-400"
          >
            Dataset A (X)
          </text>
          <text
            x={14}
            y={padT + plotH / 2}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="800"
            transform={`rotate(-90 14 ${padT + plotH / 2})`}
            className="fill-violet-600 dark:fill-violet-400"
          >
            Dataset B (Y)
          </text>

          {/* Line of best fit */}
          {showTrendLine && reg && (
            <line
              x1={xOf(xMin)}
              y1={yOf(reg.slope * xMin + reg.intercept)}
              x2={xOf(xMax)}
              y2={yOf(reg.slope * xMax + reg.intercept)}
              stroke="#f59e0b"
              strokeWidth={2.5}
              strokeDasharray="6 4"
            />
          )}

          {/* Scatter dots */}
          {points.map((p) => (
            <circle
              key={`pt-${p.idx}`}
              cx={xOf(p.x)}
              cy={yOf(p.y)}
              r={6}
              fill="#0ea5e9"
              stroke="#0369a1"
              strokeWidth={1.6}
              fillOpacity={0.85}
            >
              <title>{`(${p.x}, ${p.y})`}</title>
            </circle>
          ))}
        </svg>
      )}
    </div>
  );
};
