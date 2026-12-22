export type GamePhase = 'START' | 'PLAYING' | 'GAMEOVER';
export type ObstacleKind = 'small' | 'large' | 'group' | 'bird';

export interface RexState {
  x: number;
  y: number;
  width: number;
  height: number;
  vy: number;
  isJumping: boolean;
  isDucking: boolean;
  frame: number;
  frameTimer: number;
  jumpBufferMs: number;
}

export interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  kind: ObstacleKind;
  wingPhase: number;
}

export interface Cloud {
  x: number;
  y: number;
  width: number;
  speed: number;
}

export interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  size: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  opacity: number;
  speed: number;
}

export interface ClassRexWorld {
  phase: GamePhase;
  rex: RexState;
  obstacles: Obstacle[];
  clouds: Cloud[];
  particles: DustParticle[];
  stars: Star[];
  speed: number;
  distancePoints: number;
  lastMilestone: number;
  groundOffset: number;
  nextObstacleDist: number;
  cloudTimer: number;
  dustTimer: number;
  shakeFrames: number;
}

export interface StepOutcome {
  didLand: boolean;
  didCrash: boolean;
  milestoneHit: boolean;
  score: number;
  speedMultiplier: number;
}

export const GAME_WIDTH = 900;
export const GAME_HEIGHT = 360;
export const GROUND_Y = 304;
export const REX_STAND_WIDTH = 48;
export const REX_STAND_HEIGHT = 52;
export const REX_DUCK_WIDTH = 62;
export const REX_DUCK_HEIGHT = 30;
export const INITIAL_SPEED = 5.5;
export const MAX_SPEED = 14.5;
const GRAVITY = 0.65;
const FAST_FALL_MULT = 2.4;
const JUMP_FORCE = -12.8;
const SPEED_INCREMENT = 0.0018;
const JUMP_BUFFER_MS = 110;

const createStars = (): Star[] =>
  Array.from({ length: 48 }, () => ({
    x: Math.random() * GAME_WIDTH,
    y: 16 + Math.random() * (GROUND_Y * 0.6),
    size: 1 + Math.random() * 1.5,
    opacity: 0.4 + Math.random() * 0.6,
    speed: 0.12 + Math.random() * 0.25,
  }));

const createInitialClouds = (): Cloud[] => [
  { x: 220, y: 65, width: 58, speed: 0.6 },
  { x: 560, y: 95, width: 72, speed: 0.85 },
  { x: 820, y: 52, width: 54, speed: 0.5 },
];

/** Creates a fresh ClassRex world ready for the Start or Playing screen. */
export const createInitialWorld = (phase: GamePhase = 'START'): ClassRexWorld => ({
  phase,
  rex: {
    x: 64,
    y: GROUND_Y - REX_STAND_HEIGHT,
    width: REX_STAND_WIDTH,
    height: REX_STAND_HEIGHT,
    vy: 0,
    isJumping: false,
    isDucking: false,
    frame: 0,
    frameTimer: 0,
    jumpBufferMs: 0,
  },
  obstacles: [],
  clouds: createInitialClouds(),
  particles: [],
  stars: createStars(),
  speed: INITIAL_SPEED,
  distancePoints: 0,
  lastMilestone: 0,
  groundOffset: 0,
  nextObstacleDist: 280,
  cloudTimer: 0,
  dustTimer: 0,
  shakeFrames: 0,
});

/** Computes 0 (daytime) to 1 (nighttime) smoothly, always starting in daylight at score 0. */
export const computeNightFactor = (score: number): number => {
  const cycleDuration = 600;
  const pos = ((score % cycleDuration) + cycleDuration) % cycleDuration;
  if (pos < 250) return 0;
  if (pos < 320) return (pos - 250) / 70;
  if (pos < 520) return 1;
  if (pos < 590) return 1 - (pos - 520) / 70;
  return 0;
};

const spawnDust = (world: ClassRexWorld, x: number, y: number, count: number): void => {
  for (let i = 0; i < count; i++) {
    world.particles.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y - Math.random() * 4,
      vx: (Math.random() - 0.5) * 1.8 - world.speed * 0.18,
      vy: -Math.random() * 1.8 - 0.3,
      life: 1,
      decay: 0.03 + Math.random() * 0.03,
      size: 2.5 + Math.random() * 3.5,
    });
  }
};

