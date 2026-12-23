import React from 'react';
import {
  BASE_WATER_ML,
  MAX_WATER_ML,
  TANK_BOTTOM,
  TANK_HEIGHT,
  TANK_LEFT,
  TANK_RIGHT,
  TANK_TOP,
  TANK_WIDTH,
  calculateDisplacedVolumeMl,
  getBodyForces,
  getWaterSurfaceY,
} from './physics';
import type { FluidSpec, SplashRing, TankBody, TestObjectSpec } from './types';

interface TankViewProps {
  bodies: TankBody[];
  splashes: SplashRing[];
  fluid: FluidSpec;
  stagedObject: TestObjectSpec | null;
  showDensity: boolean;
  showForceArrows: boolean;
  onRemoveBody: (instanceId: string) => void;
}

const SCALE_MARKS = [200, 400, 600, 800, 1000];

const mlToY = (ml: number): number => {
  const frac = ml / MAX_WATER_ML;
  return TANK_BOTTOM - 16 - frac * (TANK_BOTTOM - TANK_TOP - 38);
};

export const TankView: React.FC<TankViewProps> = ({
  bodies,
  splashes,
  fluid,
  stagedObject,
  showDensity,
  showForceArrows,
  onRemoveBody,
}) => {
  const displacedMl = calculateDisplacedVolumeMl(bodies, fluid.density);
  const totalMl = Math.min(MAX_WATER_ML, BASE_WATER_ML + displacedMl);
  const waterY = getWaterSurfaceY(displacedMl);

  return (
    <svg
      viewBox={`0 0 ${TANK_WIDTH} ${TANK_HEIGHT}`}
      role="img"
      aria-label="Buoyancy water tank"
      data-testid="sink-or-float-tank"
      className="w-full h-full select-none block"
    >
      {/* Tank interior background */}
      <rect
        x={TANK_LEFT}
        y={TANK_TOP}
        width={TANK_RIGHT - TANK_LEFT}
        height={TANK_BOTTOM - TANK_TOP}
        rx={6}
        className="fill-background"
      />

      {/* Base water level dashed marker */}
      <line
        x1={TANK_LEFT}
        y1={mlToY(BASE_WATER_ML)}
        x2={TANK_RIGHT}
        y2={mlToY(BASE_WATER_ML)}
        stroke="#64748b"
        strokeWidth={1.5}
        strokeDasharray="6 5"
        opacity={0.45}
      />

      {/* Staged Object hovering above water (waiting for prediction, no circle) */}
      {stagedObject && (
        <g data-testid="staged-object">
          <line
            x1={(TANK_LEFT + TANK_RIGHT) / 2}
            y1={TANK_TOP - 28}
            x2={(TANK_LEFT + TANK_RIGHT) / 2}
            y2={waterY - 12}
            stroke="#64748b"
            strokeWidth={2}
            strokeDasharray="5 5"
            opacity={0.4}
          />
          <text
            x={(TANK_LEFT + TANK_RIGHT) / 2}
            y={TANK_TOP - 20}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={Math.round((stagedObject.visualRadius || 24) * 1.55)}
          >
            {stagedObject.emoji}
          </text>
        </g>
      )}

      {/* Bodies rendered behind translucent water surface tint for depth */}
      {bodies.map((body) => {
        const forces = showForceArrows ? getBodyForces(body.spec, fluid.density) : null;
        const maxArrow = 44;
        const forceScale = forces
          ? Math.max(forces.gravityN, forces.buoyancyN, 0.2)
          : 1;
        const gravLen = forces ? Math.max(12, (forces.gravityN / forceScale) * maxArrow) : 0;
        const buoyLen = forces ? Math.max(10, (forces.buoyancyN / forceScale) * maxArrow) : 0;

        return (
          <g
            key={body.instanceId}
            data-testid={`tank-body-${body.spec.id}`}
            data-outcome={body.outcome}
            className="cursor-pointer"
            onClick={() => onRemoveBody(body.instanceId)}
          >
            <circle
              cx={body.x}
              cy={body.y}
              r={Math.max(28, body.radius)}
              fill="transparent"
            />
            <text
              x={body.x}
              y={body.y + 1}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={Math.round(body.radius * 1.95)}
            >
              {body.spec.emoji}
            </text>

            {/* Optional density label */}
            {showDensity && (
              <g pointerEvents="none">
                <rect
                  x={body.x - 24}
                  y={body.y + body.radius + 3}
                  width={48}
                  height={16}
                  rx={6}
                  className="fill-surface stroke-border"
                  strokeWidth={1}
                />
                <text
                  x={body.x}
                  y={body.y + body.radius + 11.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="9"
                  fontWeight="800"
                  className="fill-text"
                >
                  {body.spec.density.toFixed(2)}
                </text>
              </g>
            )}

            {/* Prediction result corner dot */}
            {body.predictionCorrect !== undefined && body.hasSplashed && (
              <circle
                cx={body.x + body.radius - 4}
                cy={body.y - body.radius + 4}
                r={7}
                fill={body.predictionCorrect ? '#10b981' : '#ef4444'}
                stroke="#ffffff"
                strokeWidth={2}
                pointerEvents="none"
              />
            )}

            {/* Optional force arrows: Buoyancy (up, emerald) & Gravity (down, rose) */}
            {forces && body.hasSplashed && (
              <g pointerEvents="none">
                {/* Gravity arrow (down) */}
                <line
                  x1={body.x - 6}
                  y1={body.y}
                  x2={body.x - 6}
                  y2={body.y + gravLen}
                  stroke="#e11d48"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${body.x - 11},${body.y + gravLen - 2} ${body.x - 1},${body.y + gravLen - 2} ${body.x - 6},${body.y + gravLen + 7}`}
                  fill="#e11d48"
                />
                {/* Buoyancy arrow (up) */}
                <line
                  x1={body.x + 6}
                  y1={body.y}
                  x2={body.x + 6}
                  y2={body.y - buoyLen}
                  stroke="#10b981"
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
                <polygon
                  points={`${body.x + 1},${body.y - buoyLen + 2} ${body.x + 11},${body.y - buoyLen + 2} ${body.x + 6},${body.y - buoyLen - 7}`}
                  fill="#10b981"
                />
              </g>
            )}
          </g>
        );
      })}

      {/* Translucent liquid layer */}
      <rect
        x={TANK_LEFT}
        y={waterY}
        width={TANK_RIGHT - TANK_LEFT}
        height={Math.max(0, TANK_BOTTOM - waterY)}
        fill={fluid.fillColor}
        fillOpacity={0.28}
        pointerEvents="none"
      />
      {/* Crisp liquid surface line */}
      <line
        x1={TANK_LEFT}
        y1={waterY}
        x2={TANK_RIGHT}
        y2={waterY}
        stroke={fluid.surfaceColor}
        strokeWidth={3.5}
        pointerEvents="none"
      />

      {/* Animated splash rings */}
      {splashes.map((s) => {
        const progress = s.age / 0.7;
        return (
          <ellipse
            key={s.id}
            cx={s.x}
            cy={s.y}
            rx={12 + progress * 44}
            ry={4 + progress * 9}
            fill="none"
            stroke={fluid.surfaceColor}
            strokeWidth={2.5}
            opacity={Math.max(0, 1 - progress)}
            pointerEvents="none"
          />
        );
      })}

      {/* Glass tank walls (left, bottom, right — open top) */}
      <polyline
        points={`${TANK_LEFT},${TANK_TOP} ${TANK_LEFT},${TANK_BOTTOM} ${TANK_RIGHT},${TANK_BOTTOM} ${TANK_RIGHT},${TANK_TOP}`}
        fill="none"
        className="stroke-text"
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={0.7}
        pointerEvents="none"
      />

      {/* Graduated mL Scale on left side */}
      <g pointerEvents="none">
        {SCALE_MARKS.map((ml) => {
          const y = mlToY(ml);
          return (
            <g key={ml}>
              <line
                x1={TANK_LEFT - 10}
                y1={y}
                x2={TANK_LEFT + 6}
                y2={y}
                className="stroke-text"
                strokeWidth={2}
                opacity={0.5}
              />
              <text
                x={TANK_LEFT - 16}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                fontSize="11"
                fontWeight="800"
                className="fill-text"
                opacity={0.65}
              >
                {ml} mL
              </text>
            </g>
          );
        })}
      </g>

      {/* Live displacement badge on right side */}
      <g pointerEvents="none">
        <rect
          x={TANK_RIGHT + 12}
          y={waterY - 14}
          width={70}
          height={28}
          rx={8}
          className="fill-surface-muted stroke-border"
          strokeWidth={1.5}
        />
        <text
          x={TANK_RIGHT + 47}
          y={waterY}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="11"
          fontWeight="900"
          data-testid="water-level-readout"
          className="fill-text"
        >
          {totalMl} mL
        </text>
      </g>

      {/* Optional fluid density badge */}
      {showDensity && (
        <g pointerEvents="none">
          <rect
            x={TANK_RIGHT - 108}
            y={TANK_BOTTOM - 32}
            width={98}
            height={22}
            rx={8}
            className="fill-surface stroke-border"
            strokeWidth={1.5}
          />
          <text
            x={TANK_RIGHT - 59}
            y={TANK_BOTTOM - 21}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="11"
            fontWeight="900"
            fill={fluid.surfaceColor}
          >
            {fluid.density.toFixed(2)} g/cm³
          </text>
        </g>
      )}
    </svg>
  );
};
