import React, { useMemo, useRef, useState } from 'react';
import { useAnimationFrame } from '@hooks';
import { SHELL_CAPACITIES, SHELL_NAMES } from './atomLogic';
import type { AtomState } from './types';

interface BohrCanvasProps {
  atom: AtomState;
  accentColor: string;
  animateOrbits: boolean;
  showShellLabels: boolean;
  showElectronCloud: boolean;
  onAddElectronToShell: (shellIdx: number) => void;
  onRemoveElectronFromShell: (shellIdx: number) => void;
}

interface NucleonDot {
  x: number;
  y: number;
  isProton: boolean;
  key: string;
}

const SIZE = 460;
const CX = SIZE / 2;
const CY = SIZE / 2;
const SHELL_RADII = [84, 128, 172, 212] as const;
const SHELL_SPEEDS = [0.65, -0.42, 0.28, -0.19] as const;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export const BohrCanvas: React.FC<BohrCanvasProps> = ({
  atom,
  accentColor,
  animateOrbits,
  showShellLabels,
  showElectronCloud,
  onAddElectronToShell,
  onRemoveElectronFromShell,
}) => {
  const [phase, setPhase] = useState(0);
  const phaseRef = useRef(0);

  useAnimationFrame((dt) => {
    const dtSec = Math.max(0, Math.min(dt / 1000, 0.05));
    phaseRef.current = (phaseRef.current + dtSec) % (Math.PI * 200);
    setPhase(phaseRef.current);
  }, animateOrbits);

  const nucleons = useMemo<NucleonDot[]>(() => {
    const total = atom.protons + atom.neutrons;
    if (total === 0) return [];
    const items: boolean[] = [];
    let pLeft = atom.protons;
    let nLeft = atom.neutrons;
    // Interleave protons and neutrons so colors mix naturally in the nucleus.
    while (pLeft > 0 || nLeft > 0) {
      if (pLeft >= nLeft && pLeft > 0) {
        items.push(true);
        pLeft--;
      } else if (nLeft > 0) {
        items.push(false);
        nLeft--;
      }
    }
    const spread = total <= 4 ? 7.5 : Math.min(34, 6.2 * Math.sqrt(total));
    return items.map((isProton, i) => {
      const r = total === 1 ? 0 : spread * Math.sqrt((i + 0.5) / total);
      const theta = i * GOLDEN_ANGLE;
      return {
        x: CX + r * Math.cos(theta),
        y: CY + r * Math.sin(theta),
        isProton,
        key: `${isProton ? 'p' : 'n'}-${i}`,
      };
    });
  }, [atom.protons, atom.neutrons]);

  const outerShellIdx = useMemo(() => {
    for (let i = atom.shells.length - 1; i >= 0; i--) {
      if (atom.shells[i] > 0) return i;
    }
    return -1;
  }, [atom.shells]);

  const nucleusDotRadius = atom.protons + atom.neutrons > 40 ? 5.2 : 6.4;

  return (
    <div className="w-full max-w-[460px] aspect-square flex items-center justify-center">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="w-full h-full select-none touch-none"
        role="img"
        aria-label="Bohr atom model"
      >
        {/* Optional subtle electron probability cloud rings */}
        {showElectronCloud && outerShellIdx >= 0 && (
          <circle
            cx={CX}
            cy={CY}
            r={SHELL_RADII[outerShellIdx] + 10}
            fill={accentColor}
            fillOpacity={0.07}
            stroke="none"
          />
        )}

        {/* Interactive concentric Bohr shells (drawn outer to inner so click targets don't block inner rings) */}
        {[3, 2, 1, 0].map((sIdx) => {
          const r = SHELL_RADII[sIdx];
          const count = atom.shells[sIdx];
          const cap = SHELL_CAPACITIES[sIdx];
          const isFull = count >= cap;
          const isValence = sIdx === outerShellIdx;

          return (
            <g key={SHELL_NAMES[sIdx]}>
              {/* Invisible thick hit ring to add an electron to this shell */}
              <circle
                cx={CX}
                cy={CY}
                r={r}
                fill="none"
                stroke="transparent"
                strokeWidth={24}
                className={isFull ? 'cursor-not-allowed' : 'cursor-pointer'}
                onClick={() => onAddElectronToShell(sIdx)}
              >
                <title>{`${SHELL_NAMES[sIdx]} shell (${count}/${cap}) — click to add electron`}</title>
              </circle>

              {/* Visible orbital ring */}
              <circle
                cx={CX}
                cy={CY}
                r={r}
                fill="none"
                stroke={isValence ? accentColor : 'currentColor'}
                strokeOpacity={isValence ? 0.65 : count > 0 ? 0.32 : 0.16}
                strokeWidth={isValence ? 2.2 : 1.5}
                strokeDasharray={count === 0 ? '5 6' : undefined}
                className="pointer-events-none text-text-muted"
              />

              {showShellLabels && (
                <text
                  x={CX}
                  y={CY - r - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill={isValence ? accentColor : 'currentColor'}
                  fillOpacity={isValence ? 1 : 0.65}
                  className="pointer-events-none text-text-muted"
                >
                  {`${SHELL_NAMES[sIdx]} (${count}/${cap})`}
                </text>
              )}
            </g>
          );
        })}

        {/* Nucleus backdrop */}
        <circle
          cx={CX}
          cy={CY}
          r={48}
          fill="currentColor"
          fillOpacity={0.05}
          stroke="currentColor"
          strokeOpacity={0.14}
          strokeWidth={1.2}
          strokeDasharray="3 4"
          className="text-text-muted pointer-events-none"
        />

        {nucleons.length === 0 ? (
          <text
            x={CX}
            y={CY + 4}
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            className="fill-text-muted pointer-events-none"
          >
            + p⁺ / n⁰
          </text>
        ) : (
          <g className="pointer-events-none">
            {nucleons.map((dot) => (
              <circle
                key={dot.key}
                cx={dot.x}
                cy={dot.y}
                r={nucleusDotRadius}
                fill={dot.isProton ? '#ef4444' : '#64748b'}
                stroke={dot.isProton ? '#991b1b' : '#334155'}
                strokeWidth={1.1}
              />
            ))}
          </g>
        )}

        {/* Electrons rendered above rings for easy clicking to remove */}
        {[0, 1, 2, 3].map((sIdx) => {
          const count = atom.shells[sIdx];
          if (count <= 0) return null;
          const r = SHELL_RADII[sIdx];
          const isValence = sIdx === outerShellIdx;
          const spin = animateOrbits ? phase * SHELL_SPEEDS[sIdx] : 0;

          return (
            <g key={`e-ring-${sIdx}`}>
              {Array.from({ length: count }).map((_, eIdx) => {
                const angle = (eIdx / count) * Math.PI * 2 - Math.PI / 2 + spin;
                const ex = CX + r * Math.cos(angle);
                const ey = CY + r * Math.sin(angle);
                return (
                  <g
                    key={`e-${sIdx}-${eIdx}`}
                    className="cursor-pointer"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onRemoveElectronFromShell(sIdx);
                    }}
                  >
                    <circle cx={ex} cy={ey} r={11} fill="transparent" />
                    <circle
                      cx={ex}
                      cy={ey}
                      r={7.5}
                      fill={isValence ? '#f59e0b' : '#0284c7'}
                      stroke={isValence ? '#92400e' : '#075985'}
                      strokeWidth={1.5}
                    />
                    <text
                      x={ex}
                      y={ey + 0.5}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10"
                      fontWeight="900"
                      fill="#ffffff"
                      className="pointer-events-none"
                    >
                      −
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
