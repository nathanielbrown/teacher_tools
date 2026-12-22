import React, { useMemo } from 'react';
import { FormattedMessage } from 'react-intl';
import {
  buildTrajectoryPoints,
  formatNum,
  sampleProjectileAt,
  solveProjectile,
} from './physics';
import type { GhostTrail, ProjectileParams } from './types';

interface ProjectileCanvasProps {
  params: ProjectileParams;
  simTime: number;
  ghostTrails: GhostTrail[];
  showVectors: boolean;
  showPredictedPath: boolean;
  targetMode: boolean;
  traceMode: boolean;
  targetX: number;
  isTargetHit: boolean;
}

const VIEW_W = 740;
const VIEW_H = 380;
const PAD_L = 56;
const PAD_R = 28;
const PAD_T = 26;
const PAD_B = 44;
const PLOT_W = VIEW_W - PAD_L - PAD_R;
const PLOT_H = VIEW_H - PAD_T - PAD_B;

export const ProjectileCanvas: React.FC<ProjectileCanvasProps> = ({
  params,
  simTime,
  ghostTrails,
  showVectors,
  showPredictedPath,
  targetMode,
  traceMode,
  targetX,
  isTargetHit,
}) => {
  const summary = useMemo(() => solveProjectile(params), [params]);
  const predicted = useMemo(() => buildTrajectoryPoints(params, 72), [params]);
  const current = useMemo(
    () => sampleProjectileAt(params, simTime),
    [params, simTime]
  );

  const worldBounds = useMemo(() => {
    const maxGhostX = ghostTrails.reduce((m, tr) => Math.max(m, tr.range), 0);
    const maxGhostY = ghostTrails.reduce((m, tr) => Math.max(m, tr.maxHeight), 0);
    const maxX = Math.max(
      40,
      Math.ceil((Math.max(summary.range, maxGhostX, targetMode ? targetX + 8 : 0) * 1.1) / 10) * 10
    );
    const maxY = Math.max(
      20,
      Math.ceil((Math.max(summary.maxHeight, maxGhostY, params.height + 5) * 1.18) / 5) * 5
    );
    return { maxX, maxY };
  }, [ghostTrails, params.height, summary.maxHeight, summary.range, targetMode, targetX]);

  const toSvgX = (x: number) => PAD_L + (x / worldBounds.maxX) * PLOT_W;
  const toSvgY = (y: number) => VIEW_H - PAD_B - (y / worldBounds.maxY) * PLOT_H;

  const toPath = (pts: Array<{ x: number; y: number }>) =>
    pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toSvgX(p.x).toFixed(1)},${toSvgY(p.y).toFixed(1)}`)
      .join(' ');

  const livePts = useMemo(() => {
    const steps = 40;
    const tEnd = Math.min(simTime, summary.flightTime);
    if (tEnd <= 0) return [{ x: 0, y: params.height }];
    return Array.from({ length: steps + 1 }, (_, i) => {
      const p = sampleProjectileAt(params, (i / steps) * tEnd);
      return { x: p.x, y: p.y };
    });
  }, [params, simTime, summary.flightTime]);

  const apexX = summary.vx0 * summary.peakTime;
  const ballX = toSvgX(current.x);
  const ballY = toSvgY(current.y);
  const launchY = toSvgY(params.height);
  const groundY = toSvgY(0);

  // Scale velocity arrows smoothly
  const vecScale = 1.9;
  const vxLen = Math.max(-90, Math.min(90, current.vx * vecScale));
  const vyLen = Math.max(-90, Math.min(90, -current.vy * vecScale));

  const xTicks = Array.from({ length: 6 }, (_, i) => (i / 5) * worldBounds.maxX);
  const yTicks = Array.from({ length: 5 }, (_, i) => (i / 4) * worldBounds.maxY);

  // Screen-space tangent angle so the cannon visually aims right along the plotted curve
  const screenVx = (summary.vx0 / worldBounds.maxX) * PLOT_W;
  const screenVy = (-summary.vy0 / worldBounds.maxY) * PLOT_H;
  const cannonDeg = (Math.atan2(screenVy, screenVx) * 180) / Math.PI;

  // Evenly-timed strobe dots along the path when Trace mode is active
  const traceDots = useMemo(() => {
    if (!traceMode || simTime <= 0.02) return [];
    const stepT = Math.max(0.18, summary.flightTime / 14);
    const dots: Array<{ t: number; x: number; y: number }> = [];
    for (let t = 0; t < simTime; t += stepT) {
      const p = sampleProjectileAt(params, t);
      dots.push({ t, x: p.x, y: p.y });
    }
    return dots;
  }, [params, simTime, summary.flightTime, traceMode]);

  return (
    <div className="bg-surface border border-border rounded-2xl p-3 sm:p-4 flex flex-col gap-3">
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="Projectile motion canvas"
      >
        <defs>
          <marker
            id="kin-arrow-x"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#10b981" />
          </marker>
          <marker
            id="kin-arrow-y"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#ef4444" />
          </marker>
          <marker
            id="kin-arrow-v"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="4"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 Z" fill="#f59e0b" />
          </marker>
        </defs>

        {/* Grid lines */}
        {yTicks.map((yt, i) => {
          const sy = toSvgY(yt);
          return (
            <g key={`yg-${i}`}>
              <line
                x1={PAD_L}
                y1={sy}
                x2={VIEW_W - PAD_R}
                y2={sy}
                className="stroke-border"
                strokeOpacity={i === 0 ? 1 : 0.45}
                strokeWidth={i === 0 ? 2 : 1}
              />
              <text
                x={PAD_L - 8}
                y={sy + 4}
                textAnchor="end"
                fontSize="10.5"
                fontWeight="700"
                className="fill-text-muted"
              >
                {`${Math.round(yt)}m`}
              </text>
            </g>
          );
        })}

        {xTicks.map((xt, i) => {
          const sx = toSvgX(xt);
          return (
            <g key={`xg-${i}`}>
              <line
                x1={sx}
                y1={PAD_T}
                x2={sx}
                y2={groundY}
                className="stroke-border"
                strokeOpacity={i === 0 ? 1 : 0.4}
                strokeWidth={i === 0 ? 2 : 1}
              />
              <text
                x={sx}
                y={groundY + 18}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                className="fill-text-muted"
              >
                {`${Math.round(xt)}m`}
              </text>
            </g>
          );
        })}

        {/* Launch pedestal if height > 0 */}
        {params.height > 0 && (
          <rect
            x={PAD_L - 10}
            y={launchY}
            width={20}
            height={groundY - launchY}
            fill="currentColor"
            fillOpacity={0.22}
            className="text-text-muted"
            rx={3}
          />
        )}

        {/* Ghost trails from previous launches */}
        {ghostTrails.map((trail) => (
          <path
            key={trail.id}
            d={toPath(trail.points)}
            fill="none"
            stroke={trail.color}
            strokeWidth={2}
            strokeOpacity={0.48}
            strokeDasharray="6 4"
          />
        ))}

        {/* Predicted path */}
        {showPredictedPath && (
          <path
            d={toPath(predicted)}
            fill="none"
            stroke="#3b82f6"
            strokeWidth={2}
            strokeOpacity={0.42}
            strokeDasharray="5 5"
          />
        )}

        {/* Target bucket */}
        {targetMode && (
          <g>
            <rect
              x={toSvgX(targetX - 3.5)}
              y={groundY - 12}
              width={Math.max(12, toSvgX(targetX + 3.5) - toSvgX(targetX - 3.5))}
              height={12}
              rx={3}
              fill={isTargetHit ? '#10b981' : '#f97316'}
              stroke={isTargetHit ? '#065f46' : '#9a3412'}
              strokeWidth={1.8}
            />
            <text
              x={toSvgX(targetX)}
              y={groundY - 17}
              textAnchor="middle"
              fontSize="10"
              fontWeight="900"
              fill={isTargetHit ? '#059669' : '#ea580c'}
            >
              {`Target ${formatNum(targetX, 0)}m`}
            </text>
          </g>
        )}

        {/* Apex marker */}
        <circle
          cx={toSvgX(apexX)}
          cy={toSvgY(summary.maxHeight)}
          r={3.5}
          fill="#3b82f6"
          fillOpacity={0.7}
        />

        {/* Active live trail */}
        {simTime > 0 && (
          <path
            d={toPath(livePts)}
            fill="none"
            stroke="#2563eb"
            strokeWidth={3.2}
            strokeLinecap="round"
          />
        )}

        {/* Strobe trace dots */}
        {traceDots.map((dot, idx) => (
          <circle
            key={`trace-${idx}`}
            cx={toSvgX(dot.x)}
            cy={toSvgY(dot.y)}
            r={4.2}
            fill="#f97316"
            fillOpacity={0.25 + (idx / Math.max(1, traceDots.length)) * 0.55}
            stroke="#c2410c"
            strokeWidth={1}
          />
        ))}

        {/* Rotating Cannon Assembly */}
        <g data-testid="kinematics-cannon" transform={`translate(${PAD_L}, ${launchY})`}>
          {/* Angle arc guide */}
          {params.angleDeg > 0 && (
            <path
              d={`M 26,0 A 26,26 0 0,0 ${(Math.cos((cannonDeg * Math.PI) / 180) * 26).toFixed(1)},${(Math.sin((cannonDeg * Math.PI) / 180) * 26).toFixed(1)}`}
              fill="none"
              stroke="#0ea5e9"
              strokeWidth={1.6}
              strokeDasharray="3 2"
            />
          )}
          <g transform={`rotate(${cannonDeg})`} data-angle={params.angleDeg}>
            <polygon
              points="-8,-7 28,-4.5 28,4.5 -8,7"
              fill="#334155"
              stroke="#0f172a"
              strokeWidth={1.5}
            />
            <rect x={24} y={-5.8} width={5} height={11.6} rx={1.5} fill="#64748b" stroke="#0f172a" strokeWidth={1.2} />
          </g>
          {/* Wooden carriage & wheel */}
          <rect x={-10} y={2} width={20} height={8} rx={3} fill="#92400e" />
          <circle cx={0} cy={4} r={8.5} fill="#475569" stroke="#0f172a" strokeWidth={2} />
          <circle cx={0} cy={4} r={3} fill="#cbd5e1" />
        </g>

        {/* Velocity vectors */}
        {showVectors && (
          <g className="pointer-events-none">
            <line
              x1={ballX}
              y1={ballY}
              x2={ballX + vxLen}
              y2={ballY}
              stroke="#10b981"
              strokeWidth={2.5}
              markerEnd="url(#kin-arrow-x)"
            />
            <line
              x1={ballX}
              y1={ballY}
              x2={ballX}
              y2={ballY + vyLen}
              stroke="#ef4444"
              strokeWidth={2.5}
              markerEnd="url(#kin-arrow-y)"
            />
            <line
              x1={ballX}
              y1={ballY}
              x2={ballX + vxLen}
              y2={ballY + vyLen}
              stroke="#f59e0b"
              strokeWidth={2.2}
              strokeDasharray="3 2"
              markerEnd="url(#kin-arrow-v)"
            />
          </g>
        )}

        {/* Projectile ball */}
        <circle
          cx={ballX}
          cy={ballY}
          r={8}
          fill="#f97316"
          stroke="#9a3412"
          strokeWidth={2}
        />
      </svg>

      {/* Live telemetry strip */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
        <TelemetryBox label="t" value={`${formatNum(current.t, 2)} s`} />
        <TelemetryBox label="x" value={`${formatNum(current.x, 1)} m`} />
        <TelemetryBox label="y" value={`${formatNum(current.y, 1)} m`} />
        <TelemetryBox label="vx" value={`${formatNum(current.vx, 1)} m/s`} color="text-emerald-600 dark:text-emerald-400" />
        <TelemetryBox label="vy" value={`${formatNum(current.vy, 1)} m/s`} color="text-red-600 dark:text-red-400" />
        <TelemetryBox label="|v|" value={`${formatNum(current.speed, 1)} m/s`} color="text-amber-600 dark:text-amber-400" />
      </div>

      {/* Summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-surface-muted border border-border rounded-xl px-3 py-2">
        <span>
          <strong className="text-text-muted">
            <FormattedMessage id="kinematics.summary.range" defaultMessage="Range:" />
          </strong>{' '}
          <strong className="text-text font-mono">{`${formatNum(summary.range, 1)} m`}</strong>
        </span>
        <span>
          <strong className="text-text-muted">
            <FormattedMessage id="kinematics.summary.maxHeight" defaultMessage="Max Height:" />
          </strong>{' '}
          <strong className="text-text font-mono">{`${formatNum(summary.maxHeight, 1)} m`}</strong>
        </span>
        <span>
          <strong className="text-text-muted">
            <FormattedMessage id="kinematics.summary.flightTime" defaultMessage="Flight Time:" />
          </strong>{' '}
          <strong className="text-text font-mono">{`${formatNum(summary.flightTime, 2)} s`}</strong>
        </span>
      </div>
    </div>
  );
};

const TelemetryBox: React.FC<{ label: string; value: string; color?: string }> = ({
  label,
  value,
  color = 'text-text',
}) => (
  <div className="bg-surface-muted border border-border rounded-xl py-1.5 px-1">
    <div className="text-[10px] font-bold text-text-muted">{label}</div>
    <div className={`text-xs sm:text-sm font-black font-mono ${color}`}>
      {value}
    </div>
  </div>
);
