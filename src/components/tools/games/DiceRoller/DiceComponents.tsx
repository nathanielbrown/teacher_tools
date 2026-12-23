import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

export const DiceSvgDefs: React.FC = () => (
  <svg className="w-0 h-0 absolute" aria-hidden="true">
    <defs>
      {/* D4 - Warm Amber */}
      <linearGradient id="d4-light" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fde68a" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#d97706" />
      </linearGradient>
      <linearGradient id="d4-dark" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>

      {/* D6 - Ruby Rose */}
      <linearGradient id="d6-face" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fb7185" />
        <stop offset="50%" stopColor="#f43f5e" />
        <stop offset="100%" stopColor="#be123c" />
      </linearGradient>
      <linearGradient id="d6-inner" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#fda4af" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#9f1239" stopOpacity="0.25" />
      </linearGradient>

      {/* D8 - Emerald */}
      <linearGradient id="d8-top" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#6ee7b7" />
        <stop offset="100%" stopColor="#10b981" />
      </linearGradient>
      <linearGradient id="d8-left" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#34d399" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
      <linearGradient id="d8-right" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#10b981" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
      <linearGradient id="d8-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#059669" />
        <stop offset="100%" stopColor="#065f46" />
      </linearGradient>

      {/* D10 - Royal Blue */}
      <linearGradient id="d10-center" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#60a5fa" />
        <stop offset="100%" stopColor="#2563eb" />
      </linearGradient>
      <linearGradient id="d10-left" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#93c5fd" />
        <stop offset="100%" stopColor="#3b82f6" />
      </linearGradient>
      <linearGradient id="d10-right" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#3b82f6" />
        <stop offset="100%" stopColor="#1d4ed8" />
      </linearGradient>
      <linearGradient id="d10-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1d4ed8" />
        <stop offset="100%" stopColor="#1e3a8a" />
      </linearGradient>

      {/* D12 - Violet */}
      <linearGradient id="d12-center" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#c4b5fd" />
        <stop offset="100%" stopColor="#7c3aed" />
      </linearGradient>
      <linearGradient id="d12-top" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#a78bfa" />
        <stop offset="100%" stopColor="#6d28d9" />
      </linearGradient>
      <linearGradient id="d12-side" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#7c3aed" />
        <stop offset="100%" stopColor="#5b21b6" />
      </linearGradient>
      <linearGradient id="d12-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#5b21b6" />
        <stop offset="100%" stopColor="#4c1d95" />
      </linearGradient>

      {/* D20 - Cyan / Teal */}
      <linearGradient id="d20-center" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#67e8f9" />
        <stop offset="100%" stopColor="#0891b2" />
      </linearGradient>
      <linearGradient id="d20-top" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#22d3ee" />
        <stop offset="100%" stopColor="#0e7490" />
      </linearGradient>
      <linearGradient id="d20-side" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0891b2" />
        <stop offset="100%" stopColor="#155e75" />
      </linearGradient>
      <linearGradient id="d20-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#155e75" />
        <stop offset="100%" stopColor="#164e63" />
      </linearGradient>
    </defs>
  </svg>
);

