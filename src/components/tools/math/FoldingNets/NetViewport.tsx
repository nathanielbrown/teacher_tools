import React, { useMemo, useRef } from 'react';
import { foldNetFaces, project3D } from './geometry3d';
import type { FaceNode } from './types';

interface NetViewportProps {
  net: FaceNode[];
  foldProgress: number;
  yawDeg: number;
  pitchDeg: number;
  translucent: boolean;
  showFaceNumbers: boolean;
  showVertices: boolean;
  collidingFaceIds?: string[];
  onOrbit: (nextYawDeg: number, nextPitchDeg: number) => void;
}

const VIEW_W = 640;
const VIEW_H = 420;
const CX = VIEW_W / 2;
const CY = VIEW_H / 2 + 6;
const DEG_TO_RAD = Math.PI / 180;

export const NetViewport: React.FC<NetViewportProps> = ({
  net,
  foldProgress,
  yawDeg,
  pitchDeg,
  translucent,
  showFaceNumbers,
  showVertices,
  collidingFaceIds = [],
  onOrbit,
}) => {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  } | null>(null);

  const yawRad = yawDeg * DEG_TO_RAD;
  const pitchRad = pitchDeg * DEG_TO_RAD;
  const scale = useMemo(() => {
    // Slightly zoom out for flat nets so every flap fits cleanly inside the viewport
    return 68 + foldProgress * 22;
  }, [foldProgress]);

  const folded = useMemo(() => foldNetFaces(net, foldProgress), [net, foldProgress]);
  const collideSet = useMemo(() => new Set(collidingFaceIds), [collidingFaceIds]);

  const projectedFaces = useMemo(() => {
    const items = folded.map((face) => {
      const pts = face.vertices.map((v) =>
        project3D(v, yawRad, pitchRad, scale, CX, CY)
      );
      const center = project3D(face.centroid, yawRad, pitchRad, scale, CX, CY);
      const avgDepth = pts.reduce((s, p) => s + p.depth, 0) / pts.length;

      // Subtle directional shading derived from rotated face normal (no shadows/filters)
      const lightZ = Math.abs(
        face.normal.z * Math.cos(pitchRad) + face.normal.y * Math.sin(pitchRad)
      );
      const shade = 0.72 + lightZ * 0.28;

      return {
        face,
        pts,
        center,
        avgDepth,
        shade,
      };
    });

    // Painter's algorithm: draw farthest faces first (lower depth first for our +y forward axis)
    return items.sort((a, b) => a.avgDepth - b.avgDepth);
  }, [folded, yawRad, pitchRad, scale]);

  const uniqueVertexDots = useMemo(() => {
    if (!showVertices) return [];
    const pts: Array<{ x: number; y: number }> = [];
    for (const item of projectedFaces) {
      for (const p of item.pts) {
        if (!pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 5)) {
          pts.push({ x: p.x, y: p.y });
        }
      }
    }
    return pts;
  }, [projectedFaces, showVertices]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: yawDeg,
      startPitch: pitchDeg,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events in tests without pointer capture
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const nextYaw = drag.startYaw + dx * 0.55;
    const nextPitch = Math.max(-10, Math.min(89, drag.startPitch + dy * 0.45));
    onOrbit(nextYaw, nextPitch);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="3D folding net viewer"
      data-testid="folding-net-viewport"
      className="w-full h-full touch-none select-none block cursor-grab active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Faces sorted back-to-front */}
      {projectedFaces.map(({ face, pts, center, shade }) => {
        const isColliding = collideSet.has(face.node.id);
        const fill = isColliding ? '#e11d48' : face.node.color;
        const opacity = isColliding
          ? 0.85
          : translucent
          ? 0.36
          : Math.min(0.96, 0.72 * shade + 0.24);
        const pointsStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

        return (
          <g key={face.node.id}>
            <polygon
              points={pointsStr}
              fill={fill}
              fillOpacity={opacity}
              stroke={isColliding ? '#881337' : '#ffffff'}
              strokeWidth={isColliding ? 3 : 2}
              strokeLinejoin="round"
            />
            {showFaceNumbers && (
              <text
                x={center.x}
                y={center.y + 1}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fontWeight="900"
                fill={translucent ? '#0f172a' : '#ffffff'}
                pointerEvents="none"
              >
                {face.node.index}
              </text>
            )}
          </g>
        );
      })}

      {/* Unique Vertex dots */}
      {showVertices && (
        <g pointerEvents="none">
          {uniqueVertexDots.map((v, idx) => (
            <circle
              key={idx}
              cx={v.x}
              cy={v.y}
              r={3.5}
              className="fill-text stroke-surface"
              strokeWidth={1.2}
            />
          ))}
        </g>
      )}
    </svg>
  );
};
