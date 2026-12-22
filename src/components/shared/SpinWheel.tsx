import React from 'react';
import { motion, useAnimation } from 'framer-motion';
import { WHEEL_PALETTE } from '../../data/palettes';
import { computeSliceTextLayout } from './spinWheelLayout';

interface SpinWheelProps {
  items: Array<string | number>;
  colors?: readonly string[];
  rotation?: number;
  animateControls?: ReturnType<typeof useAnimation>;
  transition?: Record<string, unknown>;
  onClick?: () => void;
  sizeClassName?: string;
  pointerSize?: 'sm' | 'md';
  maxLabelChars?: number;
  centerHub?: React.ReactNode;
}

/**
 * Shared trigonometric SVG pie-slice wheel used by NamePicker, NumberSpinner, and CustomSpinner.
 */
export const SpinWheel: React.FC<SpinWheelProps> = ({
  items,
  colors = WHEEL_PALETTE,
  rotation = 0,
  animateControls,
  transition,
  onClick,
  sizeClassName = 'w-full aspect-square',
  pointerSize = 'md',
  maxLabelChars,
  centerHub,
}) => {
  const count = Math.max(1, items.length);
  const angle = 360 / count;

  return (
    <div
      className={`relative flex items-center justify-center ${sizeClassName} ${
        onClick ? 'cursor-pointer' : ''
      }`}
      onClick={onClick}
    >
      {/* Top Pointer */}
      <div
        className={`absolute ${
          pointerSize === 'sm' ? '-top-4' : '-top-6'
        } left-1/2 -translate-x-1/2 z-20 pointer-events-none`}
      >
        <div
          className={`${
            pointerSize === 'sm'
              ? 'border-l-[18px] border-r-[18px] border-t-[28px]'
              : 'border-l-[24px] border-r-[24px] border-t-[38px]'
          } w-0 h-0 border-l-transparent border-r-transparent border-t-slate-800`}
        />
      </div>

      <motion.div
        animate={animateControls ?? { rotate: rotation }}
        initial={{ rotate: rotation }}
        transition={transition}
        className="w-full h-full rounded-full overflow-hidden relative border-4 border-white"
      >
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          {items.map((item, i) => {
            const startAngle = i * angle;
            const endAngle = (i + 1) * angle;
            const x1 = 50 + 50 * Math.cos((startAngle * Math.PI) / 180);
            const y1 = 50 + 50 * Math.sin((startAngle * Math.PI) / 180);
            const x2 = 50 + 50 * Math.cos((endAngle * Math.PI) / 180);
            const y2 = 50 + 50 * Math.sin((endAngle * Math.PI) / 180);
            const largeArcFlag = angle > 180 ? 1 : 0;

            const pathData =
              count === 1
                ? 'M 50, 50 m -50, 0 a 50,50 0 1,0 100,0 a 50,50 0 1,0 -100,0'
                : `M 50 50 L ${x1} ${y1} A 50 50 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;

            const midAngle = startAngle + angle / 2;
            const { lines, fontSize, textX } = computeSliceTextLayout(
              String(item),
              count,
              maxLabelChars
            );

            return (
              <g key={i}>
                <path
                  d={pathData}
                  fill={colors[i % colors.length]}
                  stroke="white"
                  strokeWidth="0.5"
                />
                <text
                  x={textX}
                  y={50}
                  fill="white"
                  fontSize={fontSize}
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={count === 1 ? undefined : `rotate(${midAngle}, 50, 50)`}
                  className="select-none pointer-events-none"
                >
                  {lines.length === 1 ? (
                    lines[0]
                  ) : (
                    <>
                      <tspan x={textX} dy={-fontSize * 0.58}>
                        {lines[0]}
                      </tspan>
                      <tspan x={textX} dy={fontSize * 1.16}>
                        {lines[1]}
                      </tspan>
                    </>
                  )}
                </text>
              </g>
            );
          })}
        </svg>
      </motion.div>

      {centerHub && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          {centerHub}
        </div>
      )}
    </div>
  );
};
