import { TOOL_PALETTE } from '@data/palettes';
import { downloadCanvasPng } from '@utils';
import { getTableSize } from './layout';
import type { ClassSeatingPlan, TableKind, TableRotation } from './types';

export interface SeatingExportLabels {
  frontBoard: string;
  viewLabel: string;
  emptySeat: string;
}

const CANVAS_WIDTH = 1600;
const CANVAS_HEIGHT = 1060;
const PADDING_X = 48;
const HEADER_HEIGHT = 82;
const ROOM_X = PADDING_X;
const ROOM_Y = HEADER_HEIGHT + 16;
const ROOM_W = CANVAS_WIDTH - PADDING_X * 2;
const ROOM_H = CANVAS_HEIGHT - ROOM_Y - 36;

const getThemeColor = (name: string, fallback: string): string => {
  if (typeof document === 'undefined') return fallback;
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return val || fallback;
};

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const getGridShape = (kind: TableKind, rotation: TableRotation): { cols: number; rows: number } => {
  if (kind === 'single') return { cols: 1, rows: 1 };
  if (kind === 'pair') return rotation === 90 ? { cols: 1, rows: 2 } : { cols: 2, rows: 1 };
  if (kind === 'group4') return { cols: 2, rows: 2 };
  return rotation === 90 ? { cols: 2, rows: 3 } : { cols: 3, rows: 2 };
};

const wrapLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 2);
};