/** Attempts to make Rex jump, or buffers the jump briefly if near landing. Returns true if jumped now. */
export const triggerJump = (world: ClassRexWorld): boolean => {
  if (world.phase !== 'PLAYING') return false;
  if (!world.rex.isJumping) {
    world.rex.vy = JUMP_FORCE;
    world.rex.isJumping = true;
    world.rex.isDucking = false;
    world.rex.width = REX_STAND_WIDTH;
    world.rex.height = REX_STAND_HEIGHT;
    world.rex.jumpBufferMs = 0;
    spawnDust(world, world.rex.x + world.rex.width * 0.4, GROUND_Y, 10);
    return true;
  }
  world.rex.jumpBufferMs = JUMP_BUFFER_MS;
  return false;
};

/** Updates Rex's ducking / fast-fall posture. */
export const setDucking = (world: ClassRexWorld, ducking: boolean): void => {
  if (world.phase !== 'PLAYING') return;
  world.rex.isDucking = ducking;
  if (!world.rex.isJumping) {
    if (ducking) {
      world.rex.width = REX_DUCK_WIDTH;
      world.rex.height = REX_DUCK_HEIGHT;
      world.rex.y = GROUND_Y - REX_DUCK_HEIGHT;
    } else {
      world.rex.width = REX_STAND_WIDTH;
      world.rex.height = REX_STAND_HEIGHT;
      world.rex.y = GROUND_Y - REX_STAND_HEIGHT;
    }
  }
};

const spawnObstacle = (world: ClassRexWorld, score: number): void => {
  const roll = Math.random();
  let kind: ObstacleKind = 'small';
  if (score >= 150 && roll > 0.78) {
    kind = 'bird';
  } else if (roll > 0.52) {
    kind = 'group';
  } else if (roll > 0.25) {
    kind = 'large';
  }

  if (kind === 'bird') {
    const highFlight = Math.random() > 0.45;
    const height = 28;
    const y = highFlight ? GROUND_Y - 72 : GROUND_Y - 40;
    world.obstacles.push({
      x: GAME_WIDTH + 20,
      y,
      width: 44,
      height,
      kind,
      wingPhase: 0,
    });
    return;
  }

  const width = kind === 'group' ? 66 : kind === 'large' ? 36 : 26;
  const height = kind === 'large' ? 66 : kind === 'group' ? 48 : 46;

  world.obstacles.push({
    x: GAME_WIDTH + 20,
    y: GROUND_Y - height,
    width,
    height,
    kind,
    wingPhase: 0,
  });
};

