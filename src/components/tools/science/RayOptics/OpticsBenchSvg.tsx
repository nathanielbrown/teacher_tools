import React, { useRef, useState } from 'react';
import { formatOptic } from './opticsLogic';
import type { BenchState, ImageSolution, ObjectShape } from './types';

interface OpticsBenchSvgProps {
  state: BenchState;
  solution: ImageSolution;
  rayMode: 'principal' | 'many';
  objectShape: ObjectShape;
  showViewer: boolean;
  showPrincipalRays: boolean;
  showVirtualExtensions: boolean;
  showFocalMarkers: boolean;
  showMeasurements: boolean;
  onChangeObjectDistance: (doCm: number) => void;
}

const VIEW_W = 760;
const VIEW_H = 340;
const CX = VIEW_W / 2;
const CY = VIEW_H / 2;
const SCALE = 7.5; // px per cm (spans ±50 cm roughly)

const toX = (cm: number) => CX + cm * SCALE;
const toY = (cm: number) => CY - cm * SCALE;

const readSvgCm = (svg: SVGSVGElement, clientX: number): number => {
  let svgX = CX - 20 * SCALE;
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
    svgX = rect.width > 0 ? ((clientX - rect.left) / rect.width) * VIEW_W : CX - 20 * SCALE;
  }
  const doCm = Math.round((CX - svgX) / SCALE);
  return Math.max(4, Math.min(45, doCm));
};

/**
 * Draws an interesting object/image glyph anchored with its base at (0, 0)
 * and its top tip at (0, -heightPx). Passing negative heightPx flips vertically.
 */
export const OpticGlyph: React.FC<{
  shape: ObjectShape;
  heightPx: number;
  isVirtual?: boolean;
  color?: string;
}> = ({ shape, heightPx, isVirtual = false, color = '#2563eb' }) => {
  const s = heightPx / 60;
  const strokeDash = isVirtual ? '4 3' : undefined;
  const opacity = isVirtual ? 0.78 : 1;

  return (
    <g transform={`scale(${Math.abs(s)}, ${s})`} opacity={opacity}>
      {shape === 'candle' && (
        <g>
          {/* Wax body */}
          <rect
            x={-7}
            y={-40}
            width={14}
            height={40}
            rx={3}
            fill={isVirtual ? '#c084fc' : '#f8fafc'}
            stroke={color}
            strokeWidth={2}
            strokeDasharray={strokeDash}
          />
          {/* Melted drip */}
          <path d="M -7,-37 Q -2,-31 2,-36 Q 5,-32 7,-37" fill="#e2e8f0" stroke={color} strokeWidth={1.2} />
          {/* Wick */}
          <line x1={0} y1={-40} x2={0} y2={-46} stroke="#334155" strokeWidth={2} />
          {/* Flame */}
          <path
            d="M 0,-60 C -6,-52 -6,-45 0,-45 C 6,-45 6,-52 0,-60 Z"
            fill="#f97316"
            stroke="#ea580c"
            strokeWidth={1}
          />
          <path
            d="M 0,-56 C -3,-51 -3,-47 0,-47 C 3,-47 3,-51 0,-56 Z"
            fill="#fef08a"
          />
        </g>
      )}
      {shape === 'rocket' && (
        <g>
          {/* Exhaust flame */}
          <polygon points="-5,0 0,8 5,0" fill="#f97316" />
          {/* Fins */}
          <polygon points="-7,-14 -14,0 -6,-2" fill="#ef4444" stroke="#991b1b" strokeWidth={1} />
          <polygon points="7,-14 14,0 6,-2" fill="#ef4444" stroke="#991b1b" strokeWidth={1} />
          {/* Body */}
          <rect x={-7} y={-40} width={14} height={40} rx={4} fill="#e2e8f0" stroke={color} strokeWidth={2} strokeDasharray={strokeDash} />
          {/* Nose cone */}
          <polygon points="-7,-38 0,-60 7,-38" fill="#ef4444" stroke="#991b1b" strokeWidth={1.2} />
          {/* Window */}
          <circle cx={0} cy={-26} r={4} fill="#38bdf8" stroke="#0284c7" strokeWidth={1.2} />
        </g>
      )}
      {shape === 'tree' && (
        <g>
          {/* Trunk */}
          <rect x={-4} y={-14} width={8} height={14} fill="#78350f" />
          {/* Pine tiers */}
          <polygon points="-16,-14 0,-36 16,-14" fill="#15803d" stroke="#14532d" strokeWidth={1.2} />
          <polygon points="-13,-28 0,-48 13,-28" fill="#16a34a" stroke="#14532d" strokeWidth={1.2} />
          <polygon points="-9,-41 0,-60 9,-41" fill="#22c55e" stroke="#14532d" strokeWidth={1.2} />
        </g>
      )}
      {shape === 'arrow' && (
        <g>
          {/* Feathered base */}
          <polygon points="-9,0 -3,-8 0,-4 3,-8 9,0 3,-2 0,0 -3,-2" fill="#f59e0b" />
          {/* Shaft */}
          <line x1={0} y1={-2} x2={0} y2={-46} stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={strokeDash} />
          {/* Decorative chevron tip */}
          <polygon points="0,-60 -11,-42 0,-47 11,-42" fill={color} />
        </g>
      )}
    </g>
  );
};

