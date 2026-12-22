import {
  getApplianceNormalizedSize,
  getRoomBounds,
  getTempColor,
  getTempRgb,
  sampleGridField,
  sampleZoneTemperatures,
} from './physics';
import type {
  ApplianceState,
  ConvectionSimulation,
  RenderOptions,
  RoomBounds,
} from './types';

const traceRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void => {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arc(x + w - radius, y + radius, radius, -Math.PI / 2, 0);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arc(x + w - radius, y + h - radius, radius, 0, Math.PI / 2);
  ctx.lineTo(x + radius, y + h);
  ctx.arc(x + radius, y + h - radius, radius, Math.PI / 2, Math.PI);
  ctx.lineTo(x, y + radius);
  ctx.arc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);
  ctx.closePath();
};

const drawRoomBackdrop = (
  ctx: CanvasRenderingContext2D,
  bounds: RoomBounds,
  width: number,
  height: number
): void => {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, height);

  // Room interior
  ctx.fillStyle = '#162033';
  ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);

  // Subtle ceiling molding & floor strip for spatial reference
  const ceilingH = Math.max(5, bounds.height * 0.022);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.fillRect(bounds.left, bounds.top, bounds.width, ceilingH);

  const floorH = Math.max(8, bounds.height * 0.032);
  ctx.fillStyle = 'rgba(120, 72, 36, 0.35)';
  ctx.fillRect(bounds.left, bounds.top + bounds.height - floorH, bounds.width, floorH);

  // Faint background window silhouette in upper-center
  const winW = bounds.width * 0.22;
  const winH = bounds.height * 0.26;
  const winX = bounds.left + bounds.width * 0.5 - winW / 2;
  const winY = bounds.top + bounds.height * 0.22;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY);
  ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH / 2);
  ctx.lineTo(winX + winW, winY + winH / 2);
  ctx.stroke();

  // Faint sofa silhouette on the floor
  const sofaW = bounds.width * 0.26;
  const sofaH = bounds.height * 0.12;
  const sofaX = bounds.left + bounds.width * 0.5 - sofaW / 2;
  const sofaY = bounds.top + bounds.height - floorH - sofaH;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
  traceRoundedRect(ctx, sofaX, sofaY + sofaH * 0.32, sofaW, sofaH * 0.68, 6);
  ctx.fill();
  traceRoundedRect(ctx, sofaX + sofaW * 0.1, sofaY, sofaW * 0.8, sofaH * 0.48, 6);
  ctx.fill();
};

const drawHeatmap = (
  ctx: CanvasRenderingContext2D,
  sim: ConvectionSimulation,
  bounds: RoomBounds
): void => {
  const { nx, ny, stride, temp } = sim.grid;
  const cellW = bounds.width / nx;
  const cellH = bounds.height / ny;

  for (let j = 1; j <= ny; j++) {
    const row = j * stride;
    const py = bounds.top + (j - 1) * cellH;
    for (let i = 1; i <= nx; i++) {
      const t = temp[row + i];
      const delta = Math.abs(t - 22);
      const alpha = Math.min(0.46, 0.07 + (delta / 22) * 0.38);
      const { r, g, b } = getTempRgb(t);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
      ctx.fillRect(bounds.left + (i - 1) * cellW, py, cellW + 0.8, cellH + 0.8);
    }
  }
};

const drawFlowArrows = (
  ctx: CanvasRenderingContext2D,
  sim: ConvectionSimulation,
  bounds: RoomBounds
): void => {
  const { nx, ny, stride, vx, vy, temp } = sim.grid;
  const cols = 8;
  const rows = 5;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let r = 0; r < rows; r++) {
    const normY = (r + 0.5) / rows;
    const cy = bounds.top + normY * bounds.height;
    for (let c = 0; c < cols; c++) {
      const normX = (c + 0.5) / cols;
      const cx = bounds.left + normX * bounds.width;

      const u = sampleGridField(vx, nx, ny, stride, normX, normY);
      const v = sampleGridField(vy, nx, ny, stride, normX, normY);
      const speed = Math.hypot(u, v);
      if (speed < 0.35) continue;

      const localTemp = sampleGridField(temp, nx, ny, stride, normX, normY);
      const angle = Math.atan2(v, u);
      const len = Math.min(24, 9 + speed * 2.1);
      const headLen = Math.min(7, len * 0.36);

      const x0 = cx - Math.cos(angle) * (len * 0.5);
      const y0 = cy - Math.sin(angle) * (len * 0.5);
      const x1 = cx + Math.cos(angle) * (len * 0.5);
      const y1 = cy + Math.sin(angle) * (len * 0.5);

      ctx.strokeStyle = getTempColor(localTemp, 0.72);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(
        x1 - Math.cos(angle - Math.PI / 6) * headLen,
        y1 - Math.sin(angle - Math.PI / 6) * headLen
      );
      ctx.moveTo(x1, y1);
      ctx.lineTo(
        x1 - Math.cos(angle + Math.PI / 6) * headLen,
        y1 - Math.sin(angle + Math.PI / 6) * headLen
      );
      ctx.stroke();
    }
  }
};

