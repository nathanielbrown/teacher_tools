import type { BoardBackground, Stroke, WhiteboardPrefs } from './types';

export const LOGICAL_WIDTH = 1200;
export const LOGICAL_HEIGHT = 720;

export const PEN_COLORS = [
  '#0f172a',
  '#2563eb',
  '#ef4444',
  '#10b981',
  '#8b5cf6',
  '#f97316',
] as const;

export const BACKGROUNDS: readonly BoardBackground[] = [
  'blank',
  'grid',
  'lined',
  'dots',
  'isometric',
  'music',
];

export const DEFAULT_WHITEBOARD_PREFS: WhiteboardPrefs = {
  background: 'blank',
  penColor: PEN_COLORS[0],
  strokeSize: 5,
};

export const drawBackground = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  background: BoardBackground,
  isDark: boolean
): void => {
  ctx.clearRect(0, 0, width, height);
  if (background === 'blank') return;

  ctx.save();
  const lineColor = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.22)';
  const strongColor = isDark ? 'rgba(148, 163, 184, 0.42)' : 'rgba(100, 116, 139, 0.42)';
  ctx.strokeStyle = lineColor;
  ctx.fillStyle = strongColor;
  ctx.lineWidth = 1.5;

  if (background === 'grid') {
    const step = 40;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  } else if (background === 'lined') {
    const step = 48;
    ctx.beginPath();
    for (let y = step * 1.5; y < height - 20; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    // Margin line
    ctx.strokeStyle = isDark ? 'rgba(244, 63, 94, 0.35)' : 'rgba(244, 63, 94, 0.3)';
    ctx.beginPath();
    ctx.moveTo(110, 0);
    ctx.lineTo(110, height);
    ctx.stroke();
  } else if (background === 'dots') {
    const step = 40;
    for (let x = step; x < width; x += step) {
      for (let y = step; y < height; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (background === 'isometric') {
    const stepX = 48;
    const stepY = 28;
    for (let row = 0; row * stepY < height; row++) {
      const y = row * stepY + 20;
      const offsetX = row % 2 === 0 ? 0 : stepX / 2;
      for (let x = offsetX + 20; x < width; x += stepX) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (background === 'music') {
    ctx.strokeStyle = strongColor;
    ctx.lineWidth = 1.6;
    const staveGap = 150;
    const lineGap = 16;
    for (let staveIdx = 0; staveIdx < 4; staveIdx++) {
      const topY = 72 + staveIdx * staveGap;
      ctx.beginPath();
      for (let line = 0; line < 5; line++) {
        const y = topY + line * lineGap;
        ctx.moveTo(40, y);
        ctx.lineTo(width - 40, y);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
};

export const drawStroke = (
  ctx: CanvasRenderingContext2D,
  stroke: Stroke
): void => {
  if (stroke.points.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    ctx.lineWidth = stroke.size * 3;
  } else if (stroke.tool === 'highlighter') {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.size * 3.2;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = stroke.size;
  }

  if (stroke.tool === 'line' && stroke.points.length >= 2) {
    const start = stroke.points[0];
    const end = stroke.points[stroke.points.length - 1];
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  } else if (stroke.points.length === 1) {
    const pt = stroke.points[0];
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(1.5, ctx.lineWidth / 2), 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
    }
    ctx.stroke();
  }

  ctx.restore();
};

export const renderStrokesLayer = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strokes: Stroke[]
): void => {
  ctx.clearRect(0, 0, width, height);
  for (const stroke of strokes) {
    drawStroke(ctx, stroke);
  }
};

export const exportCompositeBoard = (
  strokes: Stroke[],
  background: BoardBackground,
  isDark: boolean
): string | null => {
  if (typeof document === 'undefined') return null;
  const out = document.createElement('canvas');
  out.width = LOGICAL_WIDTH;
  out.height = LOGICAL_HEIGHT;
  const outCtx = out.getContext('2d');
  if (!outCtx) return null;

  outCtx.fillStyle = isDark ? '#0f172a' : '#ffffff';
  outCtx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  drawBackground(outCtx, LOGICAL_WIDTH, LOGICAL_HEIGHT, background, isDark);

  const strokeCanvas = document.createElement('canvas');
  strokeCanvas.width = LOGICAL_WIDTH;
  strokeCanvas.height = LOGICAL_HEIGHT;
  const strokeCtx = strokeCanvas.getContext('2d');
  if (strokeCtx) {
    renderStrokesLayer(strokeCtx, LOGICAL_WIDTH, LOGICAL_HEIGHT, strokes);
    outCtx.drawImage(strokeCanvas, 0, 0);
  }

  return out.toDataURL('image/png');
};
