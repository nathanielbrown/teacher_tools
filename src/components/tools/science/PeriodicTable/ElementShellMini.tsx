import React from 'react';

interface ElementShellMiniProps {
  symbol: string;
  shells: number[];
  color: string;
  className?: string;
}

const SIZE = 120;
const C = SIZE / 2;

export const ElementShellMini: React.FC<ElementShellMiniProps> = ({
  symbol,
  shells,
  color,
  className = 'w-24 h-24',
}) => {
  const count = Math.max(1, shells.length);
  const minR = 20;
  const maxR = 54;
  const step = count > 1 ? (maxR - minR) / (count - 1) : 0;

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={`${symbol} electron shells`}
      className={`${className} shrink-0 select-none`}
    >
      {shells.map((eCount, sIdx) => {
        const r = count === 1 ? 34 : minR + sIdx * step;
        const isValence = sIdx === shells.length - 1;
        return (
          <g key={sIdx}>
            <circle
              cx={C}
              cy={C}
              r={r}
              fill="none"
              className="stroke-border"
              strokeWidth={isValence ? 1.5 : 1}
              strokeDasharray={isValence ? undefined : '2 2'}
            />
            {Array.from({ length: eCount }).map((_, eIdx) => {
              const angle = (eIdx / Math.max(1, eCount)) * Math.PI * 2 - Math.PI / 2;
              const ex = C + r * Math.cos(angle);
              const ey = C + r * Math.sin(angle);
              return (
                <circle
                  key={eIdx}
                  cx={ex}
                  cy={ey}
                  r={count > 5 ? 2.1 : 2.8}
                  fill={isValence ? '#f59e0b' : color}
                />
              );
            })}
          </g>
        );
      })}
      <circle cx={C} cy={C} r={12} fill={color} />
      <text
        x={C}
        y={C + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="10"
        fontWeight="900"
        fill="#ffffff"
      >
        {symbol}
      </text>
    </svg>
  );
};
