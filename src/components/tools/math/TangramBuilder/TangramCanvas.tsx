import React, { useMemo, useRef } from 'react';
import { getSvgPoint } from '@utils';
import {
  BOARD_ORIGIN_X,
  BOARD_ORIGIN_Y,
  PALETTES,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  UNIT_PX,
  getRotateHandleSvgPoint,
  getTransformedVertices,
  normalizeAngle,
  polygonToSvgPoints,
  snapPiecePosition,
  svgToUnit,
  unitToSvg,
} from './geometry';
import type {
  PaletteTheme,
  PieceId,
  PieceState,
  Point,
  PuzzleTargetPiece,
  SnapGridMode,
  SymmetryOverlay,
  TangramMode,
} from './types';

interface TangramCanvasProps {
  pieces: PieceState[];
  mode: TangramMode;
  solution: PuzzleTargetPiece[];
  selectedId: PieceId | null;
  palette: PaletteTheme;
  snapEnabled: boolean;
  guidedLines: boolean;
  fineRotation: boolean;
  grid: SnapGridMode;
  symmetry: SymmetryOverlay;
  hintPieceIndex: number | null;
  isSolved: boolean;
  onSelectPiece: (id: PieceId | null) => void;
  onDragStart: () => void;
  onMovePiece: (id: PieceId, x: number, y: number) => void;
  onRotatePiece: (id: PieceId, rotation: number) => void;
  onQuickRotatePiece: (id: PieceId) => void;
  onSnapFeedback?: () => void;
}

type DragState =
  | {
      kind: 'move';
      id: PieceId;
      pointerId: number;
      offsetX: number;
      offsetY: number;
    }
  | {
      kind: 'rotate';
      id: PieceId;
      pointerId: number;
      centerSvg: Point;
      lastSnappedAngle: number;
    };

const readSvgPoint = (
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): Point | null => {
  if (typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function') {
    return getSvgPoint(svg, clientX, clientY);
  }
  return null;
};