export const DieSVG: React.FC<DieSVGProps> = ({
  sides,
  value,
  isRolling,
  size = 64,
  delay = 0,
  showValue = true,
  className = '',
}) => {
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (!isRolling) {
      setDisplayValue(value);
      return undefined;
    }

    const interval = setInterval(() => {
      setDisplayValue(Math.floor(Math.random() * sides) + 1);
    }, 55);

    return () => clearInterval(interval);
  }, [isRolling, sides, value]);

  const effectiveD6Pips = !showValue ? 5 : displayValue >= 1 && displayValue <= 6 ? displayValue : 0;

  return (
    <motion.div
      className={`relative select-none ${className}`}
      style={{ width: size, height: size }}
      animate={
        isRolling
          ? {
              rotate: [0, -18, 16, -12, 8, 0],
              scale: [1, 1.16, 0.94, 1.12, 1],
              y: [0, -24, 2, -12, 0],
            }
          : { rotate: 0, scale: 1, y: 0 }
      }
      transition={
        isRolling
          ? {
              duration: 0.48,
              repeat: Infinity,
              delay,
              ease: 'easeInOut',
            }
          : { type: 'spring', stiffness: 420, damping: 20 }
      }
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" data-die-sides={sides} aria-hidden="true">
        {renderDieShape(sides)}

        {sides === 6 ? (
          effectiveD6Pips > 0 ? (
            <g data-testid="d6-pips">
              {(D6_PIPS[effectiveD6Pips] ?? []).map(([cx, cy], idx) => (
                <g key={idx}>
                  <circle cx={cx} cy={cy + 1.2} r="7.5" fill="rgba(159, 18, 57, 0.45)" />
                  <circle cx={cx} cy={cy} r="7.2" fill="#fffdf9" />
                </g>
              ))}
            </g>
          ) : (
            <text
              x="50"
              y="52"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#fffdf9"
              fillOpacity="0.65"
              fontSize="36"
              fontWeight="900"
            >
              ?
            </text>
          )
        ) : (
          showValue && (
            <text
              x="50"
              y={getTextY(sides)}
              textAnchor="middle"
              dominantBaseline="central"
              fill={displayValue > 0 ? '#ffffff' : 'rgba(255,255,255,0.65)'}
              stroke="rgba(15, 23, 42, 0.35)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              paintOrder="stroke"
              style={{
                fontSize: sides === 20 ? '25px' : sides === 12 ? '28px' : '30px',
                fontWeight: '900',
                fontFamily: 'system-ui, -apple-system, sans-serif',
                letterSpacing: '-0.5px',
              }}
            >
              {displayValue > 0 ? displayValue : '?'}
            </text>
          )
        )}
      </svg>
    </motion.div>
  );
};

