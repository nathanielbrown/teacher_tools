export const BORDER_MARGIN = 24;
export const MAX_GRASS = 200;
export const MAX_RABBITS = 120;
export const MAX_WOLVES = 36;

export const INITIAL_GRASS = 65;
export const INITIAL_RABBITS = 18;
export const INITIAL_WOLVES = 4;

export type EntityType = 'grass' | 'rabbit' | 'wolf';
export type EcosystemPreset = 'balanced' | 'rabbitBoom' | 'wolfPack';

export interface Point {
  x: number;
  y: number;
}

export interface Animal extends Point {
  energy: number;
  age: number;
  heading: number;
  cooldownTicks: number;
}

export interface Corpse extends Point {
  type: 'bone' | 'skull';
  ticksLeft: number;
}

export interface PopulationSnapshot {
  grass: number;
  rabbits: number;
  wolves: number;
}

export interface SimulationState {
  rabbits: Animal[];
  wolves: Animal[];
  grass: Point[];
  corpses: Corpse[];
  frameCount: number;
  grassTimer: number;
}

export interface EcosystemParams {
  speed: number;
  plantGrowthRate: number;
  rabbitReproductionChance: number;
  wolfReproductionChance: number;
}

export const SIM_CONFIG = {
  rabbit: {
    initialEnergy: 65,
    maxEnergy: 100,
    metabolism: 0.08,
    speed: 1.5,
    detectionRange: 140,
    fleeRange: 85,
    eatDistance: 18,
    eatGain: 28,
    reproThreshold: 76,
    reproCost: 34,
    maxAge: 2800,
  },
  wolf: {
    initialEnergy: 75,
    maxEnergy: 100,
    metabolism: 0.11,
    speed: 2.05,
    detectionRange: 190,
    eatDistance: 22,
    eatGain: 40,
    huntCooldown: 24,
    reproThreshold: 82,
    reproCost: 38,
    maxAge: 3600,
  },
} as const;

const PRESET_COUNTS: Record<EcosystemPreset, { grass: number; rabbits: number; wolves: number }> = {
  balanced: { grass: INITIAL_GRASS, rabbits: INITIAL_RABBITS, wolves: INITIAL_WOLVES },
  rabbitBoom: { grass: 95, rabbits: 36, wolves: 2 },
  wolfPack: { grass: 55, rabbits: 16, wolves: 9 },
};

const clampVal = (val: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, val));

export const createRandomPoint = (width: number, height: number): Point => {
  const safeW = Math.max(BORDER_MARGIN * 2 + 20, width);
  const safeH = Math.max(BORDER_MARGIN * 2 + 20, height);
  return {
    x: BORDER_MARGIN + Math.random() * (safeW - BORDER_MARGIN * 2),
    y: BORDER_MARGIN + Math.random() * (safeH - BORDER_MARGIN * 2),
  };
};

export const createAnimal = (
  initialEnergy: number,
  width: number,
  height: number,
  x?: number,
  y?: number
): Animal => {
  const pos =
    x !== undefined && y !== undefined
      ? {
          x: clampVal(x, BORDER_MARGIN, Math.max(BORDER_MARGIN, width - BORDER_MARGIN)),
          y: clampVal(y, BORDER_MARGIN, Math.max(BORDER_MARGIN, height - BORDER_MARGIN)),
        }
      : createRandomPoint(width, height);

  return {
    x: pos.x,
    y: pos.y,
    energy: initialEnergy,
    age: 0,
    heading: Math.random() * Math.PI * 2,
    cooldownTicks: 0,
  };
};

export const createInitialSimulation = (
  width = 800,
  height = 450,
  preset: EcosystemPreset = 'balanced'
): SimulationState => {
  const counts = PRESET_COUNTS[preset];
  return {
    rabbits: Array.from({ length: counts.rabbits }, () =>
      createAnimal(SIM_CONFIG.rabbit.initialEnergy, width, height)
    ),
    wolves: Array.from({ length: counts.wolves }, () =>
      createAnimal(SIM_CONFIG.wolf.initialEnergy, width, height)
    ),
    grass: Array.from({ length: counts.grass }, () => createRandomPoint(width, height)),
    corpses: [],
    frameCount: 0,
    grassTimer: 0,
  };
};

