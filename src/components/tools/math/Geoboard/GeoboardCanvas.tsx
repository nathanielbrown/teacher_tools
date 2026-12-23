import React, { useRef, useState } from 'react';
import { getSvgPoint } from '@utils';
import {
  BOARD_PADDING,
  BOARD_VIEWBOX,
  findNearestPeg,
  getUnitSpacing,
  insertPegOnEdge,
  moveVertex,
} from './geometry';
import type { BoardShape, GridSize, Peg, RubberBand, SymmetryAxis } from './types';

interface GeoboardCanvasProps {
  boardShape: BoardShape;
  gridSize: GridSize;
  pegs: Peg[];
  bands: RubberBand[];
  selectedBandId: string | null;
  activeColor: string;
  showGrid: boolean;
  showCoordinates: boolean;
  fillBands: boolean;
  symmetryAxis: SymmetryAxis;
  onSelectBand: (bandId: string) => void;
  onUpdateBandPegs: (bandId: string, nextPegs: number[]) => void;
  onCreateBand: (pegs: number[]) => void;
  onPlayTick: () => void;
}

type DragSession =
  | {
      mode: 'new';
      startPegIndex: number;
      pointerX: number;
      pointerY: number;
      snapPegIndex: number | null;
    }
  | {
      mode: 'vertex';
      bandId: string;
      vertexIndex: number;
      color: string;
      pointerX: number;
      pointerY: number;
      snapPegIndex: number | null;
    }
  | {
      mode: 'edge';
      bandId: string;
      edgeIndex: number;
      color: string;
      pointerX: number;
      pointerY: number;
      snapPegIndex: number | null;
    };