const EYE_CM = 44;

export const VirtualViewerCard: React.FC<{
  objectShape: ObjectShape;
  solution: ImageSolution;
}> = ({ objectShape, solution }) => {
  const isInf = solution.nature === 'atInfinity';
  const isBehindEye =
    solution.nature === 'real' &&
    (solution.isLens
      ? solution.imageX >= EYE_CM - 2
      : solution.imageX <= -EYE_CM + 2);
  const absMag = Number.isFinite(solution.magnification) ? Math.abs(solution.magnification) : 1;
  // Let strongly magnified images grow past the circular eyepiece frame so they get cleanly cut off
  const unclippedScale = Math.max(0.18, Math.min(12, absMag));
  const baseH = 52;
  const imgH = (solution.orientation === 'inverted' ? -1 : 1) * baseH * unclippedScale;
  const isVirt = solution.nature === 'virtual';
  // Anchor vertically so both upright (base below center) and inverted (base above center) sit balanced around center
  const anchorY = solution.orientation === 'inverted' ? -Math.min(26, Math.abs(imgH) / 2) : Math.min(26, Math.abs(imgH) / 2);

  return (
    <div
      data-testid="virtual-viewer"
      className="bg-surface border border-border rounded-xl lg:rounded-2xl p-2 lg:p-3 flex flex-row lg:flex-col items-center justify-center gap-2.5 lg:gap-2 min-w-0 lg:min-w-[170px] shrink-0"
    >
      <div className="w-14 h-14 sm:w-20 sm:h-20 lg:w-32 lg:h-32 rounded-full border-2 lg:border-4 border-primary/40 bg-background flex items-center justify-center relative overflow-hidden shrink-0">
        {isInf ? (
          <div className="text-[10px] lg:text-[11px] font-black text-amber-600 dark:text-amber-400 text-center px-1.5 lg:px-2 leading-tight">
            Blurry (At ∞)
          </div>
        ) : isBehindEye ? (
          <svg viewBox="-64 -64 128 128" className="w-full h-full select-none">
            <defs>
              <clipPath id="eyepiece-clip-behind">
                <circle cx={0} cy={0} r={62} />
              </clipPath>
            </defs>
            <g clipPath="url(#eyepiece-clip-behind)">
              <line x1={-60} y1={0} x2={60} y2={0} className="stroke-border" strokeWidth={1} strokeDasharray="3 3" />
              {/* Blurred double-haze preview since rays are still converging past the eye */}
              <g opacity={0.28} transform={`translate(-6, ${anchorY})`}>
                <OpticGlyph shape={objectShape} heightPx={imgH} color="#f59e0b" />
              </g>
              <g opacity={0.28} transform={`translate(6, ${anchorY})`}>
                <OpticGlyph shape={objectShape} heightPx={imgH} color="#ef4444" />
              </g>
              <rect x={-58} y={-20} width={116} height={40} rx={8} className="fill-surface/85 stroke-amber-500/60" strokeWidth={1.2} />
              <text x={0} y={-3} textAnchor="middle" fontSize="9.5" fontWeight="900" className="fill-amber-700 dark:fill-amber-300">
                Behind Eye
              </text>
              <text x={0} y={10} textAnchor="middle" fontSize="8" fontWeight="700" className="fill-text-muted">
                Cannot focus
              </text>
            </g>
          </svg>
        ) : (
          <svg viewBox="-64 -64 128 128" className="w-full h-full select-none">
            <defs>
              <clipPath id="eyepiece-clip">
                <circle cx={0} cy={0} r={62} />
              </clipPath>
            </defs>
            <g clipPath="url(#eyepiece-clip)">
              <line x1={-60} y1={0} x2={60} y2={0} className="stroke-border" strokeWidth={1} strokeDasharray="3 3" />
              {/* Centered image glyph — naturally clips at circular rim when magnified */}
              <g transform={`translate(0, ${anchorY})`}>
                <OpticGlyph
                  shape={objectShape}
                  heightPx={imgH}
                  isVirtual={isVirt}
                  color={isVirt ? '#9333ea' : '#059669'}
                />
              </g>
            </g>
          </svg>
        )}
      </div>
      <div className="flex flex-col items-start lg:items-center gap-0.5 lg:gap-1 min-w-0">
        <div className="text-[10px] lg:text-[11px] font-black uppercase tracking-wide text-text-muted leading-tight">
          Eyepiece View
        </div>
        <div className="text-[11px] font-bold text-text lg:text-center leading-tight">
          {isInf
            ? 'Parallel rays'
            : isBehindEye
            ? 'Blurry — image forms behind eye'
            : `${solution.nature === 'real' ? 'Real' : 'Virtual'} · ${
                solution.orientation === 'inverted' ? 'Inverted' : 'Upright'
              } · ${formatOptic(absMag, 2)}×`}
        </div>
        {isBehindEye && (
          <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 lg:text-center leading-tight">
            Converging rays can&apos;t focus
          </div>
        )}
      </div>
    </div>
  );
};