export const clampSimulationToBounds = (
  sim: SimulationState,
  width: number,
  height: number
): void => {
  const maxX = Math.max(BORDER_MARGIN + 10, width - BORDER_MARGIN);
  const maxY = Math.max(BORDER_MARGIN + 10, height - BORDER_MARGIN);

  for (const g of sim.grass) {
    g.x = clampVal(g.x, BORDER_MARGIN, maxX);
    g.y = clampVal(g.y, BORDER_MARGIN, maxY);
  }
  for (const r of sim.rabbits) {
    r.x = clampVal(r.x, BORDER_MARGIN, maxX);
    r.y = clampVal(r.y, BORDER_MARGIN, maxY);
  }
  for (const w of sim.wolves) {
    w.x = clampVal(w.x, BORDER_MARGIN, maxX);
    w.y = clampVal(w.y, BORDER_MARGIN, maxY);
  }
  for (const c of sim.corpses) {
    c.x = clampVal(c.x, BORDER_MARGIN, maxX);
    c.y = clampVal(c.y, BORDER_MARGIN, maxY);
  }
};

/**
 * Logistic grass growth scaled by plantGrowthRate (0% stops spontaneous growth completely).
 */
export const growGrass = (
  sim: SimulationState,
  plantGrowthRate: number,
  width: number,
  height: number
): void => {
  if (plantGrowthRate <= 0 || sim.grass.length >= MAX_GRASS) return;

  const capacityFactor = 1 - sim.grass.length / MAX_GRASS;
  const rateFactor = plantGrowthRate / 100;
  const baseSprouts = Math.max(1, Math.round(rateFactor * capacityFactor * 8));
  const maxAllowed = Math.min(MAX_GRASS - sim.grass.length, baseSprouts);
  const maxX = Math.max(BORDER_MARGIN + 10, width - BORDER_MARGIN);
  const maxY = Math.max(BORDER_MARGIN + 10, height - BORDER_MARGIN);

  for (let i = 0; i < maxAllowed; i++) {
    let candidate: Point;
    if (sim.grass.length > 0 && Math.random() < 0.72) {
      const parent = sim.grass[Math.floor(Math.random() * sim.grass.length)];
      const angle = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 44;
      candidate = {
        x: clampVal(parent.x + Math.cos(angle) * dist, BORDER_MARGIN, maxX),
        y: clampVal(parent.y + Math.sin(angle) * dist, BORDER_MARGIN, maxY),
      };
    } else {
      candidate = createRandomPoint(width, height);
    }

    const tooCrowded = sim.grass.some(
      (g) => Math.hypot(g.x - candidate.x, g.y - candidate.y) < 16
    );
    if (!tooCrowded) {
      sim.grass.push(candidate);
    }
  }
};

const moveWithWallBounce = (
  animal: Animal,
  speed: number,
  dt: number,
  width: number,
  height: number
): void => {
  animal.x += Math.cos(animal.heading) * speed * dt;
  animal.y += Math.sin(animal.heading) * speed * dt;

  const minX = BORDER_MARGIN;
  const maxX = Math.max(BORDER_MARGIN + 10, width - BORDER_MARGIN);
  const minY = BORDER_MARGIN;
  const maxY = Math.max(BORDER_MARGIN + 10, height - BORDER_MARGIN);

  if (animal.x <= minX) {
    animal.x = minX;
    animal.heading = Math.PI - animal.heading;
  } else if (animal.x >= maxX) {
    animal.x = maxX;
    animal.heading = Math.PI - animal.heading;
  }

  if (animal.y <= minY) {
    animal.y = minY;
    animal.heading = -animal.heading;
  } else if (animal.y >= maxY) {
    animal.y = maxY;
    animal.heading = -animal.heading;
  }
};

const findNearest = <T extends Point>(origin: Point, targets: T[], maxRange: number): T | null => {
  let nearest: T | null = null;
  let bestDist = maxRange;
  for (const item of targets) {
    const d = Math.hypot(origin.x - item.x, origin.y - item.y);
    if (d < bestDist) {
      bestDist = d;
      nearest = item;
    }
  }
  return nearest;
};

/**
 * Advances one frame of the ecosystem simulation using delta-time normalization.
 */