export const TangramCanvas: React.FC<TangramCanvasProps> = ({
  pieces,
  mode,
  solution,
  selectedId,
  palette,
  snapEnabled,
  guidedLines,
  fineRotation,
  grid,
  symmetry,
  hintPieceIndex,
  isSolved,
  onSelectPiece,
  onDragStart,
  onMovePiece,
  onRotatePiece,
  onQuickRotatePiece,
  onSnapFeedback,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const colors = PALETTES[palette];

  const sortedPieces = useMemo(
    () => [...pieces].sort((a, b) => a.zIndex - b.zIndex),
    [pieces]
  );

  const targetPolygons = useMemo(() => {
    if (mode !== 'puzzle') return [];
    return solution.map((t) =>
      getTransformedVertices(t.id, t.x, t.y, t.rotation, t.flipped)
    );
  }, [mode, solution]);

  const selectedPiece = useMemo(
    () => pieces.find((p) => p.id === selectedId) ?? null,
    [pieces, selectedId]
  );

  const rotateHandle = useMemo(
    () => (selectedPiece ? getRotateHandleSvgPoint(selectedPiece) : null),
    [selectedPiece]
  );

  const gridLines = useMemo(() => {
    if (grid === 'off') return null;
    const step = UNIT_PX * 0.5;
    const verticals: number[] = [];
    const horizontals: number[] = [];

    for (let x = BOARD_ORIGIN_X % step; x <= STAGE_WIDTH; x += step) {
      verticals.push(x);
    }
    for (let y = BOARD_ORIGIN_Y % step; y <= STAGE_HEIGHT; y += step) {
      horizontals.push(y);
    }

    if (grid === 'square') {
      return (
        <g className="text-text" opacity={0.1} pointerEvents="none">
          {verticals.map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1={0}
              x2={x}
              y2={STAGE_HEIGHT}
              stroke="currentColor"
              strokeWidth={1}
            />
          ))}
          {horizontals.map((y) => (
            <line
              key={`h-${y}`}
              x1={0}
              y1={y}
              x2={STAGE_WIDTH}
              y2={y}
              stroke="currentColor"
              strokeWidth={1}
            />
          ))}
        </g>
      );
    }

    // 45-degree triangular/isometric-style guide grid
    const diagStep = UNIT_PX;
    const diagonals: Array<{ x1: number; y1: number; x2: number; y2: number; key: string }> = [];
    for (let offset = -STAGE_HEIGHT; offset <= STAGE_WIDTH + STAGE_HEIGHT; offset += diagStep) {
      diagonals.push({
        key: `d1-${offset}`,
        x1: offset,
        y1: 0,
        x2: offset + STAGE_HEIGHT,
        y2: STAGE_HEIGHT,
      });
      diagonals.push({
        key: `d2-${offset}`,
        x1: offset,
        y1: 0,
        x2: offset - STAGE_HEIGHT,
        y2: STAGE_HEIGHT,
      });
    }

    return (
      <g className="text-text" opacity={0.09} pointerEvents="none">
        {verticals
          .filter((_, i) => i % 2 === 0)
          .map((x) => (
            <line
              key={`tv-${x}`}
              x1={x}
              y1={0}
              x2={x}
              y2={STAGE_HEIGHT}
              stroke="currentColor"
              strokeWidth={1}
            />
          ))}
        {horizontals
          .filter((_, i) => i % 2 === 0)
          .map((y) => (
            <line
              key={`th-${y}`}
              x1={0}
              y1={y}
              x2={STAGE_WIDTH}
              y2={y}
              stroke="currentColor"
              strokeWidth={1}
            />
          ))}
        {diagonals.map((d) => (
          <line
            key={d.key}
            x1={d.x1}
            y1={d.y1}
            x2={d.x2}
            y2={d.y2}
            stroke="currentColor"
            strokeWidth={1}
          />
        ))}
      </g>
    );
  }, [grid]);

  const handlePiecePointerDown = (
    e: React.PointerEvent<SVGPolygonElement>,
    piece: PieceState
  ) => {
    e.stopPropagation();
    onDragStart();
    onSelectPiece(piece.id);

    const svg = svgRef.current;
    if (!svg) return;
    const svgPt = readSvgPoint(svg, e.clientX, e.clientY);
    if (!svgPt) return;
    const unitPt = svgToUnit(svgPt);

    dragRef.current = {
      kind: 'move',
      id: piece.id,
      pointerId: e.pointerId,
      offsetX: piece.x - unitPt.x,
      offsetY: piece.y - unitPt.y,
    };

    try {
      svgRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
  };

  const handleRotatePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    if (!selectedPiece || !svgRef.current) return;

    onDragStart();
    dragRef.current = {
      kind: 'rotate',
      id: selectedPiece.id,
      pointerId: e.pointerId,
      centerSvg: unitToSvg({ x: selectedPiece.x, y: selectedPiece.y }),
      lastSnappedAngle: selectedPiece.rotation,
    };

    try {
      svgRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not support capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const svg = svgRef.current;
    if (!drag || !svg || drag.pointerId !== e.pointerId) return;

    const svgPt = readSvgPoint(svg, e.clientX, e.clientY);
    if (!svgPt) return;

    if (drag.kind === 'move') {
      const piece = pieces.find((p) => p.id === drag.id);
      if (!piece) return;
      const unitPt = svgToUnit(svgPt);
      const next = snapPiecePosition(
        { ...piece, x: unitPt.x + drag.offsetX, y: unitPt.y + drag.offsetY },
        pieces,
        targetPolygons,
        snapEnabled,
        grid
      );
      onMovePiece(drag.id, next.x, next.y);
      return;
    }

    // Rotate dragging with 45° (or 15° fine) snapping
    const rawDeg =
      (Math.atan2(svgPt.y - drag.centerSvg.y, svgPt.x - drag.centerSvg.x) * 180) /
        Math.PI +
      90;
    const step = fineRotation ? 15 : 45;
    const snapped = normalizeAngle(Math.round(rawDeg / step) * step);
    if (snapped !== drag.lastSnappedAngle) {
      drag.lastSnappedAngle = snapped;
      onRotatePiece(drag.id, snapped);
      onSnapFeedback?.();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (drag.kind === 'move') {
      const piece = pieces.find((p) => p.id === drag.id);
      if (piece) {
        const next = snapPiecePosition(piece, pieces, targetPolygons, snapEnabled, grid);
        if (next.snapped) onSnapFeedback?.();
      }
    }

    dragRef.current = null;
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Tangram board"
      data-testid="tangram-canvas"
      className="w-full h-full touch-none select-none block"
      onPointerDown={() => onSelectPiece(null)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Subtle tray dividers in Puzzle mode */}
      {mode === 'puzzle' && (
        <g pointerEvents="none">
          <rect
            x={10}
            y={12}
            width={168}
            height={STAGE_HEIGHT - 24}
            rx={16}
            className="fill-surface-muted stroke-border"
            strokeWidth={1.5}
            strokeDasharray="6 5"
            opacity={0.75}
          />
          <rect
            x={STAGE_WIDTH - 178}
            y={12}
            width={168}
            height={STAGE_HEIGHT - 24}
            rx={16}
            className="fill-surface-muted stroke-border"
            strokeWidth={1.5}
            strokeDasharray="6 5"
            opacity={0.75}
          />
        </g>
      )}

      {/* Optional Snap Grid */}
      {gridLines}

      {/* Target Silhouette (Puzzle mode) */}
      {mode === 'puzzle' && targetPolygons.length > 0 && (
        <g data-testid="tangram-silhouette" pointerEvents="none">
          {/* Outer stroke silhouette layer */}
          {targetPolygons.map((poly, idx) => (
            <polygon
              key={`sil-out-${idx}`}
              points={polygonToSvgPoints(poly)}
              fill="none"
              stroke={isSolved ? '#16a34a' : '#64748b'}
              strokeWidth={isSolved ? 5 : 4}
              strokeLinejoin="round"
              opacity={isSolved ? 0.65 : 0.45}
            />
          ))}
          {/* Solid muted interior layer */}
          {targetPolygons.map((poly, idx) => (
            <polygon
              key={`sil-fill-${idx}`}
              points={polygonToSvgPoints(poly)}
              className="fill-surface-muted"
              stroke={guidedLines ? '#64748b' : 'none'}
              strokeWidth={guidedLines ? 1.5 : 0}
              strokeDasharray={guidedLines ? '5 4' : undefined}
              strokeLinejoin="round"
            />
          ))}
          {/* Single-piece hint highlight */}
          {hintPieceIndex !== null && targetPolygons[hintPieceIndex] && (
            <polygon
              data-testid="tangram-hint-outline"
              points={polygonToSvgPoints(targetPolygons[hintPieceIndex])}
              fill="#f59e0b"
              fillOpacity={0.22}
              stroke="#d97706"
              strokeWidth={3}
              strokeDasharray="7 5"
              strokeLinejoin="round"
            />
          )}
        </g>
      )}

      {/* Optional Symmetry Overlay */}
      {symmetry === 'vertical' && (
        <line
          x1={BOARD_ORIGIN_X}
          y1={16}
          x2={BOARD_ORIGIN_X}
          y2={STAGE_HEIGHT - 16}
          stroke="#ec4899"
          strokeWidth={2}
          strokeDasharray="8 6"
          pointerEvents="none"
        />
      )}
      {symmetry === 'horizontal' && (
        <line
          x1={16}
          y1={BOARD_ORIGIN_Y}
          x2={STAGE_WIDTH - 16}
          y2={BOARD_ORIGIN_Y}
          stroke="#ec4899"
          strokeWidth={2}
          strokeDasharray="8 6"
          pointerEvents="none"
        />
      )}

      {/* Interactive Tangram Pieces */}
      {sortedPieces.map((piece) => {
        const verts = getTransformedVertices(
          piece.id,
          piece.x,
          piece.y,
          piece.rotation,
          piece.flipped
        );
        const isSelected = piece.id === selectedId;
        const fill = colors[piece.id];

        return (
          <polygon
            key={piece.id}
            data-testid={`tangram-piece-${piece.id}`}
            data-selected={isSelected ? 'true' : 'false'}
            data-rotation={piece.rotation}
            data-flipped={piece.flipped ? 'true' : 'false'}
            points={polygonToSvgPoints(verts)}
            fill={fill}
            fillOpacity={isSelected ? 0.96 : 0.9}
            stroke={isSelected ? '#0f172a' : '#ffffff'}
            strokeWidth={isSelected ? 3 : 2}
            strokeLinejoin="round"
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => handlePiecePointerDown(e, piece)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onQuickRotatePiece(piece.id);
            }}
          />
        );
      })}

      {/* Rotate Handle for Selected Piece */}
      {selectedPiece && rotateHandle && (
        <g
          data-testid="tangram-rotate-handle"
          className="cursor-grab active:cursor-grabbing"
          onPointerDown={handleRotatePointerDown}
        >
          <line
            x1={unitToSvg({ x: selectedPiece.x, y: selectedPiece.y }).x}
            y1={unitToSvg({ x: selectedPiece.x, y: selectedPiece.y }).y}
            x2={rotateHandle.x}
            y2={rotateHandle.y}
            stroke="#0f172a"
            strokeWidth={2}
            strokeDasharray="4 3"
            opacity={0.7}
            pointerEvents="none"
          />
          <circle cx={rotateHandle.x} cy={rotateHandle.y} r={26} fill="transparent" />
          <circle
            cx={rotateHandle.x}
            cy={rotateHandle.y}
            r={14}
            className="fill-surface"
            stroke="#f97316"
            strokeWidth={3}
          />
          <path
            d={`M ${rotateHandle.x - 5} ${rotateHandle.y - 2} A 5.5 5.5 0 1 1 ${rotateHandle.x - 2} ${rotateHandle.y + 5}`}
            fill="none"
            stroke="#f97316"
            strokeWidth={2}
            strokeLinecap="round"
            pointerEvents="none"
          />
        </g>
      )}
    </svg>
  );
};
