export const MIN_STRING_LENGTH = 0.5;
export const MAX_STRING_LENGTH = 2.0;

export interface StandingWaveParams {
  frequency: number; // Hz
  amplitude: number; // px units (15..65)
  waveSpeed: number; // m/s
  stringLengthMeters: number; // m (0.5..2.0)
}

export interface StandingWaveMetrics {
  wavelength: number;
  harmonic: number;
  nearestHarmonic: number;
  isResonant: boolean;
  k: number;
  omega: number;
  nodePositionsM: number[];
  antinodePositionsM: number[];
}

export interface WaveSample {
  incident: number;
  reflected: number;
  resultant: number;
  envelope: number;
}

export interface StandingWaveGeometry {
  padLeft: number;
  padRight: number;
  pxPerMeter: number;
  centerY: number;
  endX: number;
  ampScale: number;
}

/** Computes wavelength, harmonic ratio, resonance state, and exact node/antinode coordinates. */
export const calculateStandingWaveMetrics = (
  params: Pick<StandingWaveParams, 'frequency' | 'waveSpeed' | 'stringLengthMeters'>
): StandingWaveMetrics => {
  const safeFreq = Math.max(0.1, params.frequency);
  const safeSpeed = Math.max(0.1, params.waveSpeed);
  const length = Math.max(MIN_STRING_LENGTH, Math.min(MAX_STRING_LENGTH, params.stringLengthMeters));

  const wavelength = safeSpeed / safeFreq;
  const k = (2 * Math.PI) / wavelength;
  const omega = 2 * Math.PI * safeFreq;
  const harmonic = (2 * length * safeFreq) / safeSpeed;
  const nearestHarmonic = Math.max(1, Math.round(harmonic));
  const isResonant = Math.abs(harmonic - nearestHarmonic) < 0.06 && harmonic >= 0.94;

  const halfWave = wavelength / 2;
  const nodePositionsM: number[] = [];
  for (let m = 0; m < 40; m++) {
    const pos = length - m * halfWave;
    if (pos < -1e-4) break;
    nodePositionsM.push(Math.max(0, pos));
  }
  nodePositionsM.reverse();

  const antinodePositionsM: number[] = [];
  for (let m = 0; m < 40; m++) {
    const pos = length - (m + 0.5) * halfWave;
    if (pos < 0.01) break;
    antinodePositionsM.push(pos);
  }
  antinodePositionsM.reverse();

  return {
    wavelength,
    harmonic,
    nearestHarmonic,
    isResonant,
    k,
    omega,
    nodePositionsM,
    antinodePositionsM,
  };
};

/** Computes the exact resonant frequency (Hz) for harmonic `n`. */
export const getHarmonicFrequency = (
  n: number,
  waveSpeed: number,
  stringLengthMeters: number
): number => (n * waveSpeed) / (2 * stringLengthMeters);

/** Evaluates incident, reflected, resultant, and envelope displacements at position `xM` and time `t`. */
export const evaluateWaveAt = (
  xM: number,
  t: number,
  params: StandingWaveParams
): WaveSample => {
  const { k, omega } = calculateStandingWaveMetrics(params);
  const L = params.stringLengthMeters;
  const A = params.amplitude;
  const incident = A * Math.sin(k * xM - omega * t);
  const reflected = A * Math.sin(k * xM + omega * t - 2 * k * L);
  const resultant = incident + reflected;
  const envelope = Math.abs(2 * A * Math.sin(k * (xM - L)));
  return { incident, reflected, resultant, envelope };
};

/** Maps physical string meters to responsive canvas pixel coordinates. */
export const getCanvasGeometry = (
  width: number,
  height: number,
  stringLengthMeters: number
): StandingWaveGeometry => {
  const padLeft = Math.max(26, width * 0.055);
  const padRight = Math.max(36, width * 0.075);
  const maxSpan = Math.max(100, width - padLeft - padRight);
  const pxPerMeter = maxSpan / MAX_STRING_LENGTH;
  const endX = padLeft + stringLengthMeters * pxPerMeter;
  const ampScale = Math.max(0.45, Math.min(1.15, (height * 0.37) / 130));
  return {
    padLeft,
    padRight,
    pxPerMeter,
    centerY: height / 2,
    endX,
    ampScale,
  };
};

/** Converts a canvas X coordinate back into clamped string length in meters. */
export const pxToStringLength = (px: number, width: number, height: number): number => {
  const geo = getCanvasGeometry(width, height, MIN_STRING_LENGTH);
  const raw = (px - geo.padLeft) / geo.pxPerMeter;
  const rounded = Math.round(raw * 20) / 20;
  return Math.max(MIN_STRING_LENGTH, Math.min(MAX_STRING_LENGTH, rounded));
};

export interface StandingWaveDrawOptions {
  showComponents: boolean;
  showTrace: boolean;
  isDark: boolean;
  isDraggingHandle: boolean;
}

