import React, { useMemo, useRef, useState } from 'react';
import { getSvgPoint } from '@utils';
import {
  GRID_COLS,
  GRID_ROWS,
  edgeKey,
  formatResistance,
  getResistorBands,
} from './solver';
import type {
  CircuitComponent,
  CircuitExplosion,
  CircuitSolution,
  EdgeOrientation,
  FlowDirection,
  PaletteTool,
  VisualStyle,
} from './types';

interface CircuitBoardProps {
  components: CircuitComponent[];
  solution: CircuitSolution;
  explosions: CircuitExplosion[];
  activeTool: PaletteTool;
  selectedId: string | null;
  visualStyle: VisualStyle;
  flowDirection: FlowDirection;
  showValues: boolean;
  showCurrentFlow: boolean;
  flowPhase: number;
  onEdgeAction: (col: number, row: number, orientation: EdgeOrientation) => void;
  onComponentClick: (comp: CircuitComponent) => void;
  onMoveComponent: (
    id: string,
    col: number,
    row: number,
    orientation: EdgeOrientation
  ) => void;
}

interface MovingState {
  comp: CircuitComponent;
  targetCol: number;
  targetRow: number;
  targetOrientation: EdgeOrientation;
}

const STEP = 104;
const OFFSET_X = 68;
const OFFSET_Y = 32;
const VIEW_W = OFFSET_X * 2 + (GRID_COLS - 1) * STEP;
const VIEW_H = OFFSET_Y * 2 + (GRID_ROWS - 1) * STEP;

const nodePos = (col: number, row: number) => ({
  x: OFFSET_X + col * STEP,
  y: OFFSET_Y + row * STEP,
});

const readNearestEdge = (
  svg: SVGSVGElement,
  clientX: number,
  clientY: number
): { col: number; row: number; orientation: EdgeOrientation } | null => {
  let pt: { x: number; y: number } | null = null;
  if (typeof svg.getScreenCTM === 'function' && typeof svg.createSVGPoint === 'function') {
    pt = getSvgPoint(svg, clientX, clientY);
  }
  if (!pt) {
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pt = {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  const gx = (pt.x - OFFSET_X) / STEP;
  const gy = (pt.y - OFFSET_Y) / STEP;

  let best: { col: number; row: number; orientation: EdgeOrientation; dist: number } | null =
    null;

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS - 1; c++) {
      const dist = Math.hypot(gx - (c + 0.5), gy - r);
      if (dist < 0.48 && (!best || dist < best.dist)) {
        best = { col: c, row: r, orientation: 'h', dist };
      }
    }
  }
  for (let r = 0; r < GRID_ROWS - 1; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const dist = Math.hypot(gx - c, gy - (r + 0.5));
      if (dist < 0.48 && (!best || dist < best.dist)) {
        best = { col: c, row: r, orientation: 'v', dist };
      }
    }
  }

  return best ? { col: best.col, row: best.row, orientation: best.orientation } : null;
};

const edgeMidpoint = (col: number, row: number, orientation: EdgeOrientation) => {
  const p1 = nodePos(col, row);
  const p2 = orientation === 'h' ? nodePos(col + 1, row) : nodePos(col, row + 1);
  return {
    mx: (p1.x + p2.x) / 2,
    my: (p1.y + p2.y) / 2,
    angle: orientation === 'h' ? 0 : 90,
  };
};

const getBulbFill = (brightness: number): string => {
  if (brightness >= 1.2) return '#ffffff';
  if (brightness >= 0.85) return '#fef08a';
  if (brightness >= 0.4) return '#fde047';
  return '#fb923c';
};

