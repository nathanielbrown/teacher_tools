import {
  ELEMENTS,
  canIncreaseBond,
  getAtomChargeLabel,
  getAtomNeighbors,
  getAtomOpenValence,
  isIonicBond,
} from './chemistry';
import { projectAtoms, rotatePoint3D } from './geometry3d';
import { projectAtoms2D } from './layout2d';
import type {
  BondEdge,
  MoleculeCategory,
  MoleculeState,
  ProjectedAtom,
  RenderOptions,
} from './types';

export const GLOW_COLORS = {
  unstable: { rgb: '245, 158, 11', hex: '#f59e0b' },
  acid: { rgb: '239, 68, 68', hex: '#ef4444' },
  base: { rgb: '59, 130, 246', hex: '#3b82f6' },
  salt: { rgb: '6, 182, 212', hex: '#06b6d4' },
  neutral: { rgb: '16, 185, 129', hex: '#10b981' },
  reactive: { rgb: '249, 115, 22', hex: '#f97316' },
} as const;

const getCategoryGlow = (
  category: MoleculeCategory | null
): { rgb: string; hex: string } | null => {
  if (!category) return null;
  if (category === 'acid') return GLOW_COLORS.acid;
  if (category === 'base') return GLOW_COLORS.base;
  if (category === 'salt') return GLOW_COLORS.salt;
  if (category === 'neutral') return GLOW_COLORS.neutral;
  if (category === 'reactive') return GLOW_COLORS.reactive;
  return null;
};

