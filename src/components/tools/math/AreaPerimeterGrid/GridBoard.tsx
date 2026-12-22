import React, { useMemo, useRef } from 'react';
import { getSvgPoint } from '@utils';
import type { BoundarySegment, CellValue, PaintBrush } from './types';

interface GridBoardProps {
  grid: CellValue[][];
  brush: PaintBrush;
  interactive: boolean;
  showDimensions: boolean;
  showCellNumbers: boolean;
  hideAnswers: boolean;
  segments: BoundarySegment[];
  segmentColor?: string;
  onPaintStart: () => void;
  onPaintCell: (row: number, col: number, value: CellValue) => void;
}

const CELL = 48;
const PAD = 32;

const readCellFromPointer = (
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
  rows: number,
  cols: number
): { row: number; col: number } | null => {
  const vbW = cols * CELL + PAD * 2;
  const vbH = rows * CELL + PAD * 2;

  let pt: { x: number; y: number } | null = null;
  if (typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function') {
    pt = getSvgPoint(svg, clientX, clientY);
  }
  if (!pt) {
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pt = {
      x: ((clientX - rect.left) / rect.width) * vbW,
      y: ((clientY - rect.top) / rect.height) * vbH,
    };
  }

  const col = Math.floor((pt.x - PAD) / CELL);
  const row = Math.floor((pt.y - PAD) / CELL);
  if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
  return { row, col };
};

export const GridBoard: React.FC<GridBoardProps> = ({
  grid,
  brush,
  interactive,
  showDimensions,
  showCellNumbers,
  hideAnswers,
  segments,
  segmentColor = '#0f172a',
  onPaintStart,
  onPaintCell,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragValueRef = useRef<CellValue | null>(null);
  const lastCellRef = useRef<string | null>(null);

  const rows = grid.length;
  const cols = grid[0]?.length ?? 0;
  const viewWidth = cols * CELL + PAD * 2;
  const viewHeight = rows * CELL + PAD * 2;

  const cellNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    let n = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] !== 0) {
          map.set(`${r},${c}`, n++);
        }
      }
    }
    return map;
  }, [grid, rows, cols]);

  const handleCellDown = (
    e: React.PointerEvent<SVGRectElement>,
    r: number,
    c: number
  ) => {
    if (!interactive) return;
    e.stopPropagation();
    const current = grid[r][c];
    const nextValue: CellValue = brush === 0 ? 0 : current === brush ? 0 : brush;

    onPaintStart();
    dragValueRef.current = nextValue;
    lastCellRef.current = `${r},${c}`;
    onPaintCell(r, c, nextValue);

    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events in tests without pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive || dragValueRef.current === null || !svgRef.current) return;
    const hit = readCellFromPointer(svgRef.current, e.clientX, e.clientY, rows, cols);
    if (!hit) return;
    const key = `${hit.row},${hit.col}`;
    if (key === lastCellRef.current) return;
    lastCellRef.current = key;
    onPaintCell(hit.row, hit.col, dragValueRef.current);
  };

  const handlePointerUp = () => {
    dragValueRef.current = null;
    lastCellRef.current = null;
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Area and perimeter grid"
      data-testid="area-perimeter-grid"
      className="w-full h-full touch-none select-none block"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Grid cells */}
      {grid.map((row, r) =>
        row.map((val, c) => {
          const x = PAD + c * CELL;
          const y = PAD + r * CELL;
          const fill =
            val === 1 ? '#10b981' : val === 2 ? '#6366f1' : 'transparent';
          const num = cellNumberMap.get(`${r},${c}`);

          return (
            <g key={`${r}-${c}`}>
              <rect
                x={x}
                y={y}
                width={CELL}
                height={CELL}
                data-testid={`grid-cell-${r}-${c}`}
                data-value={val}
                fill={fill}
                fillOpacity={val === 0 ? 1 : 0.78}
                className={
                  val === 0
                    ? 'fill-surface stroke-border hover:fill-surface-muted'
                    : 'stroke-white/60'
                }
                strokeWidth={1.25}
                style={{ cursor: interactive ? 'pointer' : 'default' }}
                onPointerDown={(e) => handleCellDown(e, r, c)}
              />
              {showCellNumbers && !hideAnswers && val !== 0 && num !== undefined && (
                <text
                  x={x + CELL / 2}
                  y={y + CELL / 2 + 1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="14"
                  fontWeight="900"
                  fill="#ffffff"
                  pointerEvents="none"
                >
                  {num}
                </text>
              )}
            </g>
          );
        })
      )}

      {/* Perimeter boundary highlight */}
      <g pointerEvents="none">
        {segments.map((seg, idx) => (
          <line
            key={`seg-${idx}`}
            x1={PAD + seg.x1 * CELL}
            y1={PAD + seg.y1 * CELL}
            x2={PAD + seg.x2 * CELL}
            y2={PAD + seg.y2 * CELL}
            stroke={segmentColor}
            strokeWidth={4.5}
            strokeLinecap="round"
          />
        ))}
      </g>

      {/* Straight-side dimension pills */}
      {showDimensions && !hideAnswers && (
        <g pointerEvents="none">
          {segments.map((seg, idx) => {
            const bx = PAD + seg.midX * CELL;
            const by = PAD + seg.midY * CELL;
            const offsetX = seg.side === 'left' ? -15 : seg.side === 'right' ? 15 : 0;
            const offsetY = seg.side === 'top' ? -15 : seg.side === 'bottom' ? 15 : 0;
            return (
              <g key={`dim-${idx}`} transform={`translate(${bx + offsetX}, ${by + offsetY})`}>
                <rect
                  x={-11}
                  y={-10}
                  width={22}
                  height={20}
                  rx={6}
                  className="fill-surface stroke-border"
                  strokeWidth={1.5}
                />
                <text
                  x={0}
                  y={0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="12"
                  fontWeight="900"
                  className="fill-text"
                >
                  {seg.length}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
};