export const GeoboardCanvas: React.FC<GeoboardCanvasProps> = ({
  boardShape,
  gridSize,
  pegs,
  bands,
  selectedBandId,
  activeColor,
  showGrid,
  showCoordinates,
  fillBands,
  symmetryAxis,
  onSelectBand,
  onUpdateBandPegs,
  onCreateBand,
  onPlayTick,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragSession | null>(null);

  const spacing = getUnitSpacing(boardShape, gridSize);
  const snapRadius = boardShape === 'circle' ? 42 : Math.max(20, spacing * 0.45);
  const pegRadius = boardShape === 'square' && gridSize === 10 ? 4.5 : 6.5;

  const getBoardPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = getSvgPoint(svg, clientX, clientY);
    if (pt) return pt;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * BOARD_VIEWBOX,
      y: ((clientY - rect.top) / rect.height) * BOARD_VIEWBOX,
    };
  };

  const beginCapture = (pointerId: number) => {
    svgRef.current?.setPointerCapture?.(pointerId);
  };

  const endCapture = (pointerId: number) => {
    svgRef.current?.releasePointerCapture?.(pointerId);
  };

  const handlePegPointerDown = (e: React.PointerEvent, peg: Peg) => {
    e.stopPropagation();
    beginCapture(e.pointerId);
    setDrag({
      mode: 'new',
      startPegIndex: peg.index,
      pointerX: peg.x,
      pointerY: peg.y,
      snapPegIndex: peg.index,
    });
  };

  const handleEdgePointerDown = (
    e: React.PointerEvent,
    band: RubberBand,
    edgeIndex: number
  ) => {
    e.stopPropagation();
    onSelectBand(band.id);
    const pt = getBoardPoint(e.clientX, e.clientY) ?? { x: 300, y: 300 };
    const snap = findNearestPeg(pt.x, pt.y, pegs, snapRadius);
    beginCapture(e.pointerId);
    setDrag({
      mode: 'edge',
      bandId: band.id,
      edgeIndex,
      color: band.color,
      pointerX: pt.x,
      pointerY: pt.y,
      snapPegIndex: snap?.index ?? null,
    });
  };

  const handleVertexPointerDown = (
    e: React.PointerEvent,
    band: RubberBand,
    vertexIndex: number
  ) => {
    e.stopPropagation();
    onSelectBand(band.id);
    const peg = pegs[band.pegs[vertexIndex]];
    beginCapture(e.pointerId);
    setDrag({
      mode: 'vertex',
      bandId: band.id,
      vertexIndex,
      color: band.color,
      pointerX: peg?.x ?? 300,
      pointerY: peg?.y ?? 300,
      snapPegIndex: peg?.index ?? null,
    });
  };

  const handleVertexDoubleClick = (
    e: React.MouseEvent,
    band: RubberBand,
    vertexIndex: number
  ) => {
    e.stopPropagation();
    if (band.pegs.length <= 2) return;
    const nextPegs = band.pegs.filter((_, idx) => idx !== vertexIndex);
    onUpdateBandPegs(band.id, nextPegs);
    onPlayTick();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const pt = getBoardPoint(e.clientX, e.clientY);
    if (!pt) return;
    const snap = findNearestPeg(pt.x, pt.y, pegs, snapRadius);
    setDrag({
      ...drag,
      pointerX: pt.x,
      pointerY: pt.y,
      snapPegIndex: snap?.index ?? null,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    endCapture(e.pointerId);

    const pt = getBoardPoint(e.clientX, e.clientY) ?? {
      x: drag.pointerX,
      y: drag.pointerY,
    };
    const snap = findNearestPeg(pt.x, pt.y, pegs, snapRadius);
    const targetPegIndex = snap?.index ?? drag.snapPegIndex;

    if (drag.mode === 'new') {
      if (targetPegIndex !== null && targetPegIndex !== drag.startPegIndex) {
        onCreateBand([drag.startPegIndex, targetPegIndex]);
        onPlayTick();
      }
    } else if (drag.mode === 'vertex') {
      const band = bands.find((b) => b.id === drag.bandId);
      if (band && targetPegIndex !== null) {
        const nextPegs = moveVertex(band.pegs, drag.vertexIndex, targetPegIndex);
        if (nextPegs.length >= 2) {
          onUpdateBandPegs(band.id, nextPegs);
          onPlayTick();
        }
      }
    } else if (drag.mode === 'edge') {
      const band = bands.find((b) => b.id === drag.bandId);
      if (band && targetPegIndex !== null) {
        const nextPegs = insertPegOnEdge(band.pegs, drag.edgeIndex, targetPegIndex);
        if (nextPegs.length >= 2) {
          onUpdateBandPegs(band.id, nextPegs);
          onPlayTick();
        }
      }
    }

    setDrag(null);
  };

  const handlePointerCancel = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    endCapture(e.pointerId);
    setDrag(null);
  };

  const renderGridLines = () => {
    if (!showGrid) return null;

    if (boardShape === 'circle') {
      const center = BOARD_VIEWBOX / 2;
      const radius = getUnitSpacing('circle', gridSize);
      return (
        <g aria-hidden="true" className="stroke-border" strokeWidth={1.5} strokeOpacity={0.7}>
          <circle cx={center} cy={center} r={radius} fill="none" />
          {pegs.slice(1).map((peg) => (
            <line key={`spoke-${peg.index}`} x1={center} y1={center} x2={peg.x} y2={peg.y} />
          ))}
        </g>
      );
    }

    const lines: React.ReactNode[] = [];
    const maxCoord = BOARD_PADDING + (gridSize - 1) * spacing;
    for (let i = 0; i < gridSize; i++) {
      const pos = BOARD_PADDING + i * spacing;
      lines.push(
        <line key={`v-${i}`} x1={pos} y1={BOARD_PADDING} x2={pos} y2={maxCoord} />,
        <line key={`h-${i}`} x1={BOARD_PADDING} y1={pos} x2={maxCoord} y2={pos} />
      );
    }
    return (
      <g aria-hidden="true" className="stroke-border" strokeWidth={1.5} strokeOpacity={0.65}>
        {lines}
      </g>
    );
  };

  const renderCoordinates = () => {
    if (!showCoordinates) return null;

    if (boardShape === 'circle') {
      const center = BOARD_VIEWBOX / 2;
      const labelRadius = getUnitSpacing('circle', gridSize) + 26;
      return (
        <g aria-hidden="true" className="fill-text/60 text-xs font-black">
          {pegs.slice(1).map((peg, idx) => {
            const angle = ((idx * 30 - 90) * Math.PI) / 180;
            const lx = center + Math.cos(angle) * labelRadius;
            const ly = center + Math.sin(angle) * labelRadius;
            return (
              <text
                key={`clabel-${peg.index}`}
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {peg.label}
              </text>
            );
          })}
        </g>
      );
    }

    const bottomY = BOARD_VIEWBOX - BOARD_PADDING + 26;
    const leftX = BOARD_PADDING - 26;
    const labels: React.ReactNode[] = [];
    for (let i = 0; i < gridSize; i++) {
      const xPos = BOARD_PADDING + i * spacing;
      const yPos = BOARD_PADDING + (gridSize - 1 - i) * spacing;
      labels.push(
        <text
          key={`x-${i}`}
          x={xPos}
          y={bottomY}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {i}
        </text>,
        <text
          key={`y-${i}`}
          x={leftX}
          y={yPos}
          textAnchor="middle"
          dominantBaseline="central"
        >
          {i}
        </text>
      );
    }
    return (
      <g aria-hidden="true" className="fill-text/60 text-xs font-black">
        {labels}
      </g>
    );
  };

  const renderDragPreview = () => {
    if (!drag) return null;
    const snapPeg = drag.snapPegIndex !== null ? pegs[drag.snapPegIndex] : null;
    const tx = snapPeg ? snapPeg.x : drag.pointerX;
    const ty = snapPeg ? snapPeg.y : drag.pointerY;

    if (drag.mode === 'new') {
      const start = pegs[drag.startPegIndex];
      if (!start) return null;
      return (
        <line
          x1={start.x}
          y1={start.y}
          x2={tx}
          y2={ty}
          stroke={activeColor}
          strokeWidth={5}
          strokeDasharray="8 6"
          strokeLinecap="round"
          className="pointer-events-none"
        />
      );
    }

    const band = bands.find((b) => b.id === drag.bandId);
    if (!band || band.pegs.length < 2) return null;

    if (drag.mode === 'edge') {
      const pA = pegs[band.pegs[drag.edgeIndex]];
      const pB = pegs[band.pegs[(drag.edgeIndex + 1) % band.pegs.length]];
      if (!pA || !pB) return null;
      return (
        <polyline
          points={`${pA.x},${pA.y} ${tx},${ty} ${pB.x},${pB.y}`}
          fill="none"
          stroke={drag.color}
          strokeWidth={5}
          strokeDasharray="8 6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none"
        />
      );
    }

    const prevPeg = pegs[band.pegs[(drag.vertexIndex - 1 + band.pegs.length) % band.pegs.length]];
    const nextPeg = pegs[band.pegs[(drag.vertexIndex + 1) % band.pegs.length]];
    if (!prevPeg || !nextPeg) return null;

    if (band.pegs.length === 2) {
      const other = pegs[band.pegs[drag.vertexIndex === 0 ? 1 : 0]];
      if (!other) return null;
      return (
        <line
          x1={other.x}
          y1={other.y}
          x2={tx}
          y2={ty}
          stroke={drag.color}
          strokeWidth={5}
          strokeDasharray="8 6"
          strokeLinecap="round"
          className="pointer-events-none"
        />
      );
    }

    return (
      <polyline
        points={`${prevPeg.x},${prevPeg.y} ${tx},${ty} ${nextPeg.x},${nextPeg.y}`}
        fill="none"
        stroke={drag.color}
        strokeWidth={5}
        strokeDasharray="8 6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none"
      />
    );
  };

  const snapPeg = drag && drag.snapPegIndex !== null ? pegs[drag.snapPegIndex] : null;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${BOARD_VIEWBOX} ${BOARD_VIEWBOX}`}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      data-testid="geoboard-svg"
      className="w-full h-full max-w-[560px] max-h-[560px] aspect-square touch-none select-none"
    >
      {/* Board Backing */}
      {boardShape === 'circle' ? (
        <circle
          cx={BOARD_VIEWBOX / 2}
          cy={BOARD_VIEWBOX / 2}
          r={BOARD_VIEWBOX / 2 - 12}
          className="fill-surface-muted stroke-border"
          strokeWidth={3}
        />
      ) : (
        <rect
          x={12}
          y={12}
          width={BOARD_VIEWBOX - 24}
          height={BOARD_VIEWBOX - 24}
          rx={28}
          className="fill-surface-muted stroke-border"
          strokeWidth={3}
        />
      )}

      {renderGridLines()}

      {/* Symmetry Line */}
      {symmetryAxis === 'vertical' && (
        <line
          x1={BOARD_VIEWBOX / 2}
          y1={24}
          x2={BOARD_VIEWBOX / 2}
          y2={BOARD_VIEWBOX - 24}
          stroke="#ec4899"
          strokeWidth={3}
          strokeDasharray="10 8"
          className="pointer-events-none"
        />
      )}
      {symmetryAxis === 'horizontal' && (
        <line
          x1={24}
          y1={BOARD_VIEWBOX / 2}
          x2={BOARD_VIEWBOX - 24}
          y2={BOARD_VIEWBOX / 2}
          stroke="#ec4899"
          strokeWidth={3}
          strokeDasharray="10 8"
          className="pointer-events-none"
        />
      )}

      {renderCoordinates()}

      {/* Rubber Bands */}
      {bands.map((band) => {
        const bandPegs = band.pegs.map((idx) => pegs[idx]).filter((p): p is Peg => Boolean(p));
        if (bandPegs.length < 2) return null;
        const isSelected = band.id === selectedBandId;
        const pointsAttr = bandPegs.map((p) => `${p.x},${p.y}`).join(' ');
        const edgeCount = bandPegs.length === 2 ? 1 : bandPegs.length;

        return (
          <g key={band.id} data-testid={`band-${band.id}`}>
            {bandPegs.length >= 3 && (
              <polygon
                points={pointsAttr}
                fill={fillBands ? band.color : 'transparent'}
                fillOpacity={fillBands ? (isSelected ? 0.24 : 0.14) : 0}
                onClick={() => onSelectBand(band.id)}
                className="cursor-pointer"
              />
            )}

            {Array.from({ length: edgeCount }).map((_, edgeIdx) => {
              const a = bandPegs[edgeIdx];
              const b = bandPegs[(edgeIdx + 1) % bandPegs.length];
              return (
                <g key={`edge-${edgeIdx}`}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={band.color}
                    strokeWidth={isSelected ? 7.5 : 5}
                    strokeLinecap="round"
                    strokeOpacity={isSelected ? 1 : 0.85}
                    className="pointer-events-none"
                  />
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="transparent"
                    strokeWidth={24}
                    strokeLinecap="round"
                    onPointerDown={(e) => handleEdgePointerDown(e, band, edgeIdx)}
                    className="cursor-grab active:cursor-grabbing"
                  />
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Pegs */}
      {pegs.map((peg) => {
        const isSnapped = snapPeg?.index === peg.index;
        return (
          <g key={`peg-${peg.index}`}>
            {isSnapped && (
              <circle
                cx={peg.x}
                cy={peg.y}
                r={pegRadius + 7}
                fill="none"
                stroke={drag?.mode === 'new' ? activeColor : drag?.color ?? activeColor}
                strokeWidth={3}
                className="pointer-events-none"
              />
            )}
            <circle
              cx={peg.x}
              cy={peg.y}
              r={pegRadius}
              className="fill-text/75 pointer-events-none"
            />
            <circle
              cx={peg.x}
              cy={peg.y}
              r={18}
              fill="transparent"
              data-testid={`peg-hit-${peg.index}`}
              onPointerDown={(e) => handlePegPointerDown(e, peg)}
              className="cursor-crosshair"
            />
          </g>
        );
      })}

      {/* Selected Band Vertex Handles (above pegs so corners are easy to drag) */}
      {bands
        .filter((b) => b.id === selectedBandId)
        .map((band) =>
          band.pegs.map((pegIdx, vIdx) => {
            const peg = pegs[pegIdx];
            if (!peg) return null;
            return (
              <g
                key={`handle-${band.id}-${vIdx}`}
                data-testid={`vertex-handle-${vIdx}`}
                onPointerDown={(e) => handleVertexPointerDown(e, band, vIdx)}
                onDoubleClick={(e) => handleVertexDoubleClick(e, band, vIdx)}
                className="cursor-grab active:cursor-grabbing"
              >
                <circle cx={peg.x} cy={peg.y} r={22} fill="transparent" />
                <circle
                  cx={peg.x}
                  cy={peg.y}
                  r={10.5}
                  fill="#ffffff"
                  stroke={band.color}
                  strokeWidth={4}
                />
              </g>
            );
          })
        )}

      {renderDragPreview()}
    </svg>
  );
};