export const stepEcosystem = (
  sim: SimulationState,
  params: EcosystemParams,
  deltaMs = 16.67,
  width = 800,
  height = 450
): void => {
  const dt = (Math.min(deltaMs, 50) / 16.667) * Math.max(0.2, params.speed);
  sim.frameCount += 1;
  sim.grassTimer += dt;

  // Decomposers turn organic remains into new grass when plant growth is enabled
  const nextCorpses: Corpse[] = [];
  for (const corpse of sim.corpses) {
    corpse.ticksLeft -= dt;
    if (corpse.ticksLeft <= 0) {
      if (params.plantGrowthRate > 0 && sim.grass.length < MAX_GRASS) {
        sim.grass.push({ x: corpse.x, y: corpse.y });
      }
    } else {
      nextCorpses.push(corpse);
    }
  }
  sim.corpses = nextCorpses;

  if (sim.grassTimer >= 25) {
    sim.grassTimer = 0;
    growGrass(sim, params.plantGrowthRate, width, height);
  }

  // Step Rabbits (herbivores)
  const nextRabbits: Animal[] = [];
  const rabbitCfg = SIM_CONFIG.rabbit;

  for (const rabbit of sim.rabbits) {
    if (rabbit.cooldownTicks > 0) {
      rabbit.cooldownTicks = Math.max(0, rabbit.cooldownTicks - dt);
    }

    const threat = findNearest(rabbit, sim.wolves, rabbitCfg.fleeRange);
    if (threat) {
      rabbit.heading = Math.atan2(rabbit.y - threat.y, rabbit.x - threat.x);
    } else if (rabbit.energy < 85) {
      const food = findNearest(rabbit, sim.grass, rabbitCfg.detectionRange);
      if (food) {
        rabbit.heading = Math.atan2(food.y - rabbit.y, food.x - rabbit.x);
      } else {
        rabbit.heading += (Math.random() - 0.5) * 0.25 * dt;
      }
    } else {
      rabbit.heading += (Math.random() - 0.5) * 0.2 * dt;
    }

    const moveSpeed = threat ? rabbitCfg.speed * 1.25 : rabbitCfg.speed;
    moveWithWallBounce(rabbit, moveSpeed, dt, width, height);

    rabbit.energy -= rabbitCfg.metabolism * dt;
    rabbit.age += dt;

    if (rabbit.energy < rabbitCfg.maxEnergy) {
      const grassIdx = sim.grass.findIndex(
        (g) => Math.hypot(rabbit.x - g.x, rabbit.y - g.y) < rabbitCfg.eatDistance
      );
      if (grassIdx !== -1) {
        sim.grass.splice(grassIdx, 1);
        rabbit.energy = Math.min(rabbitCfg.maxEnergy, rabbit.energy + rabbitCfg.eatGain);

        if (
          rabbit.energy >= rabbitCfg.reproThreshold &&
          sim.rabbits.length + nextRabbits.length < MAX_RABBITS &&
          Math.random() * 100 < params.rabbitReproductionChance
        ) {
          rabbit.energy -= rabbitCfg.reproCost;
          nextRabbits.push({
            x: rabbit.x,
            y: rabbit.y,
            energy: rabbitCfg.reproCost + 14,
            age: 0,
            heading: rabbit.heading + Math.PI / 3,
            cooldownTicks: 20,
          });
        }
      }
    }

    if (rabbit.energy <= 0 || rabbit.age >= rabbitCfg.maxAge) {
      sim.corpses.push({ x: rabbit.x, y: rabbit.y, type: 'bone', ticksLeft: 55 });
    } else {
      nextRabbits.push(rabbit);
    }
  }
  sim.rabbits = nextRabbits;

  // Step Wolves (predators)
  const nextWolves: Animal[] = [];
  const wolfCfg = SIM_CONFIG.wolf;

  for (const wolf of sim.wolves) {
    if (wolf.cooldownTicks > 0) {
      wolf.cooldownTicks = Math.max(0, wolf.cooldownTicks - dt);
    }

    if (wolf.cooldownTicks <= 0 && wolf.energy < 88) {
      const prey = findNearest(wolf, sim.rabbits, wolfCfg.detectionRange);
      if (prey) {
        wolf.heading = Math.atan2(prey.y - wolf.y, prey.x - wolf.x);
      } else {
        wolf.heading += (Math.random() - 0.5) * 0.2 * dt;
      }
    } else {
      wolf.heading += (Math.random() - 0.5) * 0.2 * dt;
    }

    moveWithWallBounce(wolf, wolfCfg.speed, dt, width, height);

    wolf.energy -= wolfCfg.metabolism * dt;
    wolf.age += dt;

    if (wolf.cooldownTicks <= 0 && wolf.energy < wolfCfg.maxEnergy) {
      const preyIdx = sim.rabbits.findIndex(
        (r) => Math.hypot(wolf.x - r.x, wolf.y - r.y) < wolfCfg.eatDistance
      );
      if (preyIdx !== -1) {
        const caught = sim.rabbits[preyIdx];
        sim.rabbits.splice(preyIdx, 1);
        sim.corpses.push({ x: caught.x, y: caught.y, type: 'bone', ticksLeft: 55 });
        wolf.energy = Math.min(wolfCfg.maxEnergy, wolf.energy + wolfCfg.eatGain);
        wolf.cooldownTicks = wolfCfg.huntCooldown;

        if (
          wolf.energy >= wolfCfg.reproThreshold &&
          sim.wolves.length + nextWolves.length < MAX_WOLVES &&
          Math.random() * 100 < params.wolfReproductionChance
        ) {
          wolf.energy -= wolfCfg.reproCost;
          nextWolves.push({
            x: wolf.x,
            y: wolf.y,
            energy: wolfCfg.reproCost + 18,
            age: 0,
            heading: wolf.heading - Math.PI / 3,
            cooldownTicks: wolfCfg.huntCooldown,
          });
        }
      }
    }

    if (wolf.energy <= 0 || wolf.age >= wolfCfg.maxAge) {
      sim.corpses.push({ x: wolf.x, y: wolf.y, type: 'skull', ticksLeft: 65 });
    } else {
      nextWolves.push(wolf);
    }
  }
  sim.wolves = nextWolves;
};