/** Draws the standing wave, component waves, exact nodes/antinodes, driver, and right clamp handle. */
export const drawStandingWaveCanvas = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  params: StandingWaveParams,
  options: StandingWaveDrawOptions
): void => {
  ctx.clearRect(0, 0, width, height);

  const metrics = calculateStandingWaveMetrics(params);
  const geo = getCanvasGeometry(width, height, params.stringLengthMeters);
  const { padLeft, pxPerMeter, centerY, endX, ampScale } = geo;
  const L = params.stringLengthMeters;

  const axisColor = options.isDark ? '#334155' : '#cbd5e1';
  const nodeGuideColor = options.isDark ? 'rgba(148, 163, 184, 0.35)' : 'rgba(148, 163, 184, 0.55)';
  const resultantColor = metrics.isResonant
    ? options.isDark
      ? '#38bdf8'
      : '#2563eb'
    : options.isDark
    ? '#f8fafc'
    : '#0f172a';
  const incidentColor = options.isDark ? 'rgba(129, 140, 248, 0.45)' : 'rgba(79, 70, 229, 0.3)';
  const reflectedColor = options.isDark ? 'rgba(52, 211, 153, 0.45)' : 'rgba(16, 185, 129, 0.3)';

  // Unused string track extension beyond clamp
  ctx.beginPath();
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = axisColor;
  ctx.lineWidth = 1.5;
  ctx.moveTo(endX, centerY);
  ctx.lineTo(padLeft + MAX_STRING_LENGTH * pxPerMeter, centerY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Active equilibrium axis
  ctx.beginPath();
  ctx.strokeStyle = axisColor;
  ctx.lineWidth = 2;
  ctx.moveTo(padLeft, centerY);
  ctx.lineTo(endX, centerY);
  ctx.stroke();

  // Exact Node guide lines + N/A markers
  if (options.showTrace) {
    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = nodeGuideColor;
    ctx.lineWidth = 1.5;
    for (const nodeM of metrics.nodePositionsM) {
      const nx = padLeft + nodeM * pxPerMeter;
      ctx.beginPath();
      ctx.moveTo(nx, centerY - 2 * params.amplitude * ampScale - 14);
      ctx.lineTo(nx, centerY + 2 * params.amplitude * ampScale + 14);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Shaded standing wave envelope
    const spanPx = Math.max(10, endX - padLeft);
    const stepPx = 3;
    ctx.fillStyle = options.isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(59, 130, 246, 0.07)';
    ctx.beginPath();
    for (let dx = 0; dx <= spanPx; dx += stepPx) {
      const xM = (dx / spanPx) * L;
      const env = evaluateWaveAt(xM, t, params).envelope * ampScale;
      if (dx === 0) ctx.moveTo(padLeft + dx, centerY - env);
      else ctx.lineTo(padLeft + dx, centerY - env);
    }
    for (let dx = spanPx; dx >= 0; dx -= stepPx) {
      const xM = (dx / spanPx) * L;
      const env = evaluateWaveAt(xM, t, params).envelope * ampScale;
      ctx.lineTo(padLeft + dx, centerY + env);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const spanPx = Math.max(10, endX - padLeft);
  const stepPx = 2;

  const traceCurve = (color: string, lineWidth: number, getY: (xM: number) => number) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    for (let dx = 0; dx <= spanPx; dx += stepPx) {
      const xM = (dx / spanPx) * L;
      const py = centerY + getY(xM) * ampScale;
      if (dx === 0) ctx.moveTo(padLeft + dx, py);
      else ctx.lineTo(padLeft + dx, py);
    }
    const endPy = centerY + getY(L) * ampScale;
    ctx.lineTo(endX, endPy);
    ctx.stroke();
  };

  if (options.showComponents) {
    traceCurve(incidentColor, 2, (xM) => evaluateWaveAt(xM, t, params).incident);
    traceCurve(reflectedColor, 2, (xM) => evaluateWaveAt(xM, t, params).reflected);
  }

  // Resultant standing wave
  traceCurve(resultantColor, 4, (xM) => evaluateWaveAt(xM, t, params).resultant);

  // Node & Antinode dots and labels
  if (options.showTrace) {
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';

    for (const nodeM of metrics.nodePositionsM) {
      const nx = padLeft + nodeM * pxPerMeter;
      ctx.beginPath();
      ctx.arc(nx, centerY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.fill();
      ctx.fillStyle = options.isDark ? '#fca5a5' : '#dc2626';
      ctx.fillText('N', nx, centerY - 12);
    }

    for (const antiM of metrics.antinodePositionsM) {
      const ax = padLeft + antiM * pxPerMeter;
      const env = evaluateWaveAt(antiM, t, params).envelope * ampScale;
      ctx.fillStyle = options.isDark ? '#93c5fd' : '#2563eb';
      ctx.fillText('A', ax, centerY - env - 8);
    }
  }

  // Left oscillating driver head
  const leftY = centerY + evaluateWaveAt(0, t, params).resultant * ampScale;
  ctx.fillStyle = '#6366f1';
  ctx.beginPath();
  ctx.arc(padLeft, leftY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Right fixed clamp + interactive drag handle
  ctx.strokeStyle = options.isDraggingHandle ? '#3b82f6' : '#64748b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(endX, centerY - 46);
  ctx.lineTo(endX, centerY + 46);
  ctx.stroke();

  ctx.fillStyle = options.isDraggingHandle ? '#2563eb' : '#3b82f6';
  ctx.beginPath();
  ctx.arc(endX, centerY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Handle grip arrows
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(endX - 5, centerY);
  ctx.lineTo(endX + 5, centerY);
  ctx.moveTo(endX - 3, centerY - 3);
  ctx.lineTo(endX - 6, centerY);
  ctx.lineTo(endX - 3, centerY + 3);
  ctx.moveTo(endX + 3, centerY - 3);
  ctx.lineTo(endX + 6, centerY);
  ctx.lineTo(endX + 3, centerY + 3);
  ctx.stroke();
};
