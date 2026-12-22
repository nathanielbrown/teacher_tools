export interface FireworkPellet {
  x: number;
  y: number;
  vy: number;
  color: string;
  secondary: string;
  chemicalId: string;
  size: number;
  hasBurst: boolean;
}

export interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  secondary: string;
  alpha: number;
  decay: number;
  radius: number;
}

export interface FlameTarget {
  x: number;
  y: number;
  burnerHeight: number;
  flameHeight: number;
}

const EXPLOSION_SPARK_COUNT = 56;

/** Calculates responsive burner & flame geometry so pellets always hit the flame tip. */
export const getFlameTarget = (width: number, height: number): FlameTarget => {
  const burnerHeight = Math.max(58, Math.min(104, height * 0.21));
  const flameHeight = Math.max(54, Math.min(92, height * 0.19));
  return {
    x: width / 2,
    y: height - burnerHeight - flameHeight * 0.52,
    burnerHeight,
    flameHeight,
  };
};

/** Creates a chemical pellet falling into the burner flame from `startX, startY`. */
export const createPellet = (
  x: number,
  y: number,
  color: string,
  secondary: string,
  chemicalId: string
): FireworkPellet => ({
  x,
  y,
  vy: 2.5,
  color,
  secondary,
  chemicalId,
  size: 16,
  hasBurst: false,
});

/** Creates a radial firework burst of primary and secondary sparks. */
export const createBurstSparks = (
  x: number,
  y: number,
  color: string,
  secondary: string
): FireworkSpark[] =>
  Array.from({ length: EXPLOSION_SPARK_COUNT }, (_, idx) => {
    const angle = (idx / EXPLOSION_SPARK_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const speed = 2.2 + Math.random() * 5.2;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2.6,
      color: idx % 3 === 0 ? secondary : color,
      secondary,
      alpha: 1,
      decay: 0.011 + Math.random() * 0.012,
      radius: 2.5 + Math.random() * 3.5,
    };
  });

/** Advances pellets and sparks using delta-time normalization (no shadows). */
export const stepFireworks = (
  pellets: FireworkPellet[],
  sparks: FireworkSpark[],
  width: number,
  height: number,
  deltaMs: number,
  slowMotion: boolean
): {
  pellets: FireworkPellet[];
  sparks: FireworkSpark[];
  bursts: Array<{ x: number; y: number; color: string; secondary: string }>;
} => {
  const clampedMs = Math.min(Math.max(deltaMs, 0), 50);
  const dt = (clampedMs / 16.667) * (slowMotion ? 0.4 : 1);
  const target = getFlameTarget(width, height);

  const bursts: Array<{ x: number; y: number; color: string; secondary: string }> = [];
  const activePellets: FireworkPellet[] = [];

  for (const pellet of pellets) {
    const nextVy = pellet.vy + 0.35 * dt;
    const nextY = pellet.y + nextVy * dt;
    const nextX = pellet.x + (target.x - pellet.x) * 0.08 * dt;

    if (nextY >= target.y) {
      bursts.push({
        x: target.x,
        y: target.y - 16,
        color: pellet.color,
        secondary: pellet.secondary,
      });
    } else {
      activePellets.push({
        ...pellet,
        x: nextX,
        y: nextY,
        vy: nextVy,
      });
    }
  }

  const nextSparks: FireworkSpark[] = [];
  for (const spark of sparks) {
    const friction = Math.pow(0.982, dt);
    const vx = spark.vx * friction;
    const vy = spark.vy * friction + 0.13 * dt;
    const alpha = spark.alpha - spark.decay * dt;
    if (alpha > 0.02) {
      nextSparks.push({
        ...spark,
        vx,
        vy,
        x: spark.x + vx * dt,
        y: spark.y + vy * dt,
        alpha,
      });
    }
  }

  for (const burst of bursts) {
    nextSparks.push(...createBurstSparks(burst.x, burst.y, burst.color, burst.secondary));
  }

  return { pellets: activePellets, sparks: nextSparks, bursts };
};

/** Draws the night lab sky, Bunsen burner, animated colored flame, pellets, and sparks. */
export const drawFireworksScene = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pellets: FireworkPellet[],
  sparks: FireworkSpark[],
  flameColor: string,
  secondaryColor: string,
  timeSec: number,
  flameBoost: number
): void => {
  // Trail fade in deep night sky
  ctx.fillStyle = 'rgba(6, 9, 24, 0.28)';
  ctx.fillRect(0, 0, width, height);

  const target = getFlameTarget(width, height);
  const cx = target.x;
  const burnerTop = height - target.burnerHeight;

  // Radial flame glow (uses gradient instead of forbidden ctx.shadowBlur)
  const glowRadius = target.flameHeight * (1.5 + flameBoost * 0.6);
  const glowGrad = ctx.createRadialGradient(
    cx,
    burnerTop - target.flameHeight * 0.45,
    4,
    cx,
    burnerTop - target.flameHeight * 0.45,
    glowRadius
  );
  glowGrad.addColorStop(0, `${flameColor}66`);
  glowGrad.addColorStop(0.5, `${flameColor}22`);
  glowGrad.addColorStop(1, 'rgba(6, 9, 24, 0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(cx, burnerTop - target.flameHeight * 0.45, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Outer flame
  const wobble = Math.sin(timeSec * 14) * 3.5;
  const flameH = target.flameHeight * (1 + flameBoost * 0.25 + Math.sin(timeSec * 18) * 0.05);
  const flameW = Math.max(18, Math.min(28, width * 0.035));

  ctx.fillStyle = flameColor;
  ctx.beginPath();
  ctx.moveTo(cx - flameW, burnerTop + 4);
  ctx.quadraticCurveTo(cx - flameW * 1.1, burnerTop - flameH * 0.45, cx + wobble, burnerTop - flameH);
  ctx.quadraticCurveTo(cx + flameW * 1.1, burnerTop - flameH * 0.45, cx + flameW, burnerTop + 4);
  ctx.closePath();
  ctx.fill();

  // Inner hot core
  ctx.fillStyle = secondaryColor;
  ctx.beginPath();
  ctx.moveTo(cx - flameW * 0.45, burnerTop + 2);
  ctx.quadraticCurveTo(
    cx - flameW * 0.5,
    burnerTop - flameH * 0.3,
    cx + wobble * 0.5,
    burnerTop - flameH * 0.58
  );
  ctx.quadraticCurveTo(cx + flameW * 0.5, burnerTop - flameH * 0.3, cx + flameW * 0.45, burnerTop + 2);
  ctx.closePath();
  ctx.fill();

  // Bunsen burner barrel & base
  const barrelW = Math.max(24, Math.min(38, width * 0.05));
  const baseW = barrelW * 2.4;
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - barrelW / 2, burnerTop, barrelW, target.burnerHeight - 10);
  ctx.fillStyle = '#475569';
  ctx.fillRect(cx - barrelW / 2 - 3, burnerTop, barrelW + 6, 8);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - baseW / 2, height - 16, baseW, 16);

  // Falling chemical pellets
  for (const pellet of pellets) {
    ctx.save();
    ctx.fillStyle = pellet.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.fillRect(
      pellet.x - pellet.size / 2,
      pellet.y - pellet.size / 2,
      pellet.size,
      pellet.size
    );
    ctx.strokeRect(
      pellet.x - pellet.size / 2,
      pellet.y - pellet.size / 2,
      pellet.size,
      pellet.size
    );
    ctx.restore();
  }

  // Firework sparks
  for (const spark of sparks) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, spark.alpha);
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};