export const OpticsBenchSvg: React.FC<OpticsBenchSvgProps> = ({
  state,
  solution,
  rayMode,
  objectShape,
  showViewer,
  showPrincipalRays,
  showVirtualExtensions,
  showFocalMarkers,
  showMeasurements,
  onChangeObjectDistance,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const objX = -state.objectDistance;
  const objH = state.objectHeight;
  const f = solution.signedFocal;
  const isPlane = state.element === 'planeMirror';
  const isLens = solution.isLens;

  const shootToX = (x0: number, y0: number, x1: number, y1: number, targetX: number) => {
    const dx = x1 - x0;
    if (Math.abs(dx) < 1e-6) return { x: targetX, y: y0 };
    const t = (targetX - x0) / dx;
    return { x: targetX, y: y0 + t * (y1 - y0) };
  };

  const renderManyRays = () => {
    const count = 27;
    const minY = -14.5;
    const maxY = 14.5;
    const outSideX = isLens ? 52 : -52;
    const rayColor = '#f59e0b';

    return (
      <g className="pointer-events-none" data-testid="many-rays-group">
        {/* Subtle radial glow where real rays converge */}
        {solution.nature === 'real' && Math.abs(solution.imageX) <= 50 && (
          <circle
            cx={toX(solution.imageX)}
            cy={toY(solution.imageHeight)}
            r={18}
            fill="#fef08a"
            fillOpacity={0.55}
          />
        )}
        {Array.from({ length: count }).map((_, i) => {
          const hitY = minY + (i / (count - 1)) * (maxY - minY);
          let outEnd: { x: number; y: number };
          let virtEnd: { x: number; y: number } | null = null;

          if (solution.nature === 'atInfinity') {
            // All rays exit parallel to the ray through the center/vertex
            const slope = isLens ? (0 - objH) / (0 - objX) : (-objH) / objX;
            outEnd = { x: outSideX, y: hitY + slope * (outSideX - 0) };
          } else {
            const imgX = solution.imageX;
            const imgY = solution.imageHeight;
            if (solution.nature === 'real') {
              outEnd = shootToX(0, hitY, imgX, imgY, outSideX);
            } else {
              // Diverge outward away from virtual image
              outEnd = shootToX(imgX, imgY, 0, hitY, outSideX);
              virtEnd = { x: imgX, y: imgY };
            }
          }

          return (
            <g key={`mr-${i}`}>
              <line
                x1={toX(objX)}
                y1={toY(objH)}
                x2={CX}
                y2={toY(hitY)}
                stroke={rayColor}
                strokeWidth={2.2}
                strokeOpacity={0.16}
              />
              <line
                x1={CX}
                y1={toY(hitY)}
                x2={toX(outEnd.x)}
                y2={toY(outEnd.y)}
                stroke={rayColor}
                strokeWidth={2.6}
                strokeOpacity={0.18}
              />
              {showVirtualExtensions && virtEnd && Math.abs(virtEnd.x) <= 52 && (
                <line
                  x1={CX}
                  y1={toY(hitY)}
                  x2={toX(virtEnd.x)}
                  y2={toY(virtEnd.y)}
                  stroke="#a855f7"
                  strokeWidth={1.2}
                  strokeOpacity={0.16}
                  strokeDasharray="4 4"
                />
              )}
            </g>
          );
        })}
      </g>
    );
  };

  const renderRays = () => {
    if (!showPrincipalRays) return null;
    if (rayMode === 'many') return renderManyRays();

    if (isPlane) {
      const refEnd = shootToX(0, 0, objX, -objH, -52);
      return (
        <g className="pointer-events-none">
          <line x1={toX(objX)} y1={toY(objH)} x2={CX} y2={toY(objH)} stroke="#ef4444" strokeWidth={2} />
          <line x1={toX(objX)} y1={toY(objH)} x2={CX} y2={CY} stroke="#10b981" strokeWidth={2} />
          <line x1={CX} y1={CY} x2={toX(refEnd.x)} y2={toY(refEnd.y)} stroke="#10b981" strokeWidth={2} />
          {showVirtualExtensions && (
            <>
              <line x1={CX} y1={toY(objH)} x2={toX(solution.imageX)} y2={toY(solution.imageHeight)} stroke="#ef4444" strokeWidth={1.6} strokeDasharray="5 4" />
              <line x1={CX} y1={CY} x2={toX(solution.imageX)} y2={toY(solution.imageHeight)} stroke="#10b981" strokeWidth={1.6} strokeDasharray="5 4" />
            </>
          )}
        </g>
      );
    }

    const absF = Math.abs(f);
    const outSideX = isLens ? 52 : -52;
    const virtSideX = isLens ? -52 : 52;

    const r1FocalX = isLens ? f : -f;
    const r1OutEnd = shootToX(0, objH, r1FocalX, 0, outSideX);
    const r1VirtEnd =
      solution.nature === 'virtual'
        ? isLens
          ? shootToX(0, objH, f, 0, virtSideX)
          : shootToX(0, objH, -f, 0, virtSideX)
        : null;

    const r1CorrectOut =
      f < 0
        ? isLens
          ? shootToX(f, 0, 0, objH, outSideX)
          : shootToX(-f, 0, 0, objH, outSideX)
        : r1OutEnd;

    const r2OutEnd = isLens
      ? shootToX(objX, objH, 0, 0, outSideX)
      : shootToX(0, 0, objX, -objH, outSideX);
    const r2VirtEnd =
      solution.nature === 'virtual'
        ? isLens
          ? shootToX(0, 0, objX, objH, virtSideX)
          : shootToX(0, 0, -objX, objH, virtSideX)
        : null;

    const frontFocusX = -f;
    const denom3 = frontFocusX - objX;
    const yHit3 =
      Math.abs(denom3) > 0.1
        ? objH + ((0 - objH) * (0 - objX)) / denom3
        : null;

    const showR3 = yHit3 !== null && Math.abs(yHit3) <= 24;

    return (
      <g className="pointer-events-none">
        {/* Ray 1 (Red): Parallel -> Focus */}
        <line x1={toX(objX)} y1={toY(objH)} x2={CX} y2={toY(objH)} stroke="#ef4444" strokeWidth={2} />
        <line x1={CX} y1={toY(objH)} x2={toX(r1CorrectOut.x)} y2={toY(r1CorrectOut.y)} stroke="#ef4444" strokeWidth={2} />
        {showVirtualExtensions && r1VirtEnd && f > 0 && (
          <line x1={CX} y1={toY(objH)} x2={toX(r1VirtEnd.x)} y2={toY(r1VirtEnd.y)} stroke="#ef4444" strokeWidth={1.5} strokeDasharray="5 4" />
        )}
        {showVirtualExtensions && f < 0 && (
          <line x1={CX} y1={toY(objH)} x2={toX(isLens ? f : -f)} y2={CY} stroke="#ef4444" strokeWidth={1.5} strokeDasharray="5 4" />
        )}

        {/* Ray 2 (Emerald): Center / Vertex */}
        <line x1={toX(objX)} y1={toY(objH)} x2={CX} y2={CY} stroke="#10b981" strokeWidth={2} />
        <line x1={CX} y1={CY} x2={toX(r2OutEnd.x)} y2={toY(r2OutEnd.y)} stroke="#10b981" strokeWidth={2} />
        {showVirtualExtensions && r2VirtEnd && (
          <line x1={CX} y1={CY} x2={toX(r2VirtEnd.x)} y2={toY(r2VirtEnd.y)} stroke="#10b981" strokeWidth={1.5} strokeDasharray="5 4" />
        )}

        {/* Ray 3 (Amber): Focus -> Parallel */}
        {showR3 && yHit3 !== null && (
          <>
            <line x1={toX(objX)} y1={toY(objH)} x2={CX} y2={toY(yHit3)} stroke="#f59e0b" strokeWidth={2} />
            <line x1={CX} y1={toY(yHit3)} x2={toX(outSideX)} y2={toY(yHit3)} stroke="#f59e0b" strokeWidth={2} />
            {showVirtualExtensions && solution.nature === 'virtual' && (
              <line x1={CX} y1={toY(yHit3)} x2={toX(virtSideX)} y2={toY(yHit3)} stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="5 4" />
            )}
            {showVirtualExtensions && f < 0 && absF > 0 && (
              <line x1={CX} y1={toY(yHit3)} x2={toX(frontFocusX)} y2={CY} stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="3 3" opacity={0.6} />
            )}
          </>
        )}
      </g>
    );
  };

  const renderElement = () => {
    const h = 132;
    if (state.element === 'convexLens') {
      return (
        <path
          d={`M${CX},${CY - h} Q${CX + 22},${CY} ${CX},${CY + h} Q${CX - 22},${CY} ${CX},${CY - h} Z`}
          fill="#38bdf8"
          fillOpacity={0.22}
          stroke="#0284c7"
          strokeWidth={2.5}
        />
      );
    }
    if (state.element === 'concaveLens') {
      return (
        <path
          d={`M${CX - 14},${CY - h} L${CX + 14},${CY - h} Q${CX + 2},${CY} ${CX + 14},${CY + h} L${CX - 14},${CY + h} Q${CX - 2},${CY} ${CX - 14},${CY - h} Z`}
          fill="#38bdf8"
          fillOpacity={0.22}
          stroke="#0284c7"
          strokeWidth={2.5}
        />
      );
    }
    if (state.element === 'concaveMirror') {
      return (
        <g>
          <path d={`M${CX - 14},${CY - h} Q${CX + 16},${CY} ${CX - 14},${CY + h}`} fill="none" stroke="#475569" strokeWidth={5} strokeLinecap="round" />
          <path d={`M${CX - 14},${CY - h} Q${CX + 16},${CY} ${CX - 14},${CY + h}`} fill="none" stroke="#38bdf8" strokeWidth={2} />
        </g>
      );
    }
    if (state.element === 'convexMirror') {
      return (
        <g>
          <path d={`M${CX + 14},${CY - h} Q${CX - 16},${CY} ${CX + 14},${CY + h}`} fill="none" stroke="#475569" strokeWidth={5} strokeLinecap="round" />
          <path d={`M${CX + 14},${CY - h} Q${CX - 16},${CY} ${CX + 14},${CY + h}`} fill="none" stroke="#38bdf8" strokeWidth={2} />
        </g>
      );
    }
    return (
      <g>
        <line x1={CX} y1={CY - h} x2={CX} y2={CY + h} stroke="#475569" strokeWidth={5} strokeLinecap="round" />
        <line x1={CX - 2} y1={CY - h} x2={CX - 2} y2={CY + h} stroke="#38bdf8" strokeWidth={2} />
      </g>
    );
  };

  const absF = state.focalMagnitude;
  const hasVisibleImage =
    solution.nature !== 'atInfinity' && Math.abs(solution.imageX) <= 49;
  const isImagePastEdge =
    solution.nature !== 'atInfinity' &&
    Number.isFinite(solution.imageX) &&
    Math.abs(solution.imageX) > 49;

  // Eye sits at explicit bench coordinate EYE_CM on the outgoing side of the lens/mirror
  const eyeX = toX(isLens ? EYE_CM : -EYE_CM);
  const eyeDir = isLens ? -1 : 1;

  return (
    <div className="bg-surface border border-border rounded-xl lg:rounded-2xl p-1.5 sm:p-3 lg:p-4 flex-1 min-h-0 flex items-center justify-center overflow-hidden">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="w-full h-full max-h-full touch-none select-none overflow-hidden"
        role="img"
        aria-label="Optical bench ray diagram"
        onPointerMove={(e) => {
          if (!isDragging || !svgRef.current) return;
          onChangeObjectDistance(readSvgCm(svgRef.current, e.clientX));
        }}
        onPointerUp={(e) => {
          if (svgRef.current?.hasPointerCapture?.(e.pointerId)) {
            svgRef.current.releasePointerCapture(e.pointerId);
          }
          setIsDragging(false);
        }}
        onPointerCancel={(e) => {
          if (svgRef.current?.hasPointerCapture?.(e.pointerId)) {
            svgRef.current.releasePointerCapture(e.pointerId);
          }
          setIsDragging(false);
        }}
      >
        <defs>
          <clipPath id="optics-bench-clip">
            <rect x={0} y={0} width={VIEW_W} height={VIEW_H} />
          </clipPath>
        </defs>

        <line x1={16} y1={CY} x2={VIEW_W - 16} y2={CY} className="stroke-border" strokeWidth={1.8} strokeDasharray="6 4" />
        <line x1={CX} y1={18} x2={CX} y2={VIEW_H - 18} className="stroke-border" strokeOpacity={0.4} strokeWidth={1} />

        {showFocalMarkers && !isPlane && (
          <g>
            {[
              { x: -absF, label: 'F' },
              { x: absF, label: 'F′' },
              { x: -2 * absF, label: '2F' },
              { x: 2 * absF, label: '2F′' },
            ]
              .filter((pt) => Math.abs(pt.x) <= 48)
              .map((pt) => (
                <g key={pt.label}>
                  <circle cx={toX(pt.x)} cy={CY} r={3.5} fill="#8b5cf6" />
                  <text x={toX(pt.x)} y={CY + 16} textAnchor="middle" fontSize="10" fontWeight="800" fill="#8b5cf6">
                    {pt.label}
                  </text>
                </g>
              ))}
          </g>
        )}

        <g clipPath="url(#optics-bench-clip)">
          {renderRays()}
          {renderElement()}

          {/* Draggable Object */}
          <g
            className="cursor-ew-resize"
            transform={`translate(${toX(objX)}, ${CY})`}
            onPointerDown={(e) => {
              e.stopPropagation();
              svgRef.current?.setPointerCapture?.(e.pointerId);
              setIsDragging(true);
            }}
          >
            <OpticGlyph shape={objectShape} heightPx={objH * SCALE} color="#2563eb" />
            <rect x={-36} y={-objH * SCALE - 16} width={72} height={objH * SCALE + 28} fill="transparent" />
            {showMeasurements && (
              <text x={0} y={-objH * SCALE - 12} textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#2563eb">
                {`Object (dₒ=${state.objectDistance}cm)`}
              </text>
            )}
          </g>

          {/* Image (unclamped height so oversized images naturally clip at bench edges) */}
          {hasVisibleImage && (
            <g className="pointer-events-none" transform={`translate(${toX(solution.imageX)}, ${CY})`}>
              <OpticGlyph
                shape={objectShape}
                heightPx={solution.imageHeight * SCALE}
                isVirtual={solution.nature === 'virtual'}
                color={solution.nature === 'real' ? '#059669' : '#9333ea'}
              />
              {showMeasurements && (
                <text
                  x={0}
                  y={
                    solution.imageHeight >= 0
                      ? Math.max(-CY + 16, -solution.imageHeight * SCALE - 10)
                      : Math.min(VIEW_H - CY - 10, -solution.imageHeight * SCALE + 18)
                  }
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="900"
                  fill={solution.nature === 'real' ? '#059669' : '#9333ea'}
                >
                  {solution.nature === 'real' ? 'Real Image' : 'Virtual Image'}
                </text>
              )}
            </g>
          )}
        </g>

        {/* Edge indicator when image forms beyond the visible bench */}
        {isImagePastEdge && (
          <g className="pointer-events-none">
            <rect
              x={solution.imageX > 0 ? VIEW_W - 148 : 12}
              y={12}
              width={136}
              height={24}
              rx={8}
              className="fill-surface stroke-amber-500/70"
              strokeWidth={1.5}
            />
            <text
              x={solution.imageX > 0 ? VIEW_W - 80 : 80}
              y={24.5}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="10.5"
              fontWeight="900"
              className="fill-amber-700 dark:fill-amber-300"
            >
              {solution.imageX > 0
                ? `Image at +${formatOptic(solution.imageX, 0)} cm →`
                : `← Image at ${formatOptic(solution.imageX, 0)} cm`}
            </text>
          </g>
        )}

        {/* Virtual Viewer Eye marker */}
        {showViewer && (
          <g transform={`translate(${eyeX}, ${CY}) scale(${eyeDir}, 1)`} className="pointer-events-none" opacity={0.85}>
            <path d="M -16,0 Q 0,-12 16,0 Q 0,12 -16,0 Z" className="fill-surface stroke-primary" strokeWidth={2} />
            <circle cx={6} cy={0} r={5} fill="#38bdf8" />
            <circle cx={8} cy={0} r={2.4} fill="#0f172a" />
          </g>
        )}
      </svg>
    </div>
  );
};