const drawBackgroundGrid = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  isDark: boolean,
  is2D: boolean
): void => {
  ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  const spacing = is2D ? 32 : 36;
  ctx.fillStyle = isDark
    ? 'rgba(148, 163, 184, 0.14)'
    : 'rgba(100, 116, 139, 0.14)';
  for (let x = spacing / 2; x < width; x += spacing) {
    for (let y = spacing / 2; y < height; y += spacing) {
      ctx.beginPath();
      ctx.arc(x, y, is2D ? 1.15 : 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
};

const drawCategoryAura = (
  ctx: CanvasRenderingContext2D,
  projected: readonly ProjectedAtom[],
  category: MoleculeCategory | null,
  isReactive: boolean,
  pulsePhase: number,
  isDark: boolean
): void => {
  const glow = getCategoryGlow(category);
  if (!glow || projected.length === 0) return;

  const pulse = isReactive ? 0.5 + 0.5 * Math.sin(pulsePhase * 1.4) : 0.4;
  const peakAlpha = isDark
    ? isReactive
      ? 0.34 + 0.18 * pulse
      : 0.32
    : isReactive
      ? 0.24 + 0.14 * pulse
      : 0.22;
  const radiusMult = isReactive ? 2.15 + 0.2 * pulse : 2.15;

  ctx.save();
  for (const item of projected) {
    const outerR = Math.max(42, item.radiusPx * radiusMult);
    const grad = ctx.createRadialGradient(
      item.sx,
      item.sy,
      Math.max(4, item.radiusPx * 0.35),
      item.sx,
      item.sy,
      outerR
    );
    grad.addColorStop(0, `rgba(${glow.rgb}, ${peakAlpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(${glow.rgb}, ${(peakAlpha * 0.42).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${glow.rgb}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(item.sx, item.sy, outerR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
};

const drawUnstableAtomGlow = (
  ctx: CanvasRenderingContext2D,
  item: ProjectedAtom,
  pulsePhase: number,
  isDark: boolean
): void => {
  const pulse = 0.5 + 0.5 * Math.sin(pulsePhase);
  const outerR = Math.max(34, item.radiusPx * (1.85 + 0.32 * pulse));
  const peakAlpha = isDark ? 0.48 + 0.22 * pulse : 0.38 + 0.18 * pulse;
  const { rgb, hex } = GLOW_COLORS.unstable;

  ctx.save();
  const grad = ctx.createRadialGradient(
    item.sx,
    item.sy,
    Math.max(3, item.radiusPx * 0.4),
    item.sx,
    item.sy,
    outerR
  );
  grad.addColorStop(0, `rgba(${rgb}, ${peakAlpha.toFixed(3)})`);
  grad.addColorStop(0.6, `rgba(${rgb}, ${(peakAlpha * 0.4).toFixed(3)})`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(item.sx, item.sy, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hex;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(item.sx, item.sy, item.radiusPx + 5 + pulse * 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
};

const drawChargeBadge = (
  ctx: CanvasRenderingContext2D,
  item: ProjectedAtom,
  charge: string,
  isDark: boolean
): void => {
  const isPositive = charge.includes('+');
  const bx = item.sx + item.radiusPx * 0.72;
  const by = item.sy - item.radiusPx * 0.72;
  const r = Math.max(9, Math.min(12, item.radiusPx * 0.42));

  ctx.save();
  ctx.fillStyle = isPositive
    ? isDark
      ? '#4f46e5'
      : '#6366f1'
    : isDark
      ? '#dc2626'
      : '#ef4444';
  ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(r * 1.15)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(charge, bx, by + 0.5);
  ctx.restore();
};

const drawBondAngles = (
  ctx: CanvasRenderingContext2D,
  state: MoleculeState,
  projectedById: Map<string, ProjectedAtom>,
  is2D: boolean,
  isDark: boolean
): void => {
  ctx.save();
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const center of state.atoms) {
    const pc = projectedById.get(center.id);
    if (!pc) continue;
    const neighbors = getAtomNeighbors(state, center.id);
    if (neighbors.length < 2 || neighbors.length > 4) continue;

    // Sort neighbors by screen angle so arcs connect adjacent rays cleanly
    const entries = neighbors
      .map(({ atom }) => {
        const pn = projectedById.get(atom.id);
        if (!pn) return null;
        return {
          atom,
          pn,
          screenAngle: Math.atan2(pn.sy - pc.sy, pn.sx - pc.sx),
        };
      })
      .filter((e): e is NonNullable<typeof e> => e !== null)
      .sort((a, b) => a.screenAngle - b.screenAngle);

    if (entries.length < 2) continue;

    // Limit clutter: draw 1 arc for 2 neighbors, up to 2 adjacent arcs for 3-4 neighbors
    const pairCount = entries.length === 2 ? 1 : Math.min(2, entries.length);
    for (let i = 0; i < pairCount; i++) {
      const e1 = entries[i];
      const e2 = entries[(i + 1) % entries.length];

      // Real geometric angle in active mode
      let deg: number;
      if (is2D) {
        let diff = e2.screenAngle - e1.screenAngle;
        while (diff < 0) diff += Math.PI * 2;
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        deg = (diff * 180) / Math.PI;
      } else {
        const v1x = e1.atom.x - center.x;
        const v1y = e1.atom.y - center.y;
        const v1z = e1.atom.z - center.z;
        const v2x = e2.atom.x - center.x;
        const v2y = e2.atom.y - center.y;
        const v2z = e2.atom.z - center.z;
        const l1 = Math.hypot(v1x, v1y, v1z);
        const l2 = Math.hypot(v2x, v2y, v2z);
        if (l1 < 1e-4 || l2 < 1e-4) continue;
        const cosA = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (l1 * l2)));
        deg = (Math.acos(cosA) * 180) / Math.PI;
      }

      let start = e1.screenAngle;
      let end = e2.screenAngle;
      let span = end - start;
      while (span < 0) span += Math.PI * 2;
      if (span > Math.PI) {
        start = e2.screenAngle;
        end = e1.screenAngle;
        span = Math.PI * 2 - span;
      }

      const arcR = Math.max(24, pc.radiusPx + 14);
      ctx.strokeStyle = isDark
        ? 'rgba(125, 211, 252, 0.7)'
        : 'rgba(2, 132, 199, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pc.sx, pc.sy, arcR, start, start + span);
      ctx.stroke();

      const midAngle = start + span / 2;
      const lx = pc.sx + Math.cos(midAngle) * (arcR + 14);
      const ly = pc.sy + Math.sin(midAngle) * (arcR + 14);
      const label = `${Math.round(deg * 10) / 10}°`;

      const textW = ctx.measureText(label).width || 24;
      ctx.fillStyle = isDark
        ? 'rgba(15, 23, 42, 0.86)'
        : 'rgba(255, 255, 255, 0.9)';
      ctx.fillRect(lx - textW / 2 - 4, ly - 7, textW + 8, 14);

      ctx.fillStyle = isDark ? '#7dd3fc' : '#0369a1';
      ctx.fillText(label, lx, ly + 0.5);
    }
  }
  ctx.restore();
};

const drawAxisGizmo = (
  ctx: CanvasRenderingContext2D,
  yaw: number,
  pitch: number,
  height: number,
  isDark: boolean
): void => {
  const originX = 44;
  const originY = height - 44;
  const len = 24;

  const axes = [
    { label: 'X', vec: { x: 1, y: 0, z: 0 }, color: '#ef4444' },
    { label: 'Y', vec: { x: 0, y: 1, z: 0 }, color: '#22c55e' },
    { label: 'Z', vec: { x: 0, y: 0, z: 1 }, color: '#3b82f6' },
  ].map((axis) => ({
    ...axis,
    rot: rotatePoint3D(axis.vec, yaw, pitch),
  }));

  axes.sort((a, b) => a.rot.z - b.rot.z);

  ctx.save();
  ctx.fillStyle = isDark
    ? 'rgba(15, 23, 42, 0.72)'
    : 'rgba(255, 255, 255, 0.85)';
  ctx.strokeStyle = isDark
    ? 'rgba(148, 163, 184, 0.35)'
    : 'rgba(100, 116, 139, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(originX, originY, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const axis of axes) {
    const ex = originX + axis.rot.x * len;
    const ey = originY - axis.rot.y * len;

    ctx.strokeStyle = axis.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    const lx = originX + axis.rot.x * (len + 9);
    const ly = originY - axis.rot.y * (len + 9);
    ctx.fillStyle = axis.color;
    ctx.fillText(axis.label, lx, ly);
  }

  ctx.fillStyle = isDark ? '#e2e8f0' : '#334155';
  ctx.beginPath();
  ctx.arc(originX, originY, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const getBondOffsets = (order: BondEdge['order'], spacing: number): number[] => {
  if (order === 1) return [0];
  if (order === 2) return [-spacing / 2, spacing / 2];
  return [-spacing, 0, spacing];
};

const drawShadedSphere = (
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  radius: number,
  baseColor: string,
  highlightColor: string,
  strokeColor: string,
  isSelected: boolean,
  isHovered: boolean
): void => {
  const grad = ctx.createRadialGradient(
    sx - radius * 0.32,
    sy - radius * 0.34,
    radius * 0.12,
    sx,
    sy,
    radius
  );
  grad.addColorStop(0, highlightColor);
  grad.addColorStop(0.55, baseColor);
  grad.addColorStop(1, strokeColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = isSelected ? 3 : isHovered ? 2.5 : 1.5;
  ctx.strokeStyle = isSelected ? '#6366f1' : isHovered ? '#38bdf8' : strokeColor;
  ctx.stroke();

  if (isSelected) {
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(sx, sy, radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
};

const drawAtomLabel = (
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  radius: number,
  symbol: string,
  color: string
): void => {
  const lenFactor = symbol.length > 1 ? 0.56 : 0.72;
  const fontSize = Math.max(10, Math.min(22, Math.round(radius * lenFactor)));
  ctx.fillStyle = color;
  ctx.font = `800 ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, sx, sy + 0.5);
};

const computeOpenAngles2D = (
  state: MoleculeState,
  projectedById: Map<string, ProjectedAtom>,
  atomId: string,
  count: number
): number[] => {
  if (count <= 0) return [];
  const p = projectedById.get(atomId);
  if (!p) return [];

  const neighbors = getAtomNeighbors(state, atomId);
  const occupied = neighbors
    .map(({ atom }) => {
      const pn = projectedById.get(atom.id);
      if (!pn) return null;
      return Math.atan2(pn.sy - p.sy, pn.sx - p.sx);
    })
    .filter((a): a is number => a !== null);

  if (occupied.length === 0) {
    return Array.from({ length: count }, (_, i) => -Math.PI / 2 + (i * Math.PI * 2) / count);
  }

  if (occupied.length === 1) {
    const away = occupied[0] + Math.PI;
    if (count === 1) return [away];
    if (count === 2) return [away - 0.85, away + 0.85];
    return [away - 1.15, away, away + 1.15];
  }

  occupied.sort((a, b) => a - b);
  const gaps: { start: number; span: number }[] = [];
  for (let i = 0; i < occupied.length; i++) {
    const a = occupied[i];
    const b = i + 1 < occupied.length ? occupied[i + 1] : occupied[0] + Math.PI * 2;
    gaps.push({ start: a, span: b - a });
  }
  gaps.sort((a, b) => b.span - a.span);

  const result: number[] = [];
  const biggest = gaps[0];
  for (let i = 0; i < count; i++) {
    if (count === 1 || gaps.length === 1 || biggest.span > Math.PI * 0.9) {
      result.push(biggest.start + (biggest.span * (i + 1)) / (count + 1));
    } else {
      const g = gaps[i % gaps.length];
      result.push(g.start + g.span / 2);
    }
  }
  return result;
};

const drawLonePairs = (
  ctx: CanvasRenderingContext2D,
  state: MoleculeState,
  projectedById: Map<string, ProjectedAtom>,
  atomProj: ProjectedAtom,
  isDark: boolean,
  isLewis: boolean
): void => {
  const lonePairs = ELEMENTS[atomProj.atom.element].lonePairs;
  if (lonePairs <= 0) return;

  const openValence = getAtomOpenValence(state, atomProj.atom.id);
  const angles = computeOpenAngles2D(
    state,
    projectedById,
    atomProj.atom.id,
    lonePairs + (isLewis ? openValence : 0)
  );
  const pairAngles = angles.slice(0, lonePairs);
  const dist = atomProj.radiusPx + (isLewis ? 9 : 11);
  const dotRadius = isLewis ? 3.2 : 2.8;
  const dotSpread = 4.2;

  ctx.save();
  for (const ang of pairAngles) {
    const cx = atomProj.sx + Math.cos(ang) * dist;
    const cy = atomProj.sy + Math.sin(ang) * dist;
    const tx = -Math.sin(ang) * dotSpread;
    const ty = Math.cos(ang) * dotSpread;

    if (!isLewis) {
      ctx.fillStyle = isDark
        ? 'rgba(56, 189, 248, 0.18)'
        : 'rgba(59, 130, 246, 0.14)';
      ctx.strokeStyle = isDark
        ? 'rgba(125, 211, 252, 0.45)'
        : 'rgba(59, 130, 246, 0.35)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = isLewis
      ? isDark
        ? '#38bdf8'
        : '#2563eb'
      : isDark
        ? '#bae6fd'
        : '#1d4ed8';

    ctx.beginPath();
    ctx.arc(cx - tx, cy - ty, dotRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + tx, cy + ty, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
};

const drawOpenBondStubs = (
  ctx: CanvasRenderingContext2D,
  state: MoleculeState,
  projectedById: Map<string, ProjectedAtom>,
  atomProj: ProjectedAtom,
  isDark: boolean,
  isLewis: boolean
): void => {
  const openCount = getAtomOpenValence(state, atomProj.atom.id);
  if (openCount <= 0) return;

  const lonePairs = isLewis ? ELEMENTS[atomProj.atom.element].lonePairs : 0;
  const angles = computeOpenAngles2D(
    state,
    projectedById,
    atomProj.atom.id,
    openCount + lonePairs
  );
  const slotAngles = angles.slice(lonePairs);

  ctx.save();
  for (const ang of slotAngles) {
    if (isLewis) {
      const dx = atomProj.sx + Math.cos(ang) * (atomProj.radiusPx + 9);
      const dy = atomProj.sy + Math.sin(ang) * (atomProj.radiusPx + 9);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(dx, dy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const sx = atomProj.sx + Math.cos(ang) * (atomProj.radiusPx + 2);
      const sy = atomProj.sy + Math.sin(ang) * (atomProj.radiusPx + 2);
      const ex = atomProj.sx + Math.cos(ang) * (atomProj.radiusPx + 18);
      const ey = atomProj.sy + Math.sin(ang) * (atomProj.radiusPx + 18);

      ctx.strokeStyle = isDark
        ? 'rgba(251, 191, 36, 0.78)'
        : 'rgba(217, 119, 6, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = isDark ? '#fbbf24' : '#d97706';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
};

const drawBallStickBond = (
  ctx: CanvasRenderingContext2D,
  pa: ProjectedAtom,
  pb: ProjectedAtom,
  bond: BondEdge,
  isDark: boolean,
  isHovered: boolean
): void => {
  const dx = pb.sx - pa.sx;
  const dy = pb.sy - pa.sy;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return;
  const nx = -dy / dist;
  const ny = dx / dist;

  const ionic = isIonicBond(pa.atom.element, pb.atom.element);
  const avgScale = (pa.scale + pb.scale) / 2;
  const strokeWidth =
    bond.order === 1
      ? Math.max(4, avgScale * 0.13)
      : bond.order === 2
        ? Math.max(3.5, avgScale * 0.095)
        : Math.max(3, avgScale * 0.075);
  const spacing = strokeWidth * 1.65;
  const offsets = getBondOffsets(bond.order, spacing);

  ctx.save();
  ctx.lineCap = 'round';
  if (ionic) {
    ctx.setLineDash([6, 5]);
  }
  const baseColor = isHovered
    ? '#38bdf8'
    : ionic
      ? isDark
        ? '#22d3ee'
        : '#0891b2'
      : isDark
        ? '#94a3b8'
        : '#64748b';
  const highlight = isHovered
    ? '#bae6fd'
    : ionic
      ? '#cffafe'
      : isDark
        ? '#e2e8f0'
        : '#cbd5e1';

  for (const offset of offsets) {
    const ox = nx * offset;
    const oy = ny * offset;

    ctx.strokeStyle = baseColor;
    ctx.lineWidth = ionic ? Math.max(2.5, strokeWidth * 0.72) : strokeWidth;
    ctx.beginPath();
    ctx.moveTo(pa.sx + ox, pa.sy + oy);
    ctx.lineTo(pb.sx + ox, pb.sy + oy);
    ctx.stroke();

    if (!ionic) {
      ctx.strokeStyle = highlight;
      ctx.lineWidth = Math.max(1.5, strokeWidth * 0.34);
      ctx.beginPath();
      ctx.moveTo(
        pa.sx + ox - nx * strokeWidth * 0.18,
        pa.sy + oy - ny * strokeWidth * 0.18
      );
      ctx.lineTo(
        pb.sx + ox - nx * strokeWidth * 0.18,
        pb.sy + oy - ny * strokeWidth * 0.18
      );
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.restore();
};

const drawStickBond = (
  ctx: CanvasRenderingContext2D,
  pa: ProjectedAtom,
  pb: ProjectedAtom,
  bond: BondEdge,
  isHovered: boolean
): void => {
  const dx = pb.sx - pa.sx;
  const dy = pb.sy - pa.sy;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return;
  const nx = -dy / dist;
  const ny = dx / dist;
  const mx = (pa.sx + pb.sx) / 2;
  const my = (pa.sy + pb.sy) / 2;

  const ionic = isIonicBond(pa.atom.element, pb.atom.element);
  const avgScale = (pa.scale + pb.scale) / 2;
  const width =
    bond.order === 1
      ? Math.max(7, avgScale * 0.2)
      : bond.order === 2
        ? Math.max(5, avgScale * 0.13)
        : Math.max(3.5, avgScale * 0.095);
  const spacing = width * 1.5;
  const offsets = getBondOffsets(bond.order, spacing);

  const colorA = isHovered ? '#38bdf8' : ELEMENTS[pa.atom.element].color;
  const colorB = isHovered ? '#38bdf8' : ELEMENTS[pb.atom.element].color;

  ctx.save();
  ctx.lineCap = 'round';
  if (ionic) ctx.setLineDash([6, 5]);
  for (const offset of offsets) {
    const ox = nx * offset;
    const oy = ny * offset;

    ctx.strokeStyle = ELEMENTS[pa.atom.element].strokeColor;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(pa.sx + ox, pa.sy + oy);
    ctx.lineTo(mx + ox, my + oy);
    ctx.stroke();

    ctx.strokeStyle = ELEMENTS[pb.atom.element].strokeColor;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(mx + ox, my + oy);
    ctx.lineTo(pb.sx + ox, pb.sy + oy);
    ctx.stroke();

    ctx.strokeStyle = colorA;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pa.sx + ox, pa.sy + oy);
    ctx.lineTo(mx + ox, my + oy);
    ctx.stroke();

    ctx.strokeStyle = colorB;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(mx + ox, my + oy);
    ctx.lineTo(pb.sx + ox, pb.sy + oy);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
};

const drawStructuralBond = (
  ctx: CanvasRenderingContext2D,
  pa: ProjectedAtom,
  pb: ProjectedAtom,
  bond: BondEdge,
  isDark: boolean,
  isHovered: boolean,
  isLewis: boolean
): void => {
  const dx = pb.sx - pa.sx;
  const dy = pb.sy - pa.sy;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-3) return;
  const nx = -dy / dist;
  const ny = dx / dist;

  const ionic = isIonicBond(pa.atom.element, pb.atom.element);
  const spacing = isLewis ? 8 : 7.5;
  const offsets = getBondOffsets(bond.order, spacing);

  ctx.save();
  ctx.strokeStyle = isHovered
    ? '#0ea5e9'
    : ionic
      ? isDark
        ? '#22d3ee'
        : '#0891b2'
      : isDark
        ? '#e2e8f0'
        : '#1e293b';
  ctx.lineWidth = isHovered ? 4 : 3;
  ctx.lineCap = 'round';
  if (ionic) ctx.setLineDash([6, 5]);

  for (const offset of offsets) {
    const ox = nx * offset;
    const oy = ny * offset;
    ctx.beginPath();
    ctx.moveTo(pa.sx + ox, pa.sy + oy);
    ctx.lineTo(pb.sx + ox, pb.sy + oy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  if (isLewis && !ionic) {
    const ux = dx / dist;
    const uy = dy / dist;
    const mx = (pa.sx + pb.sx) / 2;
    const my = (pa.sy + pb.sy) / 2;
    ctx.fillStyle = isDark ? '#38bdf8' : '#0284c7';
    for (const offset of offsets) {
      const ox = nx * offset;
      const oy = ny * offset;
      ctx.beginPath();
      ctx.arc(mx + ox - ux * 4, my + oy - uy * 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx + ox + ux * 4, my + oy + uy * 4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
};

const drawDragBondPreview = (
  ctx: CanvasRenderingContext2D,
  options: RenderOptions,
  projectedById: Map<string, ProjectedAtom>
): void => {
  const { dragBondFromAtomId, dragPointer, hoverAtomId, state, isDark } = options;
  if (!dragBondFromAtomId || !dragPointer) return;
  const fromProj = projectedById.get(dragBondFromAtomId);
  if (!fromProj) return;

  let targetX = dragPointer.x;
  let targetY = dragPointer.y;
  let lineColor = isDark ? '#818cf8' : '#4f46e5';

  if (hoverAtomId && hoverAtomId !== dragBondFromAtomId) {
    const toProj = projectedById.get(hoverAtomId);
    if (toProj) {
      targetX = toProj.sx;
      targetY = toProj.sy;
      lineColor = canIncreaseBond(state, dragBondFromAtomId, hoverAtomId)
        ? '#10b981'
        : '#ef4444';
    }
  }

  ctx.save();
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 6]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fromProj.sx, fromProj.sy);
  ctx.lineTo(targetX, targetY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = lineColor;
  ctx.beginPath();
  ctx.arc(targetX, targetY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

export const drawMoleculeCanvas = (
  ctx: CanvasRenderingContext2D,
  options: RenderOptions
): ProjectedAtom[] => {
  const {
    state,
    dimension,
    positions2d,
    camera,
    width,
    height,
    viewMode,
    isDark,
    showLabels,
    showOpenBonds,
    showLonePairs,
    showAngles,
    unstableAtomIds,
    moleculeCategory,
    isCompleteMolecule,
    isReactiveMolecule,
    pulsePhase,
    selectedAtomId,
    hoverAtomId,
    hoverBondId,
  } = options;

  const is2D = dimension === '2d';
  ctx.clearRect(0, 0, width, height);
  drawBackgroundGrid(ctx, width, height, isDark, is2D);

  const projected = is2D
    ? projectAtoms2D(state.atoms, positions2d, width, height, viewMode, camera.zoom)
    : projectAtoms(state.atoms, camera, width, height, viewMode);
  const projectedById = new Map(projected.map((p) => [p.atom.id, p]));

  // Cohesive chemical-class glow behind complete molecules (Acid, Base, Salt, Neutral, Reactive)
  if (isCompleteMolecule && moleculeCategory) {
    drawCategoryAura(
      ctx,
      projected,
      moleculeCategory,
      isReactiveMolecule,
      pulsePhase,
      isDark
    );
  }

  // Per-atom pulsing amber unstable glow for any atom with open valence slots
  for (const item of projected) {
    if (unstableAtomIds.has(item.atom.id)) {
      drawUnstableAtomGlow(ctx, item, pulsePhase, isDark);
    }
  }

  if (viewMode === 'structural' || viewMode === 'lewis') {
    const isLewis = viewMode === 'lewis';
    const bgMask = isDark ? '#0f172a' : '#f8fafc';

    for (const bond of state.bonds) {
      const pa = projectedById.get(bond.from);
      const pb = projectedById.get(bond.to);
      if (!pa || !pb) continue;
      drawStructuralBond(
        ctx,
        pa,
        pb,
        bond,
        isDark,
        bond.id === hoverBondId,
        isLewis
      );
    }

    const sortedAtoms = [...projected].sort((a, b) => a.depth - b.depth);
    for (const item of sortedAtoms) {
      const def = ELEMENTS[item.atom.element];
      const isSelected = item.atom.id === selectedAtomId;
      const isHovered = item.atom.id === hoverAtomId;
      const isUnstable = unstableAtomIds.has(item.atom.id);

      if (showOpenBonds || isLewis) {
        drawOpenBondStubs(ctx, state, projectedById, item, isDark, isLewis);
      }
      if (isLewis || showLonePairs) {
        drawLonePairs(ctx, state, projectedById, item, isDark, isLewis);
      }

      ctx.fillStyle = bgMask;
      ctx.beginPath();
      ctx.arc(item.sx, item.sy, item.radiusPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isSelected
        ? '#6366f1'
        : isUnstable
          ? GLOW_COLORS.unstable.hex
          : isHovered
            ? '#0ea5e9'
            : isDark
              ? 'rgba(148, 163, 184, 0.35)'
              : 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = isSelected ? 3 : isUnstable || isHovered ? 2.5 : 1.5;
      ctx.stroke();

      const labelColor =
        item.atom.element === 'H'
          ? isDark
            ? '#f8fafc'
            : '#0f172a'
          : item.atom.element === 'C'
            ? isDark
              ? '#e2e8f0'
              : '#1e293b'
            : def.color;

      drawAtomLabel(
        ctx,
        item.sx,
        item.sy,
        item.radiusPx * 1.15,
        def.symbol,
        labelColor
      );

      const charge = getAtomChargeLabel(state, item.atom.id);
      if (charge) {
        drawChargeBadge(ctx, item, charge, isDark);
      }
    }
  } else {
    type DrawItem =
      | { kind: 'atom'; depth: number; atomProj: ProjectedAtom }
      | {
          kind: 'bond';
          depth: number;
          bond: BondEdge;
          pa: ProjectedAtom;
          pb: ProjectedAtom;
        };

    const items: DrawItem[] = [];
    for (const atomProj of projected) {
      items.push({ kind: 'atom', depth: atomProj.depth, atomProj });
    }
    if (viewMode !== 'space_filling') {
      for (const bond of state.bonds) {
        const pa = projectedById.get(bond.from);
        const pb = projectedById.get(bond.to);
        if (!pa || !pb) continue;
        items.push({
          kind: 'bond',
          depth: (pa.depth + pb.depth) / 2 - 0.02,
          bond,
          pa,
          pb,
        });
      }
    }

    items.sort((a, b) => a.depth - b.depth);

    for (const item of items) {
      if (item.kind === 'bond') {
        if (viewMode === 'stick') {
          drawStickBond(
            ctx,
            item.pa,
            item.pb,
            item.bond,
            item.bond.id === hoverBondId
          );
        } else {
          drawBallStickBond(
            ctx,
            item.pa,
            item.pb,
            item.bond,
            isDark,
            item.bond.id === hoverBondId
          );
        }
      } else {
        const ap = item.atomProj;
        const def = ELEMENTS[ap.atom.element];
        const isSelected = ap.atom.id === selectedAtomId;
        const isHovered = ap.atom.id === hoverAtomId;

        if (showOpenBonds && viewMode === 'ball_stick') {
          drawOpenBondStubs(ctx, state, projectedById, ap, isDark, false);
        }

        drawShadedSphere(
          ctx,
          ap.sx,
          ap.sy,
          ap.radiusPx,
          def.color,
          def.highlightColor,
          def.strokeColor,
          isSelected,
          isHovered
        );

        if (showLabels && viewMode !== 'stick') {
          drawAtomLabel(
            ctx,
            ap.sx,
            ap.sy,
            ap.radiusPx,
            def.symbol,
            def.textColor
          );
        }

        if (showLonePairs && viewMode === 'ball_stick') {
          drawLonePairs(ctx, state, projectedById, ap, isDark, false);
        }

        const charge = getAtomChargeLabel(state, ap.atom.id);
        if (charge && viewMode !== 'stick') {
          drawChargeBadge(ctx, ap, charge, isDark);
        }
      }
    }
  }

  if (showAngles) {
    drawBondAngles(ctx, state, projectedById, is2D, isDark);
  }

  drawDragBondPreview(ctx, options, projectedById);

  if (!is2D) {
    drawAxisGizmo(ctx, camera.yaw, camera.pitch, height, isDark);
  }

  return projected;
};