export const CircuitBoard: React.FC<CircuitBoardProps> = ({
  components,
  solution,
  explosions,
  activeTool,
  selectedId,
  visualStyle,
  flowDirection,
  showValues,
  showCurrentFlow,
  flowPhase,
  onEdgeAction,
  onComponentClick,
  onMoveComponent,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const lastEdgeRef = useRef<string | null>(null);
  const [moving, setMoving] = useState<MovingState | null>(null);

  const usedNodes = useMemo(() => {
    const counts = new Map<string, number>();
    const inc = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
    for (const c of components) {
      inc(`${c.col},${c.row}`);
      inc(c.orientation === 'h' ? `${c.col + 1},${c.row}` : `${c.col},${c.row + 1}`);
    }
    return counts;
  }, [components]);

  const edgeSlots = useMemo(() => {
    const slots: Array<{ col: number; row: number; orientation: EdgeOrientation }> = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS - 1; c++) {
        slots.push({ col: c, row: r, orientation: 'h' });
      }
    }
    for (let r = 0; r < GRID_ROWS - 1; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        slots.push({ col: c, row: r, orientation: 'v' });
      }
    }
    return slots;
  }, []);

  const handleEdgePointerDown = (
    e: React.PointerEvent<SVGLineElement>,
    col: number,
    row: number,
    orientation: EdgeOrientation
  ) => {
    e.stopPropagation();
    const key = edgeKey(col, row, orientation);
    if (activeTool === 'wire' || activeTool === 'erase') {
      draggingRef.current = true;
      lastEdgeRef.current = key;
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events in tests may not support capture
      }
    }
    onEdgeAction(col, row, orientation);
  };

  const handleStartMove = (
    e: React.PointerEvent<SVGElement>,
    comp: CircuitComponent
  ) => {
    e.stopPropagation();
    if (activeTool === 'erase') {
      onEdgeAction(comp.col, comp.row, comp.orientation);
      return;
    }
    // Clicking a wire with a placement tool replaces the wire directly
    if (comp.kind === 'wire' && activeTool !== 'select') {
      onEdgeAction(comp.col, comp.row, comp.orientation);
      return;
    }
    setMoving({
      comp,
      targetCol: comp.col,
      targetRow: comp.row,
      targetOrientation: comp.orientation,
    });
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events in tests may not support capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    if (moving) {
      const hit = readNearestEdge(svgRef.current, e.clientX, e.clientY);
      if (!hit) return;
      if (
        hit.col !== moving.targetCol ||
        hit.row !== moving.targetRow ||
        hit.orientation !== moving.targetOrientation
      ) {
        setMoving((prev) =>
          prev
            ? {
                ...prev,
                targetCol: hit.col,
                targetRow: hit.row,
                targetOrientation: hit.orientation,
              }
            : null
        );
      }
      return;
    }

    if (!draggingRef.current) return;
    if (activeTool !== 'wire' && activeTool !== 'erase') return;
    const hit = readNearestEdge(svgRef.current, e.clientX, e.clientY);
    if (!hit) return;
    const key = edgeKey(hit.col, hit.row, hit.orientation);
    if (key === lastEdgeRef.current) return;
    lastEdgeRef.current = key;
    onEdgeAction(hit.col, hit.row, hit.orientation);
  };

  const handlePointerUp = () => {
    if (moving) {
      if (
        moving.targetCol !== moving.comp.col ||
        moving.targetRow !== moving.comp.row ||
        moving.targetOrientation !== moving.comp.orientation
      ) {
        onMoveComponent(
          moving.comp.id,
          moving.targetCol,
          moving.targetRow,
          moving.targetOrientation
        );
      }
      setMoving(null);
    }
    draggingRef.current = false;
    lastEdgeRef.current = null;
  };

  const half = STEP / 2;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Circuit builder board"
      data-testid="circuit-board"
      className="w-full h-full touch-none select-none block"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Subtle background grid guide slots */}
      <g>
        {edgeSlots.map(({ col, row, orientation }) => {
          const p1 = nodePos(col, row);
          const p2 =
            orientation === 'h' ? nodePos(col + 1, row) : nodePos(col, row + 1);
          return (
            <g key={edgeKey(col, row, orientation)}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                className="stroke-border"
                strokeWidth={2}
                strokeDasharray="4 6"
                opacity={0.55}
                pointerEvents="none"
              />
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                data-testid={`edge-${orientation}-${col}-${row}`}
                stroke="transparent"
                strokeWidth={40}
                className="cursor-pointer"
                onPointerDown={(e) => handleEdgePointerDown(e, col, row, orientation)}
              />
            </g>
          );
        })}
      </g>

      {/* Always-visible pegboard dots (rendered underneath leads + also re-accented on top for connected nodes) */}
      <g pointerEvents="none" data-testid="pegboard-dots">
        {Array.from({ length: GRID_ROWS }).map((_, r) =>
          Array.from({ length: GRID_COLS }).map((__, c) => {
            const p = nodePos(c, r);
            return (
              <circle
                key={`peg-${c}-${r}`}
                cx={p.x}
                cy={p.y}
                r={4.5}
                className="fill-text-muted/45 stroke-border"
                strokeWidth={1.2}
              />
            );
          })
        )}
      </g>

      {/* Origin ghost + target preview when dragging a component */}
      {moving && (() => {
        const origin = edgeMidpoint(moving.comp.col, moving.comp.row, moving.comp.orientation);
        const dest = edgeMidpoint(moving.targetCol, moving.targetRow, moving.targetOrientation);
        return (
          <g pointerEvents="none" data-testid="move-ghosts">
            {/* Origin shadow showing where the component came from */}
            <g
              transform={`translate(${origin.mx}, ${origin.my}) rotate(${origin.angle})`}
              data-testid="move-origin-ghost"
            >
              <line x1={-half + 4} y1={0} x2={half - 4} y2={0} stroke="#64748b" strokeWidth={5} strokeDasharray="5 4" opacity={0.35} />
              <rect
                x={-28}
                y={-22}
                width={56}
                height={44}
                rx={12}
                fill="#64748b"
                fillOpacity={0.18}
                stroke="#64748b"
                strokeWidth={2}
                strokeDasharray="5 4"
              />
            </g>

            {/* Target slot preview */}
            <g
              transform={`translate(${dest.mx}, ${dest.my}) rotate(${dest.angle})`}
              data-testid="move-target-ghost"
            >
              <rect
                x={-half + 6}
                y={-28}
                width={STEP - 12}
                height={56}
                rx={14}
                fill="#0ea5e9"
                fillOpacity={0.14}
                stroke="#0ea5e9"
                strokeWidth={2.5}
                strokeDasharray="6 4"
              />
            </g>
          </g>
        );
      })()}

      {/* Placed Components */}
      {components.map((comp) => {
        const { mx, my, angle } = edgeMidpoint(comp.col, comp.row, comp.orientation);
        const sol = solution.byId[comp.id];
        const currentA = sol?.currentA ?? 0;
        const absI = Math.abs(currentA);
        const absV = Math.abs(sol?.voltageDropV ?? 0);
        const isSelected = comp.id === selectedId;
        const isMovingThis = moving?.comp.id === comp.id;
        const isFlowing = absI >= 0.02;
        const dirSign = (currentA >= 0 ? 1 : -1) * (flowDirection === 'conventional' ? 1 : -1);
        const dashOffset = -flowPhase * dirSign * Math.min(4.5, Math.max(0.6, absI * 3.5)) * 28;
        const wireStroke = sol?.isShorted ? '#ef4444' : isFlowing ? '#f59e0b' : '#475569';
        const brightness = sol?.brightness ?? 0;
        const showLabel =
          (showValues ||
            comp.kind === 'ammeter' ||
            comp.kind === 'voltmeter' ||
            comp.kind === 'resistor' ||
            comp.isBurnedOut) &&
          comp.kind !== 'wire' &&
          comp.kind !== 'switch';

        const motorSpinDeg =
          comp.kind === 'motor' && sol?.isActive
            ? flowPhase * currentA * 420
            : 0;

        return (
          <g
            key={comp.id}
            data-testid={`comp-${comp.id}`}
            data-kind={comp.kind}
            data-active={sol?.isActive ? 'true' : 'false'}
            data-reversed={comp.reversed ? 'true' : 'false'}
            data-burned={comp.isBurnedOut ? 'true' : 'false'}
            transform={`translate(${mx}, ${my}) rotate(${angle})`}
            opacity={isMovingThis ? 0.35 : 1}
          >
            {/* Outer grab halo (move cursor) -> drag to reposition component */}
            <rect
              x={-half + 8}
              y={-34}
              width={STEP - 16}
              height={68}
              rx={16}
              fill="transparent"
              data-testid={`move-handle-${comp.id}`}
              className={
                activeTool === 'erase' || (comp.kind === 'wire' && activeTool !== 'select')
                  ? 'cursor-pointer'
                  : 'cursor-move'
              }
              onPointerDown={(e) => handleStartMove(e, comp)}
            />

            {/* Selection highlight ring */}
            {isSelected && (
              <rect
                x={-half + 6}
                y={-28}
                width={STEP - 12}
                height={56}
                rx={12}
                fill="none"
                stroke="#0ea5e9"
                strokeWidth={2.5}
                strokeDasharray="5 4"
                pointerEvents="none"
              />
            )}

            {/* Base conductor leads */}
            <line
              x1={-half}
              y1={0}
              x2={half}
              y2={0}
              stroke={wireStroke}
              strokeWidth={comp.kind === 'wire' ? 6 : 5}
              strokeLinecap="round"
              pointerEvents="none"
            />

            {/* Animated charge flow dots along active leads */}
            {showCurrentFlow && isFlowing && (
              <line
                x1={-half + 4}
                y1={0}
                x2={half - 4}
                y2={0}
                stroke={flowDirection === 'conventional' ? '#fef08a' : '#38bdf8'}
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray="2 16"
                strokeDashoffset={dashOffset}
                pointerEvents="none"
              />
            )}

            {/* Visual symbol group */}
            <g pointerEvents="none">
              {/* BATTERY */}
              {comp.kind === 'battery' && (
                <g transform={comp.reversed ? 'scale(-1, 1)' : undefined}>
                  {visualStyle === 'schematic' ? (
                    <g>
                      <rect x={-14} y={-20} width={28} height={40} className="fill-background" />
                      <line x1={-6} y1={-12} x2={-6} y2={12} className="stroke-text" strokeWidth={4} />
                      <line x1={6} y1={-22} x2={6} y2={22} className="stroke-text" strokeWidth={3} />
                      <text x={15} y={-12} fontSize="12" fontWeight="900" fill="#ef4444">+</text>
                    </g>
                  ) : (
                    <g>
                      <rect
                        x={-28}
                        y={-15}
                        width={52}
                        height={30}
                        rx={6}
                        fill="#1e293b"
                        stroke={sol?.isShorted ? '#ef4444' : '#0f172a'}
                        strokeWidth={2}
                      />
                      <rect x={6} y={-15} width={18} height={30} rx={4} fill="#dc2626" />
                      <rect x={24} y={-7} width={6} height={14} rx={2} fill="#94a3b8" />
                      <text x={15} y={1} textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="900" fill="#ffffff">+</text>
                      <text x={-16} y={1} textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="900" fill="#94a3b8">−</text>
                    </g>
                  )}
                </g>
              )}

              {/* BULB */}
              {comp.kind === 'bulb' && (
                <g>
                  {sol?.isActive && !comp.isBurnedOut && (
                    <>
                      <circle
                        cx={0}
                        cy={0}
                        r={22 + Math.min(1.5, brightness) * 20}
                        fill={brightness >= 1.1 ? '#fef9c3' : '#fde047'}
                        fillOpacity={Math.min(0.7, 0.14 + brightness * 0.36)}
                      />
                      {visualStyle === 'illustrated' &&
                        [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                          <line
                            key={deg}
                            x1={0}
                            y1={-24}
                            x2={0}
                            y2={-27 - brightness * 13}
                            stroke={brightness >= 1.1 ? '#facc15' : '#f59e0b'}
                            strokeWidth={2.5 + Math.min(2, brightness * 1.2)}
                            strokeLinecap="round"
                            transform={`rotate(${deg})`}
                            opacity={Math.min(1, 0.3 + brightness * 0.65)}
                          />
                        ))}
                    </>
                  )}
                  <circle
                    cx={0}
                    cy={0}
                    r={19}
                    fill={
                      comp.isBurnedOut
                        ? '#334155'
                        : sol?.isActive
                        ? getBulbFill(brightness)
                        : '#e2e8f0'
                    }
                    fillOpacity={
                      comp.isBurnedOut
                        ? 0.9
                        : sol?.isActive
                        ? Math.min(1, 0.45 + brightness * 0.5)
                        : 1
                    }
                    stroke={
                      comp.isBurnedOut
                        ? '#ef4444'
                        : sol?.isActive
                        ? '#d97706'
                        : '#475569'
                    }
                    strokeWidth={2.5}
                  />
                  {comp.isBurnedOut ? (
                    <g stroke="#f87171" strokeWidth={2.5} strokeLinecap="round">
                      <line x1={-9} y1={3} x2={-3} y2={-6} />
                      <line x1={3} y1={-6} x2={9} y2={3} />
                    </g>
                  ) : visualStyle === 'schematic' ? (
                    <g stroke="#334155" strokeWidth={2.5} strokeLinecap="round">
                      <line x1={-12} y1={-12} x2={12} y2={12} />
                      <line x1={12} y1={-12} x2={-12} y2={12} />
                    </g>
                  ) : (
                    <path
                      d="M -9 4 L -5 -6 L 0 2 L 5 -6 L 9 4"
                      fill="none"
                      stroke={sol?.isActive ? '#d97706' : '#64748b'}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              )}

              {/* LED (polarity-aware diode) */}
              {comp.kind === 'led' && (
                <g transform={comp.reversed ? 'scale(-1, 1)' : undefined}>
                  {sol?.isActive && !comp.isBurnedOut && (
                    <circle
                      cx={0}
                      cy={0}
                      r={24 + Math.min(1.5, brightness) * 14}
                      fill="#22c55e"
                      fillOpacity={Math.min(0.55, 0.16 + brightness * 0.25)}
                    />
                  )}
                  <circle
                    cx={0}
                    cy={0}
                    r={18}
                    fill={
                      comp.isBurnedOut
                        ? '#334155'
                        : sol?.isActive
                        ? '#4ade80'
                        : '#dcfce7'
                    }
                    stroke={comp.isBurnedOut ? '#ef4444' : '#15803d'}
                    strokeWidth={2.2}
                  />
                  {/* Diode triangle + cathode bar */}
                  <polygon
                    points="-8,-8 -8,8 6,0"
                    fill={comp.isBurnedOut ? '#94a3b8' : sol?.isActive ? '#ffffff' : '#16a34a'}
                  />
                  <line
                    x1={7}
                    y1={-9}
                    x2={7}
                    y2={9}
                    stroke={comp.isBurnedOut ? '#f87171' : '#15803d'}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  {sol?.isActive && !comp.isBurnedOut && (
                    <g stroke="#22c55e" strokeWidth={2} strokeLinecap="round">
                      <line x1={-2} y1={-20} x2={4} y2={-28} />
                      <line x1={6} y1={-19} x2={12} y2={-26} />
                    </g>
                  )}
                </g>
              )}

              {/* MOTOR */}
              {comp.kind === 'motor' && (
                <g>
                  <circle
                    cx={0}
                    cy={0}
                    r={20}
                    fill={sol?.isActive ? '#dbeafe' : '#e2e8f0'}
                    stroke={sol?.isActive ? '#2563eb' : '#475569'}
                    strokeWidth={2.5}
                  />
                  <g transform={`rotate(${motorSpinDeg})`}>
                    <line x1={-12} y1={0} x2={12} y2={0} stroke="#3b82f6" strokeWidth={3} strokeLinecap="round" />
                    <line x1={0} y1={-12} x2={0} y2={12} stroke="#3b82f6" strokeWidth={3} strokeLinecap="round" />
                  </g>
                  <circle cx={0} cy={0} r={8} className="fill-surface" stroke="#2563eb" strokeWidth={1.5} />
                  <text
                    x={0}
                    y={0.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="900"
                    fill="#1d4ed8"
                    transform={`rotate(${-angle})`}
                  >
                    M
                  </text>
                </g>
              )}

              {/* SWITCH */}
              {comp.kind === 'switch' && (
                <g>
                  <line x1={-20} y1={0} x2={20} y2={0} className="stroke-background" strokeWidth={10} />
                  <line
                    x1={-18}
                    y1={0}
                    x2={comp.isClosed ? 18 : 12}
                    y2={comp.isClosed ? 0 : -20}
                    stroke={comp.isClosed ? '#10b981' : '#e11d48'}
                    strokeWidth={5}
                    strokeLinecap="round"
                  />
                  <circle cx={-18} cy={0} r={5} className="fill-surface stroke-text" strokeWidth={2.5} />
                  <circle cx={18} cy={0} r={5} className="fill-surface stroke-text" strokeWidth={2.5} />
                </g>
              )}

              {/* BUZZER */}
              {comp.kind === 'buzzer' && (
                <g>
                  {sol?.isActive && (
                    <>
                      <circle cx={0} cy={0} r={26} fill="none" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="4 4" opacity={0.75} />
                      <circle cx={0} cy={0} r={34} fill="none" stroke="#8b5cf6" strokeWidth={1.5} strokeDasharray="3 5" opacity={0.45} />
                    </>
                  )}
                  <circle
                    cx={0}
                    cy={0}
                    r={18}
                    fill={sol?.isActive ? '#ddd6fe' : '#e2e8f0'}
                    stroke={sol?.isActive ? '#7c3aed' : '#475569'}
                    strokeWidth={2.5}
                  />
                  <circle cx={0} cy={0} r={6} fill={sol?.isActive ? '#7c3aed' : '#64748b'} />
                </g>
              )}

              {/* RESISTOR (IEC 4-band color code) */}
              {comp.kind === 'resistor' && (
                <g transform={comp.reversed ? 'scale(-1, 1)' : undefined}>
                  {visualStyle === 'schematic' ? (
                    <g>
                      <rect x={-24} y={-12} width={48} height={24} className="fill-background" />
                      <path
                        d="M -26 0 L -20 -11 L -12 11 L -4 -11 L 4 11 L 12 -11 L 20 11 L 26 0"
                        fill="none"
                        className="stroke-text"
                        strokeWidth={3}
                        strokeLinejoin="round"
                      />
                    </g>
                  ) : (
                    (() => {
                      const bands = getResistorBands(comp.resistance ?? 10);
                      return (
                        <g data-testid={`resistor-bands-${comp.id}`}>
                          <rect x={-26} y={-11} width={52} height={22} rx={6} fill="#f5deb3" stroke="#78350f" strokeWidth={2} />
                          <rect x={-19} y={-10} width={5} height={20} fill={bands[0]} stroke="#0f172a" strokeWidth={0.4} />
                          <rect x={-11} y={-10} width={5} height={20} fill={bands[1]} stroke="#0f172a" strokeWidth={0.4} />
                          <rect x={-3} y={-10} width={5} height={20} fill={bands[2]} stroke="#0f172a" strokeWidth={0.4} />
                          <rect x={11} y={-10} width={5} height={20} fill={bands[3]} stroke="#78350f" strokeWidth={0.4} />
                        </g>
                      );
                    })()
                  )}
                </g>
              )}

              {/* AMMETER */}
              {comp.kind === 'ammeter' && (
                <g>
                  <circle cx={0} cy={0} r={22} className="fill-surface" stroke="#0284c7" strokeWidth={3} />
                  <text
                    x={0}
                    y={-4}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="900"
                    fill="#0284c7"
                    transform={`rotate(${-angle})`}
                  >
                    A
                  </text>
                  <text
                    x={0}
                    y={8}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="900"
                    className="fill-text"
                    transform={`rotate(${-angle})`}
                  >
                    {absI.toFixed(2)}
                  </text>
                </g>
              )}

              {/* VOLTMETER */}
              {comp.kind === 'voltmeter' && (
                <g>
                  <circle cx={0} cy={0} r={22} className="fill-surface" stroke="#9333ea" strokeWidth={3} />
                  <text
                    x={0}
                    y={-4}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="900"
                    fill="#9333ea"
                    transform={`rotate(${-angle})`}
                  >
                    V
                  </text>
                  <text
                    x={0}
                    y={8}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="10"
                    fontWeight="900"
                    className="fill-text"
                    transform={`rotate(${-angle})`}
                  >
                    {absV.toFixed(1)}
                  </text>
                </g>
              )}

              {/* FUSE */}
              {comp.kind === 'fuse' && (
                <g>
                  <rect
                    x={-24}
                    y={-11}
                    width={48}
                    height={22}
                    rx={6}
                    fill={comp.isBlown ? '#fecdd3' : '#f1f5f9'}
                    stroke={comp.isBlown ? '#e11d48' : '#475569'}
                    strokeWidth={2}
                  />
                  <rect x={-24} y={-11} width={8} height={22} rx={2} fill="#94a3b8" />
                  <rect x={16} y={-11} width={8} height={22} rx={2} fill="#94a3b8" />
                  {comp.isBlown ? (
                    <g stroke="#e11d48" strokeWidth={2.5} strokeLinecap="round">
                      <line x1={-12} y1={0} x2={-4} y2={-6} />
                      <line x1={4} y1={6} x2={12} y2={0} />
                    </g>
                  ) : (
                    <path
                      d="M -16 0 C -8 -8, 8 8, 16 0"
                      fill="none"
                      stroke={isFlowing ? '#f59e0b' : '#334155'}
                      strokeWidth={2.2}
                    />
                  )}
                </g>
              )}
            </g>

            {/* Inner object hitbox: click toggles switch / replaces dead part / flips orientation by default */}
            <rect
              x={-26}
              y={-20}
              width={52}
              height={40}
              rx={10}
              fill="transparent"
              data-testid={`flip-hit-${comp.id}`}
              className="cursor-pointer"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (
                  activeTool === 'erase' ||
                  (comp.kind === 'wire' && activeTool !== 'select')
                ) {
                  onEdgeAction(comp.col, comp.row, comp.orientation);
                  return;
                }
                onComponentClick(comp);
              }}
            />

            {/* Component value tag (upright) */}
            {showLabel && comp.kind !== 'ammeter' && comp.kind !== 'voltmeter' && (
              <g
                transform={`translate(0, ${comp.orientation === 'h' ? 28 : -32}) rotate(${-angle})`}
                pointerEvents="none"
              >
                <rect
                  x={-26}
                  y={-9}
                  width={52}
                  height={18}
                  rx={6}
                  className="fill-surface stroke-border"
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10"
                  fontWeight="800"
                  className={comp.isBurnedOut ? 'fill-rose-500' : 'fill-text'}
                >
                  {comp.isBurnedOut
                    ? 'DEAD'
                    : comp.kind === 'battery'
                    ? `${comp.voltage ?? 6} V`
                    : comp.kind === 'fuse'
                    ? comp.isBlown
                      ? 'BLOWN'
                      : `${comp.fuseRatingA ?? 3} A`
                    : formatResistance(comp.resistance ?? 12)}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Connected Grid Junction Nodes (always rendered above leads) */}
      <g pointerEvents="none">
        {Array.from({ length: GRID_ROWS }).map((_, r) =>
          Array.from({ length: GRID_COLS }).map((__, c) => {
            const p = nodePos(c, r);
            const degree = usedNodes.get(`${c},${r}`) ?? 0;
            if (degree === 0) return null;
            return (
              <circle
                key={`n-${c}-${r}`}
                cx={p.x}
                cy={p.y}
                r={6}
                className="fill-text stroke-surface"
                strokeWidth={1.8}
              />
            );
          })
        )}
      </g>

      {/* Animated explosions when a bulb/LED burns out or a fuse blows */}
      {explosions.length > 0 && (
        <g pointerEvents="none" data-testid="circuit-explosions">
          {explosions.map((exp) => {
            const { mx, my } = edgeMidpoint(exp.col, exp.row, exp.orientation);
            const t = Math.min(1, exp.age / 0.8);
            const fade = Math.max(0, 1 - t);
            const burstR = 14 + t * 44;
            const starPts = Array.from({ length: 16 }, (_, i) => {
              const r = i % 2 === 0 ? burstR : burstR * 0.45;
              const a = (i / 16) * Math.PI * 2;
              return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
            }).join(' ');
            return (
              <g key={exp.id} transform={`translate(${mx}, ${my})`}>
                {/* Shockwave ring */}
                <circle cx={0} cy={0} r={10 + t * 52} fill="none" stroke="#ef4444" strokeWidth={3.5 * fade} opacity={fade} />
                {/* Starburst flash */}
                <polygon points={starPts} fill={t < 0.35 ? '#fef08a' : '#f97316'} stroke="#dc2626" strokeWidth={1.5} opacity={Math.max(0, 1 - t * 1.25)} />
                {/* Radiating spark streaks */}
                {Array.from({ length: 8 }).map((_, i) => {
                  const a = (i / 8) * Math.PI * 2 + 0.25;
                  const r1 = 10 + t * 24;
                  const r2 = 20 + t * 54;
                  return (
                    <line
                      key={i}
                      x1={Math.cos(a) * r1}
                      y1={Math.sin(a) * r1}
                      x2={Math.cos(a) * r2}
                      y2={Math.sin(a) * r2}
                      stroke="#fbbf24"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      opacity={fade}
                    />
                  );
                })}
                {/* Rising smoke puffs */}
                <circle cx={-10 * t} cy={-16 * t} r={8 + t * 14} fill="#64748b" opacity={fade * 0.42} />
                <circle cx={12 * t} cy={-20 * t} r={7 + t * 12} fill="#475569" opacity={fade * 0.38} />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
};
