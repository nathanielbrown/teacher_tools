import React, { useMemo } from 'react';
import { FormattedMessage } from 'react-intl';
import { buildSuvatSeries, formatNum, sampleSuvatAt } from './physics';
import type { SuvatParams } from './types';

interface SuvatGraphsProps {
  params: SuvatParams;
  simTime: number;
}

const W = 280;
const H = 175;
const PL = 40;
const PR = 14;
const PT = 16;
const PB = 26;
const PW = W - PL - PR;
const PH = H - PT - PB;

const getBounds = (vals: number[]): [number, number] => {
  const min = Math.min(0, ...vals);
  const max = Math.max(0, ...vals);
  if (min === max) return [-5, 5];
  const pad = Math.max(1, (max - min) * 0.14);
  return [min - pad, max + pad];
};

export const SuvatGraphs: React.FC<SuvatGraphsProps> = ({ params, simTime }) => {
  const series = useMemo(() => buildSuvatSeries(params, 60), [params]);
  const cur = useMemo(() => sampleSuvatAt(params, simTime), [params, simTime]);

  const sBounds = useMemo(() => getBounds(series.map((p) => p.s)), [series]);
  const vBounds = useMemo(() => getBounds(series.map((p) => p.v)), [series]);
  const aBounds = useMemo(
    () => [Math.min(-2, params.a - 2), Math.max(2, params.a + 2)] as [number, number],
    [params.a]
  );

  const trackMin = Math.min(0, ...series.map((p) => p.s));
  const trackMax = Math.max(10, ...series.map((p) => p.s));
  const trackPct =
    trackMax === trackMin ? 0 : ((cur.s - trackMin) / (trackMax - trackMin)) * 100;

  return (
    <div className="flex flex-col gap-3">
      {/* 1D Animated Motion Track */}
      <div className="bg-surface border border-border rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
          <span className="font-black text-text">
            <FormattedMessage
              id="kinematics.suvat.trackTitle"
              defaultMessage="1D Motion Track"
            />
          </span>
          <span className="font-mono font-bold text-text-muted">
            {`t=${formatNum(cur.t, 2)}s · s=${formatNum(cur.s, 1)}m · v=${formatNum(cur.v, 1)}m/s · a=${formatNum(cur.a, 1)}m/s²`}
          </span>
        </div>
        <div className="relative h-10 bg-surface-muted border border-border rounded-xl flex items-center px-4">
          <div className="w-full h-1 bg-border rounded-full" />
          <div
            className="absolute w-7 h-5 rounded-md bg-orange-500 border-2 border-orange-800 flex items-center justify-center text-[9px] font-black text-white"
            style={{
              left: `calc(${Math.max(4, Math.min(96, trackPct))}% - 14px)`,
            }}
          >
            ■
          </div>
        </div>
        <div className="flex justify-between text-[10px] font-bold text-text-muted mt-1 font-mono">
          <span>{`${formatNum(trackMin, 1)} m`}</span>
          <span>{`${formatNum(trackMax, 1)} m`}</span>
        </div>
      </div>

      {/* Synchronized s-t, v-t (shaded displacement), a-t graphs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <GraphCard
          title="s(t) Position (m)"
          titleId="kinematics.graph.position"
          series={series.map((p) => ({ t: p.t, y: p.s }))}
          duration={params.duration}
          bounds={sBounds}
          cursorT={cur.t}
          cursorY={cur.s}
          color="#3b82f6"
        />
        <GraphCard
          title="v(t) Velocity (m/s)"
          titleId="kinematics.graph.velocity"
          series={series.map((p) => ({ t: p.t, y: p.v }))}
          duration={params.duration}
          bounds={vBounds}
          cursorT={cur.t}
          cursorY={cur.v}
          color="#10b981"
          shadeArea
        />
        <GraphCard
          title="a(t) Acceleration (m/s²)"
          titleId="kinematics.graph.acceleration"
          series={series.map((p) => ({ t: p.t, y: p.a }))}
          duration={params.duration}
          bounds={aBounds}
          cursorT={cur.t}
          cursorY={cur.a}
          color="#f59e0b"
        />
      </div>
    </div>
  );
};

interface GraphCardProps {
  title: string;
  titleId: string;
  series: Array<{ t: number; y: number }>;
  duration: number;
  bounds: [number, number];
  cursorT: number;
  cursorY: number;
  color: string;
  shadeArea?: boolean;
}

const GraphCard: React.FC<GraphCardProps> = ({
  title,
  titleId,
  series,
  duration,
  bounds,
  cursorT,
  cursorY,
  color,
  shadeArea = false,
}) => {
  const [yMin, yMax] = bounds;
  const xOf = (t: number) => PL + (duration > 0 ? (t / duration) * PW : 0);
  const yOf = (y: number) => PT + PH - ((y - yMin) / (yMax - yMin)) * PH;
  const zeroY = yOf(0);

  const lineD = series
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(p.t).toFixed(1)},${yOf(p.y).toFixed(1)}`)
    .join(' ');

  const areaPoints = shadeArea
    ? series.filter((p) => p.t <= cursorT)
    : [];
  const lastAreaX = xOf(cursorT);
  const areaD =
    shadeArea && areaPoints.length > 0
      ? `M${xOf(0).toFixed(1)},${zeroY.toFixed(1)} ` +
        areaPoints.map((p) => `L${xOf(p.t).toFixed(1)},${yOf(p.y).toFixed(1)}`).join(' ') +
        ` L${lastAreaX.toFixed(1)},${yOf(cursorY).toFixed(1)} L${lastAreaX.toFixed(1)},${zeroY.toFixed(1)} Z`
      : '';

  return (
    <div className="bg-surface border border-border rounded-2xl p-3">
      <div className="flex items-center justify-between gap-1 mb-1">
        <span className="text-xs font-black text-text">
          <FormattedMessage id={titleId} defaultMessage={title} />
        </span>
        <span className="text-[11px] font-black font-mono" style={{ color }}>
          {formatNum(cursorY, 1)}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none">
        {/* Axes */}
        <line x1={PL} y1={PT} x2={PL} y2={PT + PH} className="stroke-border" strokeWidth={1.5} />
        <line x1={PL} y1={zeroY} x2={W - PR} y2={zeroY} className="stroke-border" strokeWidth={1.5} />

        {/* Shaded displacement area under v-t curve */}
        {shadeArea && areaD && (
          <path d={areaD} fill={color} fillOpacity={0.2} />
        )}

        {/* Data curve */}
        <path d={lineD} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" />

        {/* Synced cursor line & dot */}
        <line
          x1={xOf(cursorT)}
          y1={PT}
          x2={xOf(cursorT)}
          y2={PT + PH}
          stroke={color}
          strokeOpacity={0.5}
          strokeDasharray="3 3"
          strokeWidth={1.5}
        />
        <circle cx={xOf(cursorT)} cy={yOf(cursorY)} r={4.5} fill={color} stroke="#ffffff" strokeWidth={1.5} />

        {/* Labels */}
        <text x={PL - 4} y={PT + 8} textAnchor="end" fontSize="9.5" fontWeight="700" className="fill-text-muted">
          {formatNum(yMax, 0)}
        </text>
        <text x={PL - 4} y={PT + PH} textAnchor="end" fontSize="9.5" fontWeight="700" className="fill-text-muted">
          {formatNum(yMin, 0)}
        </text>
        <text x={W - PR} y={H - 6} textAnchor="end" fontSize="9.5" fontWeight="700" className="fill-text-muted">
          {`${formatNum(duration, 1)}s`}
        </text>
      </svg>
    </div>
  );
};