// Helpers
const renderDieShape = (sides: number) => {
  switch (sides) {
    case 4:
      return (
        <g>
          <polygon
            points="50,8 94,86 6,86"
            fill="url(#d4-dark)"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <polygon points="50,8 50,86 6,86" fill="url(#d4-light)" />
          <polygon points="50,8 50,86 94,86" fill="rgba(180,83,9,0.22)" />
          <line x1="50" y1="8" x2="50" y2="86" stroke="rgba(255,255,255,0.4)" strokeWidth="1.6" />
          <polygon
            points="50,8 94,86 6,86"
            fill="none"
            stroke="rgba(255,255,255,0.6)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      );

    case 6:
      return (
        <g>
          <rect
            x="9"
            y="9"
            width="82"
            height="82"
            rx="19"
            fill="url(#d6-face)"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2.4"
          />
          <rect
            x="16"
            y="16"
            width="68"
            height="68"
            rx="13"
            fill="url(#d6-inner)"
            stroke="rgba(255,255,255,0.3)"
            strokeWidth="1.5"
          />
          <path
            d="M 24 22 Q 50 18 76 22"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      );

    case 8:
      return (
        <g>
          {/* Outer silhouette */}
          <polygon points="50,6 91,31 91,69 50,94 9,69 9,31" fill="url(#d8-bottom)" />
          {/* Left facet */}
          <polygon points="50,6 10,67 9,31" fill="url(#d8-left)" />
          {/* Right facet */}
          <polygon points="50,6 91,31 90,67" fill="url(#d8-right)" />
          {/* Lower facet */}
          <polygon points="10,67 90,67 50,94" fill="url(#d8-bottom)" />
          {/* Hero front triangle */}
          <polygon points="50,6 90,67 10,67" fill="url(#d8-top)" />
          {/* Facet edge highlights */}
          <line x1="50" y1="6" x2="10" y2="67" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" />
          <line x1="50" y1="6" x2="90" y2="67" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" />
          <line x1="10" y1="67" x2="90" y2="67" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" />
          <polygon
            points="50,6 91,31 91,69 50,94 9,69 9,31"
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );

    case 10:
      return (
        <g>
          <polygon points="50,6 94,45 50,94 6,45" fill="url(#d10-bottom)" />
          <polygon points="50,6 22,52 6,45" fill="url(#d10-left)" />
          <polygon points="50,6 94,45 78,52" fill="url(#d10-right)" />
          <polygon points="6,45 22,52 50,74 50,94" fill="url(#d10-bottom)" />
          <polygon points="94,45 78,52 50,74 50,94" fill="url(#d10-right)" />
          {/* Center kite */}
          <polygon points="50,6 78,52 50,74 22,52" fill="url(#d10-center)" />
          {/* Facet edges */}
          <line x1="50" y1="6" x2="22" y2="52" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
          <line x1="50" y1="6" x2="78" y2="52" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />
          <line x1="22" y1="52" x2="50" y2="74" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <line x1="78" y1="52" x2="50" y2="74" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          <line x1="50" y1="74" x2="50" y2="94" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
          <polygon
            points="50,6 94,45 50,94 6,45"
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );

    case 12:
      return (
        <g>
          {/* Outer decagon-like shell */}
          <polygon
            points="50,6 76,14 93,36 93,64 76,86 50,94 24,86 7,64 7,36 24,14"
            fill="url(#d12-side)"
          />
          <polygon points="34,30 66,30 76,14 50,6 24,14" fill="url(#d12-top)" />
          <polygon points="25,58 34,30 24,14 7,36 7,64" fill="url(#d12-side)" />
          <polygon points="66,30 75,58 93,64 93,36 76,14" fill="url(#d12-top)" />
          <polygon points="50,76 25,58 7,64 24,86 50,94" fill="url(#d12-bottom)" />
          <polygon points="75,58 50,76 50,94 76,86 93,64" fill="url(#d12-bottom)" />
          {/* Hero front pentagon */}
          <polygon
            points="34,30 66,30 75,58 50,76 25,58"
            fill="url(#d12-center)"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon
            points="50,6 76,14 93,36 93,64 76,86 50,94 24,86 7,64 7,36 24,14"
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );

    case 20:
      return (
        <g>
          {/* Outer hexagon */}
          <polygon points="50,6 89,28 89,72 50,94 11,72 11,28" fill="url(#d20-side)" />
          <polygon points="50,24 11,28 50,6" fill="url(#d20-top)" />
          <polygon points="50,24 50,6 89,28" fill="url(#d20-top)" />
          <polygon points="50,24 20,71 11,28" fill="url(#d20-side)" />
          <polygon points="50,24 89,28 80,71" fill="url(#d20-top)" />
          <polygon points="20,71 11,72 11,28" fill="url(#d20-bottom)" />
          <polygon points="80,71 89,28 89,72" fill="url(#d20-bottom)" />
          <polygon points="20,71 50,94 11,72" fill="url(#d20-bottom)" />
          <polygon points="80,71 89,72 50,94" fill="url(#d20-bottom)" />
          <polygon points="20,71 80,71 50,94" fill="url(#d20-bottom)" />
          {/* Hero center triangle */}
          <polygon
            points="50,24 80,71 20,71"
            fill="url(#d20-center)"
            stroke="rgba(255,255,255,0.6)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <polygon
            points="50,6 89,28 89,72 50,94 11,72 11,28"
            fill="none"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );

    default:
      return <rect x="12" y="12" width="76" height="76" rx="14" fill="#94a3b8" />;
  }
};

const getTextY = (sides: number): string => {
  switch (sides) {
    case 4:
      return '64';
    case 8:
      return '50';
    case 10:
      return '46';
    case 12:
      return '51';
    case 20:
      return '56';
    default:
      return '50';
  }
};

// Static content
const D6_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [32, 32],
    [68, 68],
  ],
  3: [
    [30, 30],
    [50, 50],
    [70, 70],
  ],
  4: [
    [32, 32],
    [68, 32],
    [32, 68],
    [68, 68],
  ],
  5: [
    [30, 30],
    [70, 30],
    [50, 50],
    [30, 70],
    [70, 70],
  ],
  6: [
    [32, 28],
    [68, 28],
    [32, 50],
    [68, 50],
    [32, 72],
    [68, 72],
  ],
};

// Types
export interface DieSVGProps {
  sides: number;
  value: number;
  isRolling: boolean;
  size?: number;
  delay?: number;
  showValue?: boolean;
  className?: string;
}