/** Advances the ClassRex simulation by `deltaMs` (normalized to 60fps). */
export const stepWorld = (world: ClassRexWorld, deltaMs: number): StepOutcome => {
  const clampedMs = Math.min(Math.max(deltaMs, 0), 50);
  const dt = clampedMs / 16.667;

  if (world.shakeFrames > 0) {
    world.shakeFrames = Math.max(0, world.shakeFrames - 0.8 * dt);
  }

  if (world.phase !== 'PLAYING') {
    const score = Math.floor(world.distancePoints);
    return {
      didLand: false,
      didCrash: false,
      milestoneHit: false,
      score,
      speedMultiplier: Number((world.speed / INITIAL_SPEED).toFixed(1)),
    };
  }

  let didLand = false;
  let didCrash = false;

  if (world.rex.jumpBufferMs > 0) {
    world.rex.jumpBufferMs = Math.max(0, world.rex.jumpBufferMs - clampedMs);
  }

  const gravityStep = world.rex.isDucking && world.rex.isJumping ? GRAVITY * FAST_FALL_MULT : GRAVITY;
  world.rex.vy += gravityStep * dt;
  world.rex.y += world.rex.vy * dt;

  const targetStandHeight = world.rex.isDucking ? REX_DUCK_HEIGHT : REX_STAND_HEIGHT;
  const targetStandWidth = world.rex.isDucking ? REX_DUCK_WIDTH : REX_STAND_WIDTH;

  if (world.rex.y >= GROUND_Y - targetStandHeight) {
    if (world.rex.isJumping) {
      didLand = true;
      spawnDust(world, world.rex.x + world.rex.width / 2, GROUND_Y, 7);
    }
    world.rex.width = targetStandWidth;
    world.rex.height = targetStandHeight;
    world.rex.y = GROUND_Y - targetStandHeight;
    world.rex.vy = 0;
    world.rex.isJumping = false;

    if (world.rex.jumpBufferMs > 0) {
      triggerJump(world);
    }
  }

  world.rex.frameTimer += dt;
  if (world.rex.frameTimer >= 5.5) {
    world.rex.frame = (world.rex.frame + 1) % 2;
    world.rex.frameTimer = 0;
  }

  world.dustTimer += dt;
  if (!world.rex.isJumping && world.dustTimer >= 7) {
    world.dustTimer = 0;
    spawnDust(world, world.rex.x + 8, GROUND_Y, 1);
  }

  world.speed = Math.min(MAX_SPEED, world.speed + SPEED_INCREMENT * dt);
  world.groundOffset = (world.groundOffset + world.speed * dt) % 60;

  world.particles.forEach((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= p.decay * dt;
  });
  world.particles = world.particles.filter((p) => p.life > 0);

  const currentScore = Math.floor(world.distancePoints);
  world.nextObstacleDist -= world.speed * dt;
  if (world.nextObstacleDist <= 0) {
    spawnObstacle(world, currentScore);
    const minGap = Math.max(250, world.speed * 42);
    world.nextObstacleDist = minGap + Math.random() * 230;
  }

  world.obstacles.forEach((obs) => {
    obs.x -= world.speed * dt;
    if (obs.kind === 'bird') {
      obs.wingPhase += 0.16 * dt;
    }
  });
  world.obstacles = world.obstacles.filter((obs) => obs.x + obs.width > -20);

  // Forgiving hitbox padding so fair near-misses feel great
  const padX = 10;
  const padY = 8;
  for (const obs of world.obstacles) {
    const obsPad = obs.kind === 'bird' ? 6 : 7;
    if (
      world.rex.x + padX < obs.x + obs.width - obsPad &&
      world.rex.x + world.rex.width - padX > obs.x + obsPad &&
      world.rex.y + padY < obs.y + obs.height - obsPad &&
      world.rex.y + world.rex.height - padY > obs.y + obsPad
    ) {
      world.phase = 'GAMEOVER';
      world.shakeFrames = 14;
      spawnDust(world, world.rex.x + world.rex.width, world.rex.y + world.rex.height * 0.5, 18);
      didCrash = true;
      break;
    }
  }

  world.cloudTimer += dt;
  if (world.cloudTimer >= 130) {
    world.cloudTimer = 0;
    world.clouds.push({
      x: GAME_WIDTH + 40,
      y: 38 + Math.random() * 105,
      width: 48 + Math.random() * 34,
      speed: 0.45 + Math.random() * 0.75,
    });
  }
  world.clouds.forEach((cloud) => {
    cloud.x -= (cloud.speed + world.speed * 0.08) * dt;
  });
  world.clouds = world.clouds.filter((cloud) => cloud.x + cloud.width > -20);

  world.stars.forEach((star) => {
    star.x -= (star.speed + world.speed * 0.04) * dt;
    if (star.x < 0) {
      star.x = GAME_WIDTH;
      star.y = 16 + Math.random() * (GROUND_Y * 0.6);
    }
  });

  if (!didCrash) {
    world.distancePoints += (world.speed / INITIAL_SPEED) * 0.16 * dt;
  }

  const nextScore = Math.floor(world.distancePoints);
  const milestoneBucket = Math.floor(nextScore / 100);
  const milestoneHit = milestoneBucket > world.lastMilestone && nextScore >= 100;
  if (milestoneHit) {
    world.lastMilestone = milestoneBucket;
  }

  return {
    didLand,
    didCrash,
    milestoneHit,
    score: nextScore,
    speedMultiplier: Number((world.speed / INITIAL_SPEED).toFixed(1)),
  };
};

