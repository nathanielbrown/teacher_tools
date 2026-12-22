import React from 'react';
import type { CircuitNode, GateKind, GateStyle } from './types';
import { getInputPinCount, getNodeSize, hasOutputPin } from './simulation';

export interface ActivePinRef {
  nodeId: string;
  kind: 'input' | 'output';
  pinIndex: number;
}

interface GateSymbolProps {
  node: CircuitNode;
  value: boolean;
  inputValues: boolean[];
  gateStyle: GateStyle;
  isSelected: boolean;
  showPinValues: boolean;
  activePin: ActivePinRef | null;
  onNodePointerDown: (e: React.PointerEvent<SVGGElement>, node: CircuitNode) => void;
  onInputToggleKeyDown: (e: React.KeyboardEvent<SVGGElement>, node: CircuitNode) => void;
  onPinPointerDown: (
    e: React.PointerEvent<SVGGElement>,
    nodeId: string,
    kind: 'input' | 'output',
    pinIndex: number
  ) => void;
  onPinClick: (
    e: React.MouseEvent<SVGGElement>,
    nodeId: string,
    kind: 'input' | 'output',
    pinIndex: number
  ) => void;
}

const GATE_ACCENTS: Record<GateKind, string> = {
  INPUT: '#10b981',
  OUTPUT: '#f59e0b',
  AND: '#3b82f6',
  OR: '#8b5cf6',
  NOT: '#ef4444',
  NAND: '#0ea5e9',
  NOR: '#a855f7',
  XOR: '#f97316',
  XNOR: '#ec4899',
};

const SIGNAL_ON_COLOR = '#10b981';
const OUTPUT_ON_COLOR = '#f59e0b';

