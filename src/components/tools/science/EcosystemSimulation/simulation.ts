export const WIDTH = 1000;
export const HEIGHT = 600;
export const INITIAL_RABBITS = 15;
export const INITIAL_WOLVES = 3;
export const INITIAL_GRASS = 40;
export const BORDER_MARGIN = 40;

export type EntityType = 'grass' | 'rabbit' | 'wolf';

export interface Point {
  x: number;
  y: number;
}

export interface Animal extends Point {
  health: number;
  age: number;
  heading: number;
  divergeTicks?: number;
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
}

export interface SpeciesStepConfig {
  speed: number;
  metabolism: number;
  ageRate: number;
  detectionRange: number;
  fullHealth: number;
  maxAge: number;
  eatDistance: number;
  foodHealth: number;
  reproductionChance: number;
  deathCorpseType: 'bone' | 'skull';
  preyCorpseType?: 'bone' | 'skull';
}

export const SIM_CONFIG = {
  grass: { growthRate: 10, max: 2000, healthValue: 0.5 },
  rabbit: {
    initialHealth: 1.5,
    metabolism: 0.01,
    speed: 1.2,
    detectionRange: 150,
    maxAge: 100,
    fullHealth: 3,
  },
  wolf: {
    initialHealth: 2,
    metabolism: 0.02,
    speed: 2,
    detectionRange: 200,
    maxAge: 150,
    fullHealth: 5,
  },
};

export const createRandomPoint = (): Point => ({
  x: BORDER_MARGIN + Math.random() * (WIDTH - BORDER_MARGIN * 2),
  y: BORDER_MARGIN + Math.random() * (HEIGHT - BORDER_MARGIN * 2),
});

export const createAnimal = (initialHealth: number, x?: number, y?: number): Animal => {
  const pos = x !== undefined && y !== undefined ? { x, y } : createRandomPoint();
  return {
    x: pos.x,
    y: pos.y,
    health: initialHealth,
    age: 0,
    heading: Math.random() * Math.PI * 2,
  };
};

export const createInitialSimulation = (): SimulationState => ({
  rabbits: Array.from({ length: INITIAL_RABBITS }, () =>
    createAnimal(SIM_CONFIG.rabbit.initialHealth)
  ),
  wolves: Array.from({ length: INITIAL_WOLVES }, () =>
    createAnimal(SIM_CONFIG.wolf.initialHealth)
  ),
  grass: Array.from({ length: INITIAL_GRASS }, () => createRandomPoint()),
  corpses: [],
  frameCount: 0,
});

export const growGrass = (sim: SimulationState, plantGrowthRate: number): void => {
  const newGrass: Point[] = [];
  const allGrass = [...sim.grass];

  const quadrants = [
    { minX: BORDER_MARGIN, maxX: WIDTH / 2, minY: BORDER_MARGIN, maxY: HEIGHT / 2 },
    { minX: WIDTH / 2, maxX: WIDTH - BORDER_MARGIN, minY: BORDER_MARGIN, maxY: HEIGHT / 2 },
    { minX: BORDER_MARGIN, maxX: WIDTH / 2, minY: HEIGHT / 2, maxY: HEIGHT - BORDER_MARGIN },
    {
      minX: WIDTH / 2,
      maxX: WIDTH - BORDER_MARGIN,
      minY: HEIGHT / 2,
      maxY: HEIGHT - BORDER_MARGIN,
    },
  ];

  quadrants.forEach((q) => {
    if (allGrass.length >= SIM_CONFIG.grass.max) return;
    let bestX = 0;
    let bestY = 0;
    let found = false;
    for (let i = 0; i < 5; i++) {
      const tx = q.minX + Math.random() * (q.maxX - q.minX);
      const ty = q.minY + Math.random() * (q.maxY - q.minY);
      const isNearExisting = allGrass.some((g) => Math.hypot(g.x - tx, g.y - ty) < 30);
      if (!isNearExisting) {
        bestX = tx;
        bestY = ty;
        found = true;
        break;
      }
    }
    if (found) {
      newGrass.push({ x: bestX, y: bestY });
      allGrass.push({ x: bestX, y: bestY });
    }
  });

  sim.grass.forEach((g) => {
    if (Math.random() * 100 >= plantGrowthRate || allGrass.length >= SIM_CONFIG.grass.max) return;

    let neighbors = 0;
    for (const og of allGrass) {
      if (og !== g && Math.hypot(og.x - g.x, og.y - g.y) < 30) {
        neighbors++;
      }
    }
    if (neighbors >= 5) return;

    let bestX = g.x;
    let bestY = g.y;
    let maxMinDist = -1;
    for (let i = 0; i < 4; i++) {
      const dist = 15 + Math.random() * 15;
      const angle = Math.random() * Math.PI * 2;
      const nx = Math.max(BORDER_MARGIN, Math.min(WIDTH - BORDER_MARGIN, g.x + Math.cos(angle) * dist));
      const ny = Math.max(BORDER_MARGIN, Math.min(HEIGHT - BORDER_MARGIN, g.y + Math.sin(angle) * dist));

      let minDist = 9999;
      for (const og of allGrass) {
        const d = Math.hypot(og.x - nx, og.y - ny);
        if (d < minDist) minDist = d;
      }
      if (minDist > maxMinDist) {
        maxMinDist = minDist;
        bestX = nx;
        bestY = ny;
      }
    }
    newGrass.push({ x: bestX, y: bestY });
    allGrass.push({ x: bestX, y: bestY });
  });

  sim.grass.push(...newGrass);
};