const drawGrassTuft = (ctx: CanvasRenderingContext2D, x: number, y: number, isDark: boolean) => {
  ctx.strokeStyle = isDark ? '#34d399' : '#16a34a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x - 5, y - 5);
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x, y - 8);
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x + 5, y - 5);
  ctx.stroke();
};

const drawRabbit = (ctx: CanvasRenderingContext2D, rabbit: Animal, isDark: boolean) => {
  const facing = Math.cos(rabbit.heading) < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(rabbit.x, rabbit.y);
  ctx.scale(facing, 1);

  // Cotton tail
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(-8, 1, 3, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = isDark ? '#f8fafc' : '#ffffff';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 1, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.arc(6, -3, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  ctx.beginPath();
  ctx.moveTo(4, -7);
  ctx.lineTo(2, -15);
  ctx.lineTo(6, -8);
  ctx.moveTo(7, -7);
  ctx.lineTo(7, -15);
  ctx.lineTo(9, -7);
  ctx.fill();
  ctx.stroke();

  // Eye
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(7.5, -3.5, 1.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
};

const drawWolf = (ctx: CanvasRenderingContext2D, wolf: Animal, isDark: boolean) => {
  const facing = Math.cos(wolf.heading) < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(wolf.x, wolf.y);
  ctx.scale(facing, 1);

  // Tail
  ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9, 1);
  ctx.lineTo(-15, -3);
  ctx.stroke();

  // Body
  ctx.fillStyle = isDark ? '#64748b' : '#475569';
  ctx.strokeStyle = isDark ? '#cbd5e1' : '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 1, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head + Snout
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.lineTo(15, -2);
  ctx.lineTo(12, 2);
  ctx.lineTo(4, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pointed ears
  ctx.beginPath();
  ctx.moveTo(4, -6);
  ctx.lineTo(3, -13);
  ctx.lineTo(7, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eye
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(8.5, -2.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
};

const drawNutrientMarker = (ctx: CanvasRenderingContext2D, corpse: Corpse, isDark: boolean) => {
  ctx.save();
  ctx.translate(corpse.x, corpse.y);
  ctx.strokeStyle = corpse.type === 'skull' ? '#fbbf24' : isDark ? '#94a3b8' : '#a8a29e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -4);
  ctx.lineTo(4, 4);
  ctx.moveTo(4, -4);
  ctx.lineTo(-4, 4);
  ctx.stroke();
  ctx.restore();
};

/**
 * Draws the meadow, grid, plants, rabbits, wolves, and nutrient markers on the canvas.
 */
export const drawSim = (
  ctx: CanvasRenderingContext2D,
  sim: SimulationState,
  width: number,
  height: number,
  isDark = false
): void => {
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = isDark ? '#0f1f1c' : '#ecfdf5';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(16, 185, 129, 0.1)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 50) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 50) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  for (const g of sim.grass) {
    drawGrassTuft(ctx, g.x, g.y, isDark);
  }
  for (const c of sim.corpses) {
    drawNutrientMarker(ctx, c, isDark);
  }
  for (const r of sim.rabbits) {
    drawRabbit(ctx, r, isDark);
  }
  for (const w of sim.wolves) {
    drawWolf(ctx, w, isDark);
  }
};