const drawRexSprite = (ctx: CanvasRenderingContext2D, rex: RexState): void => {
  ctx.save();
  if (rex.isDucking && !rex.isJumping) {
    const p = rex.height / 12;
    ctx.translate(rex.x, rex.y);

    // Body + tail (low profile)
    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, 3 * p, 5 * p, 3 * p);
    ctx.fillRect(4 * p, 2 * p, 12 * p, 7 * p);
    // Head forward
    ctx.fillRect(15 * p, 1 * p, 8 * p, 7 * p);
    // Graduation cap
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(14 * p, -1 * p, 10 * p, 2 * p);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(22 * p, 1 * p, 1.5 * p, 3 * p);
    // Eye
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18 * p, 2.5 * p, 2 * p, 2 * p);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(19 * p, 2.5 * p, 1 * p, 1.5 * p);
    // Legs
    ctx.fillStyle = '#064e3b';
    if (rex.frame === 0) {
      ctx.fillRect(7 * p, 9 * p, 2 * p, 3 * p);
      ctx.fillRect(12 * p, 9 * p, 2 * p, 1.5 * p);
    } else {
      ctx.fillRect(7 * p, 9 * p, 2 * p, 1.5 * p);
      ctx.fillRect(12 * p, 9 * p, 2 * p, 3 * p);
    }
    ctx.restore();
    return;
  }

  const p = rex.height / 20;
  ctx.translate(rex.x + rex.width / 2, rex.y + rex.height / 2);
  if (rex.isJumping) {
    const rot = Math.min(Math.max(rex.vy * 0.025, -0.18), 0.18);
    ctx.rotate(rot);
  }
  ctx.translate(-rex.width / 2, -rex.height / 2);

  const primary = '#10b981';
  const secondary = '#059669';
  const dark = '#064e3b';

  // Head
  ctx.fillStyle = primary;
  ctx.fillRect(10 * p, 0, 9 * p, 8 * p);
  ctx.fillRect(19 * p, 2 * p, 1 * p, 5 * p);

  // Graduation cap + tassel
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(8 * p, -3 * p, 13 * p, 2 * p);
  ctx.fillRect(11 * p, -1 * p, 7 * p, 1 * p);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(20 * p, -1 * p, 1 * p, 3 * p);
  ctx.fillRect(20 * p, 2 * p, 2 * p, 2 * p);

  // Eye
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(12.5 * p, 1.5 * p, 2 * p, 2 * p);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(13.8 * p, 1.5 * p, 1 * p, 1.5 * p);

  // Body, tail & tiny arms
  ctx.fillStyle = primary;
  ctx.fillRect(10 * p, 8 * p, 4 * p, 3 * p);
  ctx.fillRect(2 * p, 10 * p, 10 * p, 6 * p);
  ctx.fillRect(4 * p, 16 * p, 7 * p, 1 * p);
  ctx.fillRect(0, 10 * p, 2 * p, 4 * p);
  ctx.fillRect(12 * p, 11 * p, 2.5 * p, 1 * p);
  ctx.fillRect(13.5 * p, 12 * p, 1 * p, 1 * p);

  // Back spikes
  ctx.fillStyle = secondary;
  ctx.fillRect(2 * p, 9 * p, 2 * p, 1 * p);
  ctx.fillRect(5 * p, 9 * p, 2 * p, 1 * p);
  ctx.fillRect(8 * p, 9 * p, 2 * p, 1 * p);

  // Legs
  ctx.fillStyle = dark;
  if (rex.isJumping) {
    ctx.fillRect(5 * p, 17 * p, 2 * p, 3 * p);
    ctx.fillRect(9 * p, 17 * p, 2 * p, 3 * p);
  } else if (rex.frame === 0) {
    ctx.fillRect(5 * p, 17 * p, 2 * p, 3 * p);
    ctx.fillRect(9 * p, 16 * p, 2 * p, 2 * p);
  } else {
    ctx.fillRect(5 * p, 16 * p, 2 * p, 2 * p);
    ctx.fillRect(9 * p, 17 * p, 2 * p, 3 * p);
  }

  ctx.restore();
};

const drawCactusObstacle = (ctx: CanvasRenderingContext2D, obs: Obstacle): void => {
  ctx.save();
  ctx.translate(obs.x, obs.y);
  ctx.fillStyle = '#065f46';

  const drawSingle = (ox: number, oy: number, w: number, h: number) => {
    const pw = w / 6;
    const ph = h / 20;
    ctx.fillRect(ox + 2 * pw, oy, 2 * pw, h);
    ctx.fillRect(ox, oy + 4 * ph, pw, 6 * ph);
    ctx.fillRect(ox, oy + 9 * ph, 2 * pw, pw);
    ctx.fillRect(ox + 5 * pw, oy + 2 * ph, pw, 5 * ph);
    ctx.fillRect(ox + 4 * pw, oy + 6 * ph, 2 * pw, pw);
  };

  if (obs.kind === 'group') {
    drawSingle(0, 6, obs.width * 0.44, obs.height - 6);
    drawSingle(obs.width * 0.52, 0, obs.width * 0.48, obs.height);
  } else {
    drawSingle(0, 0, obs.width, obs.height);
  }
  ctx.restore();
};

const drawBirdObstacle = (ctx: CanvasRenderingContext2D, obs: Obstacle): void => {
  ctx.save();
  ctx.translate(obs.x, obs.y);
  const flapUp = Math.sin(obs.wingPhase) >= 0;

  ctx.fillStyle = '#475569';
  // Body & beak
  ctx.fillRect(8, 12, 24, 8);
  ctx.fillRect(0, 10, 10, 5);
  ctx.fillRect(30, 14, 12, 4);
  // Wing
  ctx.fillStyle = '#334155';
  if (flapUp) {
    ctx.fillRect(14, 0, 12, 12);
  } else {
    ctx.fillRect(14, 18, 12, 10);
  }
  ctx.restore();
};