export const renderSeatingPlanCanvas = (
  plan: ClassSeatingPlan,
  className: string,
  labels: SeatingExportLabels
): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const bg = getThemeColor('--color-background', '#f8fafc');
  const surface = getThemeColor('--color-surface', '#ffffff');
  const border = getThemeColor('--color-border', '#e2e8f0');
  const text = getThemeColor('--color-text', '#0f172a');
  const primary = getThemeColor('--color-primary', '#10b981');

  // Canvas background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Header
  ctx.fillStyle = text;
  ctx.font = '800 34px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(className || 'Seating Plan', PADDING_X, 44);

  ctx.fillStyle = `${text}99`;
  ctx.font = '700 18px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(labels.viewLabel, CANVAS_WIDTH - PADDING_X, 44);

  // Room floor
  drawRoundedRect(ctx, ROOM_X, ROOM_Y, ROOM_W, ROOM_H, 24);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = border;
  ctx.stroke();

  // Subtle floor grid dots
  ctx.fillStyle = `${text}18`;
  for (let gx = ROOM_X + 40; gx < ROOM_X + ROOM_W - 20; gx += 48) {
    for (let gy = ROOM_Y + 40; gy < ROOM_Y + ROOM_H - 20; gy += 48) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Front / Whiteboard strip
  const boardW = Math.min(680, ROOM_W * 0.56);
  const boardH = 44;
  const boardX = ROOM_X + (ROOM_W - boardW) / 2;
  const boardY = plan.frontAtTop ? ROOM_Y + 18 : ROOM_Y + ROOM_H - boardH - 18;

  drawRoundedRect(ctx, boardX, boardY, boardW, boardH, 12);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = `${primary}88`;
  ctx.stroke();

  // Marker accents on board edge
  const markerColors = ['#ef4444', '#3b82f6', '#10b981'];
  markerColors.forEach((mc, i) => {
    ctx.fillStyle = mc;
    drawRoundedRect(ctx, boardX + 20 + i * 26, boardY + boardH - 10, 18, 4, 2);
    ctx.fill();
  });

  ctx.fillStyle = text;
  ctx.font = '800 15px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels.frontBoard.toUpperCase(), boardX + boardW / 2, boardY + boardH / 2);

  // Tables & seats
  plan.tables.forEach((table, tableIdx) => {
    const rotation: TableRotation = table.rotation === 90 ? 90 : 0;
    const { w, h } = getTableSize(table.kind, rotation);
    const displayY = plan.frontAtTop ? table.y : 100 - table.y;

    const tw = (w / 100) * ROOM_W;
    const th = (h / 100) * ROOM_H;
    const tx = ROOM_X + (table.x / 100) * ROOM_W - tw / 2;
    const ty = ROOM_Y + (displayY / 100) * ROOM_H - th / 2;

    const isMulti = table.kind !== 'single';
    const accent = TOOL_PALETTE[tableIdx % TOOL_PALETTE.length];

    let innerX = tx;
    let innerY = ty;
    let innerW = tw;
    let innerH = th;

    if (isMulti) {
      drawRoundedRect(ctx, tx, ty, tw, th, 16);
      ctx.fillStyle = `${accent}18`;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = `${accent}88`;
      ctx.stroke();

      // Table badge pill
      const badgeLabel = `T${tableIdx + 1}`;
      ctx.font = '800 12px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
      const badgeW = 34;
      const badgeH = 18;
      const badgeX = tx + 10;
      const badgeY = ty - badgeH / 2;
      drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 6);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeLabel, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);

      const pad = 10;
      innerX = tx + pad;
      innerY = ty + pad;
      innerW = tw - pad * 2;
      innerH = th - pad * 2;
    }

    const { cols, rows } = getGridShape(table.kind, rotation);
    const gap = isMulti ? 8 : 0;
    const cellW = (innerW - gap * (cols - 1)) / cols;
    const cellH = (innerH - gap * (rows - 1)) / rows;

    table.seats.forEach((seat, seatIdx) => {
      const col = seatIdx % cols;
      const row = Math.floor(seatIdx / cols);
      const sx = innerX + col * (cellW + gap);
      const sy = innerY + row * (cellH + gap);

      // Chair pip on seated side
      const pipW = Math.min(34, cellW * 0.36);
      const pipH = 5;
      const pipX = sx + (cellW - pipW) / 2;
      const pipY = plan.frontAtTop ? sy + cellH - 2 : sy - 3;
      drawRoundedRect(ctx, pipX, pipY, pipW, pipH, 3);
      ctx.fillStyle = `${text}30`;
      ctx.fill();

      // Seat surface
      drawRoundedRect(ctx, sx, sy, cellW, cellH, 12);
      ctx.fillStyle = seat.locked ? '#fef3c7' : surface;
      ctx.fill();
      ctx.lineWidth = seat.locked ? 2.5 : 2;
      if (!seat.student) {
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = `${text}38`;
      } else if (seat.locked) {
        ctx.setLineDash([]);
        ctx.strokeStyle = '#f59e0b';
      } else {
        ctx.setLineDash([]);
        ctx.strokeStyle = border;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Seat number
      ctx.fillStyle = `${text}66`;
      ctx.font = '800 11px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(seat.label, sx + 8, sy + 6);

      // Locked indicator dot
      if (seat.locked) {
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(sx + cellW - 12, sy + 12, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Student name
      const displayName = seat.student || labels.emptySeat;
      ctx.fillStyle = seat.student ? text : `${text}55`;
      const baseFontSize = Math.max(13, Math.min(20, Math.round(Math.min(cellW * 0.14, cellH * 0.28))));
      ctx.font = `${seat.student ? '800' : '700'} ${baseFontSize}px system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const lines = wrapLines(ctx, displayName, cellW - 18);
      const lineHeight = baseFontSize * 1.15;
      const startY = sy + cellH / 2 - ((lines.length - 1) * lineHeight) / 2 + 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, sx + cellW / 2, startY + idx * lineHeight);
      });
    });
  });

  return canvas;
};

export const exportSeatingPlanPng = (
  plan: ClassSeatingPlan,
  className: string,
  labels: SeatingExportLabels
): boolean => {
  const canvas = renderSeatingPlanCanvas(plan, className, labels);
  const slug = (className || 'class').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return downloadCanvasPng(canvas, `seating-plan-${slug}.png`);
};

export const printSeatingPlan = (
  plan: ClassSeatingPlan,
  className: string,
  labels: SeatingExportLabels
): void => {
  const canvas = renderSeatingPlanCanvas(plan, className, labels);
  if (typeof canvas.toDataURL !== 'function' || typeof document === 'undefined') return;
  const dataUrl = canvas.toDataURL('image/png');

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  const safeTitle = (className || 'Seating Plan')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${safeTitle}</title>` +
      '<style>@page{size:landscape;margin:8mm;}body{margin:0;display:flex;align-items:center;justify-content:center;background:#fff;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style>' +
      `</head><body><img src="${dataUrl}" alt="Seating Plan" /></body></html>`
  );
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      iframe.parentNode?.removeChild(iframe);
    }, 500);
  };

  iframe.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    cleanup();
  };
};