const drawParticles = (
  ctx: CanvasRenderingContext2D,
  sim: ConvectionSimulation,
  bounds: RoomBounds
): void => {
  const radius = Math.max(2.2, Math.min(3.4, bounds.width * 0.0045));

  for (let i = 0; i < sim.particles.length; i++) {
    const p = sim.particles[i];
    const px = bounds.left + p.x * bounds.width;
    const py = bounds.top + p.y * bounds.height;
    const prevPx = bounds.left + p.prevX * bounds.width;
    const prevPy = bounds.top + p.prevY * bounds.height;
    const color = getTempColor(p.temp, 0.86);

    const dx = px - prevPx;
    const dy = py - prevPy;
    if (dx * dx + dy * dy > 0.4) {
      ctx.strokeStyle = getTempColor(p.temp, 0.45);
      ctx.lineWidth = Math.max(1.2, radius * 0.7);
      ctx.beginPath();
      ctx.moveTo(prevPx, prevPy);
      ctx.lineTo(px, py);
      ctx.stroke();
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }
};

const drawThermometerStrip = (
  ctx: CanvasRenderingContext2D,
  sim: ConvectionSimulation,
  bounds: RoomBounds,
  width: number,
  options: RenderOptions
): void => {
  const zones = sampleZoneTemperatures(sim.grid);
  const rightAreaX = bounds.left + bounds.width;
  const rightAreaW = width - rightAreaX;
  const railX = rightAreaX + Math.min(16, rightAreaW * 0.2);

  // Vertical probe rail
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(railX, bounds.top + bounds.height * 0.14);
  ctx.lineTo(railX, bounds.top + bounds.height * 0.86);
  ctx.stroke();

  const probes = [
    { label: options.labels.top, temp: zones.top, yRatio: 0.15 },
    { label: options.labels.mid, temp: zones.middle, yRatio: 0.5 },
    { label: options.labels.floor, temp: zones.bottom, yRatio: 0.85 },
  ];

  const pillW = Math.max(42, rightAreaW - 14);
  const pillH = 34;
  const pillX = rightAreaX + Math.max(8, (rightAreaW - pillW) / 2);
  const compact = pillW < 54;

  for (const probe of probes) {
    const py = bounds.top + bounds.height * probe.yRatio;
    const color = getTempColor(probe.temp);

    // Connector dot inside room wall
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(bounds.left + bounds.width, py, 4, 0, Math.PI * 2);
    ctx.fill();

    // Temperature badge
    traceRoundedRect(ctx, pillX, py - pillH / 2, pillW, pillH, 8);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = compact ? '700 8px sans-serif' : '700 9px sans-serif';
    ctx.fillText(probe.label.toUpperCase(), pillX + pillW / 2, py - 7);

    ctx.fillStyle = '#f8fafc';
    ctx.font = compact ? '800 11px sans-serif' : '800 12px sans-serif';
    ctx.fillText(`${Math.round(probe.temp)}°C`, pillX + pillW / 2, py + 7);
  }
};

const drawAcUnit = (
  ctx: CanvasRenderingContext2D,
  app: ApplianceState,
  bounds: RoomBounds,
  options: RenderOptions
): void => {
  const { w, h } = getApplianceNormalizedSize('ac');
  const boxW = Math.max(66, w * bounds.width);
  const boxH = Math.max(32, h * bounds.height);
  const cx = bounds.left + app.x * bounds.width;
  const cy = bounds.top + app.y * bounds.height;
  const x = cx - boxW / 2;
  const y = cy - boxH / 2;
  const isSelected = options.selectedAppliance === 'ac' || options.draggingAppliance === 'ac';

  if (isSelected) {
    traceRoundedRect(ctx, x - 4, y - 4, boxW + 8, boxH + 8, 12);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // AC body
  traceRoundedRect(ctx, x, y, boxW, boxH, 8);
  ctx.fillStyle = app.isOn ? '#e0f2fe' : '#cbd5e1';
  ctx.fill();
  ctx.strokeStyle = app.isOn ? '#0284c7' : '#64748b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Intake grille lines
  ctx.strokeStyle = app.isOn ? '#7dd3fc' : '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + boxH * 0.28);
  ctx.lineTo(x + boxW - 18, y + boxH * 0.28);
  ctx.stroke();

  // Bottom vent louver
  ctx.fillStyle = app.isOn ? '#0369a1' : '#64748b';
  ctx.fillRect(x + 8, y + boxH * 0.68, boxW - 16, Math.max(3, boxH * 0.14));

  // Status LED
  ctx.fillStyle = app.isOn ? '#38bdf8' : '#64748b';
  ctx.beginPath();
  ctx.arc(x + boxW - 10, y + boxH * 0.3, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Cool breeze ticks when active
  if (app.isOn) {
    const dir = app.x >= 0.5 ? -1 : 1;
    const pulse = (options.timeSec * 2.4) % 1;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(0.8 - pulse * 0.5).toFixed(2)})`;
    ctx.lineWidth = 2;
    for (let k = -1; k <= 1; k++) {
      const startX = cx + dir * (boxW * 0.28) + dir * pulse * 10;
      const startY = cy + boxH * 0.58 + k * 4;
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(startX + dir * 10, startY + 4);
      ctx.stroke();
    }
  }

  // Compact badge below or above AC
  const badgeY = cy < bounds.top + bounds.height * 0.22 ? y + boxH + 11 : y - 10;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = app.isOn ? '#bae6fd' : '#94a3b8';
  ctx.font = '800 10px sans-serif';
  const statusText = app.isOn ? `${Math.round(app.temp)}°C` : options.labels.off;
  ctx.fillText(`${options.labels.ac} · ${statusText}`, cx, badgeY);
};

const drawStoveUnit = (
  ctx: CanvasRenderingContext2D,
  app: ApplianceState,
  bounds: RoomBounds,
  options: RenderOptions
): void => {
  const { w, h } = getApplianceNormalizedSize('stove');
  const boxW = Math.max(52, w * bounds.width);
  const boxH = Math.max(46, h * bounds.height);
  const cx = bounds.left + app.x * bounds.width;
  const cy = bounds.top + app.y * bounds.height;
  const x = cx - boxW / 2;
  const y = cy - boxH / 2;
  const isSelected = options.selectedAppliance === 'stove' || options.draggingAppliance === 'stove';

  if (isSelected) {
    traceRoundedRect(ctx, x - 4, y - 4, boxW + 8, boxH + 8, 12);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Top hotplate
  ctx.fillStyle = app.isOn ? '#f97316' : '#64748b';
  ctx.fillRect(x + 4, y, boxW - 8, Math.max(4, boxH * 0.1));

  // Stove body
  traceRoundedRect(ctx, x, y + boxH * 0.08, boxW, boxH * 0.82, 7);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.strokeStyle = app.isOn ? '#fb923c' : '#64748b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Legs
  const legW = Math.max(4, boxW * 0.12);
  const legH = Math.max(4, boxH * 0.1);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x + boxW * 0.14, y + boxH - legH, legW, legH);
  ctx.fillRect(x + boxW * 0.86 - legW, y + boxH - legH, legW, legH);

  // Firebox window
  const winW = boxW * 0.62;
  const winH = boxH * 0.44;
  const winX = cx - winW / 2;
  const winY = y + boxH * 0.28;
  traceRoundedRect(ctx, winX, winY, winW, winH, 4);
  ctx.fillStyle = app.isOn ? '#7c2d12' : '#1e293b';
  ctx.fill();

  if (app.isOn) {
    const flicker = Math.sin(options.timeSec * 8) * 1.6;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(winX + winW * 0.2, winY + winH - 2);
    ctx.lineTo(winX + winW * 0.36, winY + 4 + flicker);
    ctx.lineTo(winX + winW * 0.52, winY + winH - 2);
    ctx.lineTo(winX + winW * 0.68, winY + 3 - flicker);
    ctx.lineTo(winX + winW * 0.82, winY + winH - 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(winX + winW * 0.34, winY + winH - 2);
    ctx.lineTo(winX + winW * 0.5, winY + winH * 0.38 - flicker * 0.5);
    ctx.lineTo(winX + winW * 0.66, winY + winH - 2);
    ctx.closePath();
    ctx.fill();
  }

  // Compact badge above or below Stove
  const badgeY = cy > bounds.top + bounds.height * 0.78 ? y - 10 : y + boxH + 11;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = app.isOn ? '#fed7aa' : '#94a3b8';
  ctx.font = '800 10px sans-serif';
  const statusText = app.isOn ? `${Math.round(app.temp)}°C` : options.labels.off;
  ctx.fillText(`${options.labels.stove} · ${statusText}`, cx, badgeY);
};

export const drawConvectionCanvas = (
  ctx: CanvasRenderingContext2D,
  sim: ConvectionSimulation,
  width: number,
  height: number,
  options: RenderOptions
): void => {
  if (width <= 0 || height <= 0) return;

  const bounds = getRoomBounds(width, height);

  drawRoomBackdrop(ctx, bounds, width, height);

  if (options.showHeatmap) {
    drawHeatmap(ctx, sim, bounds);
  }

  if (options.showArrows) {
    drawFlowArrows(ctx, sim, bounds);
  }

  if (options.showParticles) {
    drawParticles(ctx, sim, bounds);
  }

  // Room outer walls
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.strokeRect(bounds.left, bounds.top, bounds.width, bounds.height);

  drawThermometerStrip(ctx, sim, bounds, width, options);
  drawStoveUnit(ctx, sim.appliances.stove, bounds, options);
  drawAcUnit(ctx, sim.appliances.ac, bounds, options);
};
