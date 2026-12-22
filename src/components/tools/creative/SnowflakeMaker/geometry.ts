export type CutTool = 'scissors' | 'triangle' | 'circle' | 'diamond';

export interface NormalizedPoint {
  x: number;
  y: number;
}

export type CutAction =
  | {
      type: 'polygon';
      points: NormalizedPoint[];
      lineWidth: number;
    }
  | {
      type: 'stamp';
      shape: 'triangle' | 'circle' | 'diamond';
      x: number;
      y: number;
      size: number;
      angle: number;
    };

export interface SnowflakePalette {
  id: string;
  bg: string;
  paper: string;
  accent: string;
}

export interface WedgeTransform {
  originX: number;
  originY: number;
  radius: number;
}

export const FOLD_OPTIONS = [4, 6, 8, 12] as const;

export const SNOWFLAKE_PALETTES: readonly SnowflakePalette[] = [
  { id: 'winter-blue', bg: '#0c4a6e', paper: '#f0f9ff', accent: '#38bdf8' },
  { id: 'midnight-frost', bg: '#1e1b4b', paper: '#eef2ff', accent: '#818cf8' },
  { id: 'berry-ice', bg: '#4c0519', paper: '#fff1f2', accent: '#fb7185' },
  { id: 'forest-mint', bg: '#064e3b', paper: '#ecfdf5', accent: '#34d399' },
  { id: 'twilight-violet', bg: '#3b0764', paper: '#faf5ff', accent: '#c084fc' },
];

/**
 * Returns the three normalized vertices of the folded wedge slice.
 */
export const getWedgeVertices = (
  foldPoints: number
): [NormalizedPoint, NormalizedPoint, NormalizedPoint] => {
  const halfAngle = Math.PI / Math.max(2, foldPoints);
  return [
    { x: 0, y: 0 },
    { x: 0, y: -1 },
    { x: Math.sin(halfAngle), y: -Math.cos(halfAngle) },
  ];
};

/**
 * Computes canvas origin and radius to center the folded wedge with generous margins.
 */
export const getWedgeTransform = (
  width: number,
  height: number,
  foldPoints: number
): WedgeTransform => {
  const halfAngle = Math.PI / Math.max(2, foldPoints);
  const wNorm = Math.sin(halfAngle);
  const pad = Math.max(24, Math.min(width, height) * 0.12);
  const availW = Math.max(40, width - pad * 2);
  const availH = Math.max(40, height - pad * 2);
  const radius = Math.max(36, Math.min(availW / Math.max(0.22, wNorm), availH));
  const originX = width / 2 - (wNorm * radius) / 2;
  const originY = height / 2 + radius / 2;
  return { originX, originY, radius };
};

/**
 * Converts logical canvas coordinates into normalized wedge coordinates.
 */
export const screenToWedgeNormalized = (
  px: number,
  py: number,
  width: number,
  height: number,
  foldPoints: number
): NormalizedPoint => {
  const { originX, originY, radius } = getWedgeTransform(width, height, foldPoints);
  return {
    x: (px - originX) / radius,
    y: (py - originY) / radius,
  };
};

/**
 * Draws a single cut action onto a canvas context whose origin is at the wedge tip.
 */
export const applyCutActionToContext = (
  ctx: CanvasRenderingContext2D,
  action: CutAction,
  radius: number
): void => {
  if (action.type === 'polygon') {
    if (action.points.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(action.points[0].x * radius, action.points[0].y * radius);
    for (let i = 1; i < action.points.length; i += 1) {
      ctx.lineTo(action.points[i].x * radius, action.points[i].y * radius);
    }
    if (action.points.length >= 3) {
      ctx.closePath();
      ctx.fill();
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, action.lineWidth * radius);
    ctx.stroke();
    return;
  }

  const cx = action.x * radius;
  const cy = action.y * radius;
  const r = Math.max(4, action.size * radius);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(action.angle);
  ctx.beginPath();

  if (action.shape === 'circle') {
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  } else if (action.shape === 'diamond') {
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
  } else {
    // Triangle stamp
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.86, r * 0.7);
    ctx.lineTo(-r * 0.86, r * 0.7);
    ctx.closePath();
  }

  ctx.fill();
  ctx.restore();
};

/**
 * Renders the cut paper wedge into an offscreen mask canvas.
 */
export const renderWedgeMaskCanvas = (
  offscreen: HTMLCanvasElement,
  size: number,
  foldPoints: number,
  cuts: CutAction[],
  paperColor: string
): void => {
  if (offscreen.width !== size || offscreen.height !== size) {
    offscreen.width = size;
    offscreen.height = size;
  }

  const ctx = offscreen.getContext('2d');
  if (!ctx) return;

  const halfAngle = Math.PI / Math.max(2, foldPoints);
  const offRadius = size * 0.46;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);

  // Draw base paper sector
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = paperColor;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, offRadius, -Math.PI / 2, -Math.PI / 2 + halfAngle);
  ctx.closePath();
  ctx.fill();

  // Subtract cuts
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  ctx.strokeStyle = '#000000';
  for (const cut of cuts) {
    applyCutActionToContext(ctx, cut, offRadius);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
};

/**
 * Draws the interactive folded paper wedge editor, active scissor path, or stamp preview.
 */