const renderAnsiShape = (
  kind: GateKind,
  width: number,
  height: number,
  accent: string,
  isOn: boolean,
  compact = false
) => {
  const hw = width / 2;
  const hh = height / 2;
  const fill = compact ? 'none' : isOn ? 'rgba(16, 185, 129, 0.16)' : 'var(--color-surface)';
  const stroke = compact ? 'currentColor' : isOn ? SIGNAL_ON_COLOR : accent;
  const strokeWidth = compact ? 2 : 2.5;
  const yPad = compact ? 1.5 : 3;
  const bubbleR = compact ? 3 : 5;
  const hasBubble = kind === 'NOT' || kind === 'NAND' || kind === 'NOR' || kind === 'XNOR';
  const outputGap = compact ? 0 : hasBubble ? 13 : 9;
  const bubbleRight = hw - outputGap;
  const bodyRight = hasBubble ? bubbleRight - bubbleR * 2 : bubbleRight;
  const outputLead = !compact ? (
    <line
      x1={bubbleRight}
      y1={0}
      x2={hw}
      y2={0}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  ) : null;

  if (kind === 'NOT') {
    return (
      <g>
        {outputLead}
        <path
          d={`M ${-hw} ${-hh + yPad} L ${bodyRight} 0 L ${-hw} ${hh - yPad} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        <circle
          cx={bodyRight + bubbleR}
          cy={0}
          r={bubbleR}
          fill={compact ? 'var(--color-surface)' : fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      </g>
    );
  }

  if (kind === 'AND' || kind === 'NAND') {
    const arcRx = compact ? 13 : 27;
    const curveStart = Math.max(-hw + (compact ? 4 : 10), bodyRight - arcRx);
    return (
      <g>
        {outputLead}
        <path
          d={`M ${-hw} ${-hh + yPad} L ${curveStart} ${-hh + yPad} A ${bodyRight - curveStart} ${hh - yPad} 0 0 1 ${curveStart} ${hh - yPad} L ${-hw} ${hh - yPad} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        {hasBubble && (
          <circle
            cx={bodyRight + bubbleR}
            cy={0}
            r={bubbleR}
            fill={compact ? 'var(--color-surface)' : fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
        )}
      </g>
    );
  }

  // OR, NOR, XOR, XNOR
  const isXor = kind === 'XOR' || kind === 'XNOR';
  const xorGap = compact ? 4 : 8;
  const xorCtrl = compact ? 5 : 11;
  const backCtrl = compact ? 6 : 14;
  const leftX = isXor ? -hw + xorGap : -hw;
  const span = bodyRight - leftX;
  const curveCtrl = span * 0.38;
  return (
    <g>
      {!compact && (
        <g stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round">
          <line x1={-hw} y1={-14} x2={leftX + 12} y2={-14} />
          <line x1={-hw} y1={14} x2={leftX + 12} y2={14} />
        </g>
      )}
      {outputLead}
      {isXor && (
        <path
          d={`M ${-hw - 1} ${-hh + yPad + 1} Q ${-hw + xorCtrl} 0 ${-hw - 1} ${hh - yPad - 1}`}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
      )}
      <path
        d={`M ${leftX} ${-hh + yPad} Q ${leftX + curveCtrl} ${-hh + yPad} ${bodyRight} 0 Q ${leftX + curveCtrl} ${hh - yPad} ${leftX} ${hh - yPad} Q ${leftX + backCtrl} 0 ${leftX} ${-hh + yPad} Z`}
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {hasBubble && (
        <circle
          cx={bodyRight + bubbleR}
          cy={0}
          r={bubbleR}
          fill={compact ? 'var(--color-surface)' : fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}
    </g>
  );
};

export const PaletteGateIcon: React.FC<{ kind: GateKind }> = ({ kind }) => {
  if (kind === 'INPUT') {
    return (
      <svg
        viewBox="-32 -18 64 36"
        className="w-10 h-6 block"
        aria-hidden="true"
      >
        <rect
          x={-24}
          y={-11}
          width={22}
          height={22}
          rx={6}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        />
        <text
          x={-13}
          y={4}
          textAnchor="middle"
          fontSize={10}
          fontWeight={900}
          fill="currentColor"
        >
          1
        </text>
        <line x1={-2} y1={0} x2={18} y2={0} stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        <circle cx={21} cy={0} r={3.5} fill="var(--color-surface)" stroke="currentColor" strokeWidth={2} />
      </svg>
    );
  }

  if (kind === 'OUTPUT') {
    return (
      <svg
        viewBox="-32 -18 64 36"
        className="w-10 h-6 block"
        aria-hidden="true"
      >
        <line x1={-22} y1={0} x2={-8} y2={0} stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        <circle cx={-23} cy={0} r={3.5} fill="var(--color-surface)" stroke="currentColor" strokeWidth={2} />
        <circle cx={4} cy={-2} r={9} fill="none" stroke="currentColor" strokeWidth={2} />
        <rect x={0} y={7} width={8} height={4.5} rx={1.5} fill="currentColor" />
        <g stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
          <line x1={4} y1={-15} x2={4} y2={-13} />
          <line x1={-6} y1={-10} x2={-4.5} y2={-8.5} />
          <line x1={14} y1={-10} x2={12.5} y2={-8.5} />
        </g>
      </svg>
    );
  }

  const isSingleInput = kind === 'NOT';
  return (
    <svg
      viewBox="-32 -18 64 36"
      className="w-10 h-6 block"
      aria-hidden="true"
    >
      {isSingleInput ? (
        <line x1={-30} y1={0} x2={-18} y2={0} stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      ) : (
        <g stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <line x1={-30} y1={-6.5} x2={-16} y2={-6.5} />
          <line x1={-30} y1={6.5} x2={-16} y2={6.5} />
        </g>
      )}
      <line x1={18} y1={0} x2={30} y2={0} stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      {renderAnsiShape(kind, 36, 26, 'currentColor', false, true)}
    </svg>
  );
};

export const GateSymbol: React.FC<GateSymbolProps> = ({
  node,
  value,
  inputValues,
  gateStyle,
  isSelected,
  showPinValues,
  activePin,
  onNodePointerDown,
  onInputToggleKeyDown,
  onPinPointerDown,
  onPinClick,
}) => {
  const { width, height } = getNodeSize(node.kind);
  const hw = width / 2;
  const hh = height / 2;
  const accent = GATE_ACCENTS[node.kind];
  const pinCount = getInputPinCount(node.kind);
  const showOutPin = hasOutputPin(node.kind);

  const isOutputPinActive =
    activePin?.nodeId === node.id && activePin.kind === 'output' && activePin.pinIndex === 0;

  return (
    <g
      transform={`translate(${node.x}, ${node.y})`}
      data-node-id={node.id}
      className="select-none"
    >
      {/* Selection outline */}
      {isSelected && (
        <rect
          x={-hw - 7}
          y={-hh - 7}
          width={width + 14}
          height={height + 14}
          rx={16}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={2.5}
          strokeDasharray="6 4"
        />
      )}

      {/* Node body */}
      <g
        role={node.kind === 'INPUT' ? 'button' : undefined}
        tabIndex={node.kind === 'INPUT' ? 0 : undefined}
        aria-label={
          node.kind === 'INPUT'
            ? `Input ${node.label} ${value ? 'ON' : 'OFF'}`
            : node.kind === 'OUTPUT'
              ? `Output ${node.label} ${value ? 'ON' : 'OFF'}`
              : `${node.kind} gate`
        }
        onPointerDown={(e) => onNodePointerDown(e, node)}
        onKeyDown={node.kind === 'INPUT' ? (e) => onInputToggleKeyDown(e, node) : undefined}
        className={
          node.kind === 'INPUT'
            ? 'cursor-pointer focus:outline-none'
            : node.locked
              ? 'cursor-default'
              : 'cursor-grab active:cursor-grabbing'
        }
      >
        {node.kind === 'INPUT' && (
          <g>
            <rect
              x={-hw}
              y={-hh}
              width={width}
              height={height}
              rx={14}
              fill={value ? 'rgba(16, 185, 129, 0.16)' : 'var(--color-surface)'}
              stroke={value ? SIGNAL_ON_COLOR : 'var(--color-neutral-300)'}
              strokeWidth={2.5}
            />
            <text
              x={-11}
              y={5}
              textAnchor="middle"
              fontSize={16}
              fontWeight={900}
              fill="var(--color-text)"
            >
              {node.label}
            </text>
            <rect
              x={8}
              y={-15}
              width={24}
              height={30}
              rx={8}
              fill={value ? SIGNAL_ON_COLOR : 'var(--color-neutral-200)'}
            />
            <text
              x={20}
              y={5}
              textAnchor="middle"
              fontSize={14}
              fontWeight={900}
              fill={value ? '#ffffff' : 'var(--color-neutral-700)'}
            >
              {value ? '1' : '0'}
            </text>
          </g>
        )}

        {node.kind === 'OUTPUT' && (
          <g>
            <rect
              x={-hw}
              y={-hh}
              width={width}
              height={height}
              rx={14}
              fill={value ? 'rgba(245, 158, 11, 0.18)' : 'var(--color-surface)'}
              stroke={value ? OUTPUT_ON_COLOR : 'var(--color-neutral-300)'}
              strokeWidth={2.5}
            />
            {/* Flat bulb icon */}
            <circle
              cx={0}
              cy={-4}
              r={12}
              fill={value ? OUTPUT_ON_COLOR : 'var(--color-neutral-200)'}
              stroke={value ? '#d97706' : 'var(--color-neutral-400)'}
              strokeWidth={2}
            />
            <rect
              x={-5}
              y={8}
              width={10}
              height={6}
              rx={2}
              fill="var(--color-neutral-500)"
            />
            {value && (
              <g stroke="#d97706" strokeWidth={2} strokeLinecap="round">
                <line x1={0} y1={-22} x2={0} y2={-19} />
                <line x1={-16} y1={-14} x2={-13.5} y2={-12} />
                <line x1={16} y1={-14} x2={13.5} y2={-12} />
                <line x1={-19} y1={-3} x2={-15.5} y2={-3} />
                <line x1={19} y1={-3} x2={15.5} y2={-3} />
              </g>
            )}
            <text
              x={0}
              y={22}
              textAnchor="middle"
              fontSize={9}
              fontWeight={900}
              letterSpacing="0.06em"
              fill={value ? '#b45309' : 'var(--color-neutral-500)'}
            >
              {node.label}
            </text>
          </g>
        )}

        {node.kind !== 'INPUT' && node.kind !== 'OUTPUT' && (
          <g>
            <title>{node.kind}</title>
            {gateStyle === 'symbols' ? (
              renderAnsiShape(node.kind, width, height, accent, value)
            ) : (
              <>
                <rect
                  x={-hw}
                  y={-hh}
                  width={width}
                  height={height}
                  rx={12}
                  fill={value ? 'rgba(16, 185, 129, 0.16)' : 'var(--color-surface)'}
                  stroke={value ? SIGNAL_ON_COLOR : accent}
                  strokeWidth={2.5}
                />
                <text
                  x={0}
                  y={5}
                  textAnchor="middle"
                  fontSize={node.kind.length >= 4 ? 12 : 13}
                  fontWeight={900}
                  letterSpacing="0.03em"
                  fill="var(--color-text)"
                >
                  {node.label}
                </text>
              </>
            )}
          </g>
        )}

        {/* Small lock dot for locked challenge IO nodes */}
        {node.locked && (
          <g transform={`translate(${hw - 10}, ${-hh + 10})`}>
            <circle r={6} fill="var(--color-neutral-200)" />
            <rect x={-2.5} y={-0.5} width={5} height={4} rx={1} fill="var(--color-neutral-600)" />
            <path
              d="M -1.5 -0.5 V -2 A 1.5 1.5 0 0 1 1.5 -2 V -0.5"
              fill="none"
              stroke="var(--color-neutral-600)"
              strokeWidth={1.1}
            />
          </g>
        )}
      </g>

      {/* Input pins */}
      {Array.from({ length: pinCount }, (_, pinIndex) => {
        const pinY = pinCount <= 1 ? 0 : pinIndex === 0 ? -14 : 14;
        const pinValue = Boolean(inputValues[pinIndex]);
        const isActive =
          activePin?.nodeId === node.id &&
          activePin.kind === 'input' &&
          activePin.pinIndex === pinIndex;

        return (
          <g
            key={`in-${pinIndex}`}
            transform={`translate(${-hw}, ${pinY})`}
            role="button"
            tabIndex={0}
            aria-label={`${node.label} input pin ${pinIndex + 1}`}
            data-pin-node={node.id}
            data-pin-kind="input"
            data-pin-index={pinIndex}
            className="cursor-crosshair"
            onPointerDown={(e) => onPinPointerDown(e, node.id, 'input', pinIndex)}
            onClick={(e) => onPinClick(e, node.id, 'input', pinIndex)}
          >
            {isActive && (
              <circle
                r={12}
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth={2.5}
              />
            )}
            <circle r={15} fill="transparent" />
            <circle
              r={6.5}
              fill={pinValue ? SIGNAL_ON_COLOR : 'var(--color-surface)'}
              stroke={isActive ? 'var(--color-primary)' : pinValue ? SIGNAL_ON_COLOR : 'var(--color-neutral-500)'}
              strokeWidth={2.5}
            />
            {showPinValues && (
              <text
                x={-11}
                y={pinCount <= 1 || pinIndex === 0 ? -10 : 17}
                textAnchor="end"
                fontSize={10}
                fontWeight={900}
                pointerEvents="none"
                fill={pinValue ? SIGNAL_ON_COLOR : 'var(--color-neutral-400)'}
              >
                {pinValue ? '1' : '0'}
              </text>
            )}
          </g>
        );
      })}

      {/* Output pin */}
      {showOutPin && (
        <g
          transform={`translate(${hw}, 0)`}
          role="button"
          tabIndex={0}
          aria-label={`${node.label} output pin`}
          data-pin-node={node.id}
          data-pin-kind="output"
          data-pin-index={0}
          className="cursor-crosshair"
          onPointerDown={(e) => onPinPointerDown(e, node.id, 'output', 0)}
          onClick={(e) => onPinClick(e, node.id, 'output', 0)}
        >
          {isOutputPinActive && (
            <circle
              r={12}
              fill="none"
              stroke="var(--color-primary)"
              strokeWidth={2.5}
            />
          )}
          <circle r={15} fill="transparent" />
          <circle
            r={6.5}
            fill={value ? SIGNAL_ON_COLOR : 'var(--color-surface)'}
            stroke={isOutputPinActive ? 'var(--color-primary)' : value ? SIGNAL_ON_COLOR : 'var(--color-neutral-500)'}
            strokeWidth={2.5}
          />
          {showPinValues && node.kind !== 'INPUT' && (
            <text
              x={11}
              y={-10}
              textAnchor="start"
              fontSize={10}
              fontWeight={900}
              pointerEvents="none"
              fill={value ? SIGNAL_ON_COLOR : 'var(--color-neutral-400)'}
            >
              {value ? '1' : '0'}
            </text>
          )}
        </g>
      )}
    </g>
  );
};