const drawCloud = (ctx: CanvasRenderingContext2D, cloud: Cloud, nightFactor: number): void => {
  const p = cloud.width / 12;
  ctx.save();
  ctx.fillStyle =
    nightFactor > 0.5 ? 'rgba(148, 163, 184, 0.25)' : 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(cloud.x + 2 * p, cloud.y + 2 * p, 8 * p, 4 * p);
  ctx.fillRect(cloud.x + 4 * p, cloud.y, 6 * p, 2 * p);
  ctx.fillRect(cloud.x, cloud.y + 3 * p, 2 * p, 2 * p);
  ctx.fillRect(cloud.x + 10 * p, cloud.y + 3 * p, 2 * p, 2 * p);
  ctx.restore();
};

/** Renders the ClassRex world scaled cleanly into any responsive canvas dimensions. */
export const drawWorld = (
  ctx: CanvasRenderingContext2D,
  world: ClassRexWorld,
  canvasWidth: number,
  canvasHeight: number
): void => {
  const score = Math.floor(world.distancePoints);
  const nightFactor = computeNightFactor(score);

  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Full-canvas sky gradient (bright sky-blue during day, deep night overlay after 250 pts)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  skyGrad.addColorStop(0, '#bae6fd');
  skyGrad.addColorStop(0.7, '#e0f2fe');
  skyGrad.addColorStop(1, '#fef3c7');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  if (nightFactor > 0) {
    ctx.fillStyle = `rgba(15, 23, 42, ${nightFactor * 0.9})`;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  const scale = Math.min(canvasWidth / GAME_WIDTH, canvasHeight / GAME_HEIGHT);
  const offsetX = (canvasWidth - GAME_WIDTH * scale) / 2;
  const offsetY = (canvasHeight - GAME_HEIGHT * scale) / 2;

  ctx.save();
  if (world.shakeFrames > 0) {
    ctx.translate(
      (Math.random() - 0.5) * world.shakeFrames,
      (Math.random() - 0.5) * world.shakeFrames
    );
  }
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Sun (day) & Stars/Moon (night)
  if (nightFactor < 0.85) {
    ctx.fillStyle = `rgba(251, 191, 36, ${1 - nightFactor})`;
    ctx.beginPath();
    ctx.arc(GAME_WIDTH - 120, 74, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  if (nightFactor > 0.05) {
    world.stars.forEach((star) => {
      ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity * nightFactor})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = `rgba(253, 224, 71, ${nightFactor})`;
    ctx.beginPath();
    ctx.arc(GAME_WIDTH - 120, 74, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(15, 23, 42, ${nightFactor * 0.92})`;
    ctx.beginPath();
    ctx.arc(GAME_WIDTH - 112, 68, 19, 0, Math.PI * 2);
    ctx.fill();
  }

  world.clouds.forEach((cloud) => drawCloud(ctx, cloud, nightFactor));

  // Ground fill across full visible width
  const localLeft = -offsetX / scale;
  const localRight = (canvasWidth - offsetX) / scale;
  const localBottom = (canvasHeight - offsetY) / scale;
  ctx.fillStyle = nightFactor > 0.5 ? '#1e293b' : '#fde68a';
  ctx.fillRect(localLeft, GROUND_Y, localRight - localLeft, Math.max(80, localBottom - GROUND_Y));

  ctx.strokeStyle = nightFactor > 0.5 ? '#475569' : '#d97706';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(localLeft, GROUND_Y);
  ctx.lineTo(localRight, GROUND_Y);
  ctx.stroke();

  // Scrolling ground pebbles
  ctx.fillStyle = nightFactor > 0.5 ? '#475569' : '#b45309';
  for (let x = -60; x < GAME_WIDTH + 60; x += 60) {
    const px = x - world.groundOffset;
    ctx.fillRect(px + 12, GROUND_Y + 10, 6, 3);
    ctx.fillRect(px + 38, GROUND_Y + 20, 4, 2);
  }

  // Dust particles
  world.particles.forEach((p) => {
    ctx.fillStyle = `rgba(148, 163, 184, ${Math.max(0, p.life)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });

  // Obstacles
  world.obstacles.forEach((obs) => {
    if (obs.kind === 'bird') {
      drawBirdObstacle(ctx, obs);
    } else {
      drawCactusObstacle(ctx, obs);
    }
  });

  drawRexSprite(ctx, world.rex);

  ctx.restore();
};