export const drawFoldedEditor = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  wedgeCanvas: HTMLCanvasElement,
  foldPoints: number,
  activeStroke: NormalizedPoint[] | null,
  hoverPoint: NormalizedPoint | null,
  tool: CutTool,
  cutSize: number,
  palette: SnowflakePalette
): void => {
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  const { originX, originY, radius } = getWedgeTransform(width, height, foldPoints);
  const halfAngle = Math.PI / Math.max(2, foldPoints);

  // Draw subtle ghost of original uncut wedge so students see the paper edges
  ctx.save();
  ctx.translate(originX, originY);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + halfAngle);
  ctx.closePath();
  ctx.fill();

  // Stamp the live cut wedge
  const offSize = wedgeCanvas.width || 512;
  const offRadius = offSize * 0.46;
  const scaleFactor = radius / offRadius;
  const drawSize = offSize * scaleFactor;
  ctx.drawImage(wedgeCanvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);

  // Dashed fold-edge guides
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -radius);
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.sin(halfAngle) * radius, -Math.cos(halfAngle) * radius);
  ctx.stroke();
  ctx.setLineDash([]);

  // Active scissor stroke preview
  if (activeStroke && activeStroke.length >= 1) {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    ctx.strokeStyle = '#fb7185';
    applyCutActionToContext(
      ctx,
      { type: 'polygon', points: activeStroke, lineWidth: cutSize * 0.42 },
      radius
    );
  } else if (hoverPoint && tool !== 'scissors') {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    applyCutActionToContext(
      ctx,
      {
        type: 'stamp',
        shape: tool,
        x: hoverPoint.x,
        y: hoverPoint.y,
        size: cutSize,
        angle: 0,
      },
      radius
    );
  }

  ctx.restore();
};

/**
 * Draws the live unfolded symmetric snowflake by repeating & mirroring the wedge.
 */
export const drawUnfoldedSnowflake = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  wedgeCanvas: HTMLCanvasElement,
  foldPoints: number,
  palette: SnowflakePalette,
  showSymmetryLines: boolean,
  rotationRad: number
): void => {
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  const centerX = width / 2;
  const centerY = height / 2;
  const targetRadius = Math.max(40, Math.min(width, height) * 0.44);
  const offSize = wedgeCanvas.width || 512;
  const offRadius = offSize * 0.46;
  const scaleFactor = targetRadius / offRadius;
  const drawSize = offSize * scaleFactor;
  const sectorStep = (Math.PI * 2) / Math.max(2, foldPoints);

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(rotationRad);

  if (showSymmetryLines) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    for (let i = 0; i < foldPoints; i += 1) {
      const angle = -Math.PI / 2 + i * sectorStep;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * targetRadius * 1.05, Math.sin(angle) * targetRadius * 1.05);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  for (let i = 0; i < foldPoints; i += 1) {
    ctx.save();
    ctx.rotate(i * sectorStep);
    ctx.drawImage(wedgeCanvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.scale(-1, 1);
    ctx.drawImage(wedgeCanvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  }

  ctx.restore();
};

/**
 * Generates an interesting, connected preset snowflake cut pattern.
 */
export const generateRandomSnowflakeCuts = (foldPoints: number): CutAction[] => {
  const halfAngle = Math.PI / Math.max(2, foldPoints);
  const cuts: CutAction[] = [];

  // Tip snip
  cuts.push({
    type: 'stamp',
    shape: Math.random() > 0.5 ? 'diamond' : 'circle',
    x: Math.sin(halfAngle * 0.3) * 0.08,
    y: -0.08,
    size: 0.06,
    angle: halfAngle * 0.5,
  });

  // Left-edge notches (along x = 0)
  const leftCount = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < leftCount; i += 1) {
    const r = 0.25 + ((i + 0.4) / leftCount) * 0.55;
    cuts.push({
      type: 'stamp',
      shape: i % 2 === 0 ? 'triangle' : 'diamond',
      x: 0.01,
      y: -r,
      size: 0.08 + Math.random() * 0.05,
      angle: Math.PI / 2,
    });
  }

  // Right-edge notches (along angle = halfAngle)
  const rightCount = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < rightCount; i += 1) {
    const r = 0.32 + ((i + 0.35) / rightCount) * 0.52;
    cuts.push({
      type: 'stamp',
      shape: i % 2 === 0 ? 'diamond' : 'circle',
      x: Math.sin(halfAngle) * r,
      y: -Math.cos(halfAngle) * r,
      size: 0.075 + Math.random() * 0.045,
      angle: halfAngle,
    });
  }

  // Outer edge scalloped cut
  const midAngle = halfAngle * (0.4 + Math.random() * 0.25);
  cuts.push({
    type: 'stamp',
    shape: 'triangle',
    x: Math.sin(midAngle) * 0.96,
    y: -Math.cos(midAngle) * 0.96,
    size: 0.11 + Math.random() * 0.05,
    angle: midAngle,
  });

  // Inner cutout hole
  const innerAngle = halfAngle * 0.5;
  cuts.push({
    type: 'stamp',
    shape: Math.random() > 0.5 ? 'circle' : 'diamond',
    x: Math.sin(innerAngle) * 0.55,
    y: -Math.cos(innerAngle) * 0.55,
    size: 0.065,
    angle: innerAngle,
  });

  return cuts;
};