export const stepSpecies = (
  animals: Animal[],
  prey: Point[],
  corpses: Corpse[],
  config: SpeciesStepConfig,
  simSpeed: number
): Animal[] => {
  const nextAnimals: Animal[] = [];

  animals.forEach((animal) => {
    if (animal.divergeTicks && animal.divergeTicks > 0) {
      animal.divergeTicks -= simSpeed;
    } else if (animal.health < config.fullHealth) {
      let target: Point | null = null;
      let minDist = config.detectionRange;
      prey.forEach((item) => {
        const d = Math.hypot(animal.x - item.x, animal.y - item.y);
        if (d < minDist) {
          minDist = d;
          target = item;
        }
      });
      if (target) {
        animal.heading = Math.atan2(
          (target as Point).y - animal.y,
          (target as Point).x - animal.x
        );
      } else {
        animal.heading += (Math.random() - 0.5) * 0.2;
      }
    } else {
      animal.heading += (Math.random() - 0.5) * 0.2;
    }

    animal.x += Math.cos(animal.heading) * config.speed * simSpeed;
    animal.y += Math.sin(animal.heading) * config.speed * simSpeed;
    animal.health -= config.metabolism * simSpeed;
    animal.age += config.ageRate * simSpeed;

    if (animal.x < 0) animal.x = WIDTH;
    if (animal.x > WIDTH) animal.x = 0;
    if (animal.y < 0) animal.y = HEIGHT;
    if (animal.y > HEIGHT) animal.y = 0;

    if (animal.health < config.fullHealth) {
      const preyIdx = prey.findIndex(
        (item) => Math.hypot(animal.x - item.x, animal.y - item.y) < config.eatDistance
      );
      if (preyIdx !== -1) {
        prey.splice(preyIdx, 1);
        if (config.preyCorpseType) {
          corpses.push({ x: animal.x, y: animal.y, type: config.preyCorpseType, ticksLeft: 60 });
        }
        if (Math.random() * 100 < config.reproductionChance) {
          const babyHealth = Math.max(1, config.foodHealth);
          animal.health -= babyHealth - config.foodHealth;
          nextAnimals.push({
            ...animal,
            health: babyHealth,
            age: 0,
            heading: animal.heading + Math.PI / 4,
            divergeTicks: 60,
          });
        } else {
          animal.health += config.foodHealth;
        }
      }
    }

    if (animal.health <= 0 || animal.age >= config.maxAge) {
      corpses.push({ x: animal.x, y: animal.y, type: config.deathCorpseType, ticksLeft: 60 });
    } else {
      nextAnimals.push(animal);
    }
  });

  return nextAnimals;
};

export const stepEcosystem = (
  sim: SimulationState,
  params: {
    speed: number;
    plantGrowthRate: number;
    rabbitReproductionChance: number;
    wolfReproductionChance: number;
  }
): void => {
  const { speed, plantGrowthRate, rabbitReproductionChance, wolfReproductionChance } = params;
  sim.frameCount++;

  const nextCorpses: Corpse[] = [];
  sim.corpses.forEach((corpse) => {
    corpse.ticksLeft -= speed;
    if (corpse.ticksLeft <= 0) {
      if (sim.grass.length < SIM_CONFIG.grass.max) {
        sim.grass.push({ x: corpse.x, y: corpse.y });
      }
    } else {
      nextCorpses.push(corpse);
    }
  });
  sim.corpses = nextCorpses;

  if (sim.frameCount % 60 === 0) {
    growGrass(sim, plantGrowthRate);
  }

  sim.rabbits = stepSpecies(
    sim.rabbits,
    sim.grass,
    sim.corpses,
    {
      speed: SIM_CONFIG.rabbit.speed,
      metabolism: SIM_CONFIG.rabbit.metabolism,
      ageRate: 0.1,
      detectionRange: SIM_CONFIG.rabbit.detectionRange,
      fullHealth: SIM_CONFIG.rabbit.fullHealth,
      maxAge: SIM_CONFIG.rabbit.maxAge,
      eatDistance: 15,
      foodHealth: SIM_CONFIG.grass.healthValue,
      reproductionChance: rabbitReproductionChance,
      deathCorpseType: 'bone',
    },
    speed
  );

  sim.wolves = stepSpecies(
    sim.wolves,
    sim.rabbits,
    sim.corpses,
    {
      speed: SIM_CONFIG.wolf.speed,
      metabolism: SIM_CONFIG.wolf.metabolism,
      ageRate: 0.05,
      detectionRange: SIM_CONFIG.wolf.detectionRange,
      fullHealth: SIM_CONFIG.wolf.fullHealth,
      maxAge: SIM_CONFIG.wolf.maxAge,
      eatDistance: 20,
      foodHealth: 1.5,
      reproductionChance: wolfReproductionChance,
      deathCorpseType: 'skull',
      preyCorpseType: 'bone',
    },
    speed
  );
};

export const drawSim = (ctx: CanvasRenderingContext2D, sim: SimulationState): void => {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  const borderHex =
    typeof window !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--color-border').trim()
      : '';
  ctx.strokeStyle = borderHex || 'rgba(0,0,0,0.03)';
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 50) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < HEIGHT; y += 50) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  sim.grass.forEach((g) => {
    ctx.font = '16px serif';
    ctx.fillText('🌱', g.x - 8, g.y + 8);
  });
  sim.rabbits.forEach((r) => {
    ctx.font = '24px serif';
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.fillText('🐇', -12, 12);
    ctx.restore();
  });
  sim.wolves.forEach((w) => {
    ctx.font = '32px serif';
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.fillText('🐺', -16, 16);
    ctx.restore();
  });
  sim.corpses.forEach((c) => {
    ctx.font = '20px serif';
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.fillText(c.type === 'skull' ? '💀' : '🦴', -10, 10);
    ctx.restore();
  });
};
