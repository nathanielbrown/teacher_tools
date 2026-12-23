import React from 'react';
import { formatOptic } from './opticsLogic';
import type { SnellSolution, SnellState } from './types';

interface SnellCanvasSvgProps {
  state: SnellState;
  solution: SnellSolution;
}

const W = 560;
const H = 340;
const CX = W / 2;
const CY = H / 2;
const RAY_LEN = 148;

export const SnellCanvasSvg: React.FC<SnellCanvasSvgProps> = ({
  state,
  solution,
}) => {
  const rad1 = (solution.incidentDeg * Math.PI) / 180;
  const incX = CX - Math.sin(rad1) * RAY_LEN;
  const incY = CY - Math.cos(rad1) * RAY_LEN;

  const reflX = CX + Math.sin(rad1) * RAY_LEN;
  const reflY = CY - Math.cos(rad1) * RAY_LEN;

  const rad2 =
    solution.refractedDeg !== null ? (solution.refractedDeg * Math.PI) / 180 : null;
  const refrX = rad2 !== null ? CX + Math.sin(rad2) * RAY_LEN : CX;
  const refrY = rad2 !== null ? CY + Math.cos(rad2) * RAY_LEN : CY;

  return (
    <div className="bg-surface border border-border rounded-xl lg:rounded-2xl p-2 sm:p-3 lg:p-4 flex-1 min-h-0 flex items-center justify-center overflow-hidden">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-full max-w-[560px] max-h-full select-none"
        role="img"
        aria-label="Snell's law refraction diagram"
      >
        {/* Top Medium (n1) */}
        <rect x={0} y={0} width={W} height={CY} fill="#0ea5e9" fillOpacity={Math.min(0.28, 0.04 + (state.n1 - 1) * 0.14)} />
        {/* Bottom Medium (n2) */}
        <rect x={0} y={CY} width={W} height={CY} fill="#6366f1" fillOpacity={Math.min(0.36, 0.06 + (state.n2 - 1) * 0.16)} />

        {/* Interface line */}
        <line x1={0} y1={CY} x2={W} y2={CY} className="stroke-border" strokeWidth={2.5} />

        {/* Normal dashed line */}
        <line x1={CX} y1={18} x2={CX} y2={H - 18} className="stroke-text-muted" strokeWidth={1.6} strokeDasharray="5 5" />

        {/* Protractor circle */}
        <circle cx={CX} cy={CY} r={68} fill="none" className="stroke-border" strokeOpacity={0.5} strokeWidth={1.2} />

        {/* Critical angle dashed line if n1 > n2 */}
        {solution.criticalDeg !== null && (
          <line
            x1={CX - Math.sin((solution.criticalDeg * Math.PI) / 180) * 100}
            y1={CY - Math.cos((solution.criticalDeg * Math.PI) / 180) * 100}
            x2={CX}
            y2={CY}
            stroke="#f59e0b"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
        )}

        {/* Incident Ray */}
        <line x1={incX} y1={incY} x2={CX} y2={CY} stroke="#ef4444" strokeWidth={3.5} strokeLinecap="round" />

        {/* Reflected Ray */}
        <line
          x1={CX}
          y1={CY}
          x2={reflX}
          y2={reflY}
          stroke={solution.isTir ? '#ef4444' : '#f59e0b'}
          strokeWidth={solution.isTir ? 3.5 : 2.2}
          strokeOpacity={solution.isTir ? 1 : 0.72}
          strokeLinecap="round"
        />

        {/* Refracted Ray */}
        {!solution.isTir && rad2 !== null && (
          <line x1={CX} y1={CY} x2={refrX} y2={refrY} stroke="#10b981" strokeWidth={3.5} strokeLinecap="round" />
        )}

        {/* Medium Labels */}
        <text x={16} y={28} fontSize="13" fontWeight="900" className="fill-text">
          {`n₁ = ${formatOptic(state.n1, 2)}`}
        </text>
        <text x={16} y={CY + 28} fontSize="13" fontWeight="900" className="fill-text">
          {`n₂ = ${formatOptic(state.n2, 2)}`}
        </text>

        {/* Angle Labels */}
        <text x={CX - 54} y={CY - 78} textAnchor="middle" fontSize="12" fontWeight="900" fill="#ef4444">
          {`θ₁ = ${formatOptic(solution.incidentDeg, 1)}°`}
        </text>
        <text x={CX + 58} y={CY - 78} textAnchor="middle" fontSize="11" fontWeight="800" fill="#d97706">
          {`θᵣ = ${formatOptic(solution.reflectedDeg, 1)}°`}
        </text>
        {!solution.isTir && solution.refractedDeg !== null ? (
          <text x={CX + 58} y={CY + 92} textAnchor="middle" fontSize="12" fontWeight="900" fill="#059669">
            {`θ₂ = ${formatOptic(solution.refractedDeg, 1)}°`}
          </text>
        ) : (
          <text x={CX} y={CY + 100} textAnchor="middle" fontSize="13" fontWeight="900" fill="#ef4444">
            {`Total Internal Reflection (θ₁ > θc = ${formatOptic(solution.criticalDeg ?? 0, 1)}°)`}
          </text>
        )}
      </svg>
    </div>
  );
};
