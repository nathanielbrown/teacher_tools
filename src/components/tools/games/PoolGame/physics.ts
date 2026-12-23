import Matter from 'matter-js';
import { TOOL_PALETTE } from '@data/palettes';

export const DEBUG_PHYSICS = false;
export const TABLE_WIDTH = 800;
export const TABLE_HEIGHT = 400;
export const BALL_RADIUS = 12;
export const POCKET_RADIUS = 25;
export const CUSHION_WIDTH = 100;

export interface Point2D {
  x: number;
  y: number;
}

export interface PoolBall {
  id: string;
  x: number;
  y: number;
  angle: number;
  index: number;
}

export interface VectorPath {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export type ShotPrediction =
  | {
      type: 'ball';
      impact: Point2D;
      cuePath: VectorPath;
      targetPath: VectorPath;
    }
  | {
      type: 'cushion';
      impact: Point2D;
      bouncePath: VectorPath;
    };

export const POCKET_POSITIONS: Point2D[] = [
  { x: 0, y: 0 },
  { x: TABLE_WIDTH / 2, y: 0 },
  { x: TABLE_WIDTH, y: 0 },
  { x: 0, y: TABLE_HEIGHT },
  { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT },
  { x: TABLE_WIDTH, y: TABLE_HEIGHT },
];

export const BALL_COLORS: string[] = [
  '#ffffff', // Cue ball
  ...TOOL_PALETTE.slice(0, 7), // 1 - 7 Solids
  '#1e293b', // 8 - Black
  ...TOOL_PALETTE.slice(0, 7), // 9 - 15 Stripes
];

export const getTablePoint = (
  clientX: number,
  clientY: number,
  container: HTMLElement,
  isRotated = false
): Point2D => {
  const rect = container.getBoundingClientRect();
  if (isRotated) {
    const scaleX = rect.height > 0 ? TABLE_WIDTH / rect.height : 1;
    const scaleY = rect.width > 0 ? TABLE_HEIGHT / rect.width : 1;
    return {
      x: (rect.bottom - clientY) * scaleX,
      y: (clientX - rect.left) * scaleY,
    };
  }
  const scaleX = rect.width > 0 ? TABLE_WIDTH / rect.width : 1;
  const scaleY = rect.height > 0 ? TABLE_HEIGHT / rect.height : 1;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
};

export const createPoolEngine = (onPocketed: () => void): Matter.Engine => {
  const engine = Matter.Engine.create();
  engine.gravity.y = 0;
  engine.positionIterations = 20;
  engine.velocityIterations = 20;

  const cushions = [
    Matter.Bodies.rectangle(TABLE_WIDTH / 4, -CUSHION_WIDTH / 2, TABLE_WIDTH / 2 - 60, CUSHION_WIDTH, {
      isStatic: true,
      restitution: 0.8,
    }),
    Matter.Bodies.rectangle(
      (TABLE_WIDTH * 3) / 4,
      -CUSHION_WIDTH / 2,
      TABLE_WIDTH / 2 - 60,
      CUSHION_WIDTH,
      { isStatic: true, restitution: 0.8 }
    ),
    Matter.Bodies.rectangle(
      TABLE_WIDTH / 4,
      TABLE_HEIGHT + CUSHION_WIDTH / 2,
      TABLE_WIDTH / 2 - 60,
      CUSHION_WIDTH,
      { isStatic: true, restitution: 0.8 }
    ),
    Matter.Bodies.rectangle(
      (TABLE_WIDTH * 3) / 4,
      TABLE_HEIGHT + CUSHION_WIDTH / 2,
      TABLE_WIDTH / 2 - 60,
      CUSHION_WIDTH,
      { isStatic: true, restitution: 0.8 }
    ),
    Matter.Bodies.rectangle(-CUSHION_WIDTH / 2, TABLE_HEIGHT / 2, CUSHION_WIDTH, TABLE_HEIGHT - 60, {
      isStatic: true,
      restitution: 0.8,
    }),
    Matter.Bodies.rectangle(
      TABLE_WIDTH + CUSHION_WIDTH / 2,
      TABLE_HEIGHT / 2,
      CUSHION_WIDTH,
      TABLE_HEIGHT - 60,
      { isStatic: true, restitution: 0.8 }
    ),
  ];

  const pockets = POCKET_POSITIONS.map((p) =>
    Matter.Bodies.circle(p.x, p.y, POCKET_RADIUS, {
      isSensor: true,
      isStatic: true,
      label: 'pocket',
    })
  );

  const newBalls: Matter.Body[] = [];
  const cue = Matter.Bodies.circle(200, TABLE_HEIGHT / 2, BALL_RADIUS, {
    restitution: 0.9,
    friction: 0.01,
    frictionAir: 0.025,
    label: 'ball-0',
  });
  newBalls.push(cue);

  const startX = 600;
  const startY = TABLE_HEIGHT / 2;
  let ballIdx = 1;
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row <= col; row++) {
      const x = startX + col * (BALL_RADIUS * 2 * 0.866);
      const y = startY + (row - col / 2) * (BALL_RADIUS * 2);
      const ball = Matter.Bodies.circle(x, y, BALL_RADIUS, {
        restitution: 0.9,
        friction: 0.01,
        frictionAir: 0.025,
        label: `ball-${ballIdx}`,
      });
      newBalls.push(ball);
      ballIdx++;
    }
  }

  Matter.World.add(engine.world, [...cushions, ...pockets, ...newBalls]);

  const handlePocketCollision = (ball: Matter.Body) => {
    onPocketed();
    if (ball.label === 'ball-0') {
      Matter.Body.setPosition(ball, { x: 200, y: TABLE_HEIGHT / 2 });
      Matter.Body.setVelocity(ball, { x: 0, y: 0 });
    } else {
      Matter.World.remove(engine.world, ball);
    }
  };

  Matter.Events.on(engine, 'collisionStart', (event) => {
    event.pairs.forEach((pair) => {
      const { bodyA, bodyB } = pair;
      if (bodyA.label === 'pocket' && bodyB.label?.startsWith('ball-')) {
        handlePocketCollision(bodyB);
      } else if (bodyB.label === 'pocket' && bodyA.label?.startsWith('ball-')) {
        handlePocketCollision(bodyA);
      }
    });
  });

  return engine;
};

export const stepPoolEngine = (engine: Matter.Engine): PoolBall[] => {
  Matter.Engine.update(engine, 1000 / 60);

  return Matter.Composite.allBodies(engine.world)
    .filter((b) => b.label?.startsWith('ball-'))
    .map((b) => {
      if (
        b.position.x < -100 ||
        b.position.x > TABLE_WIDTH + 100 ||
        b.position.y < -100 ||
        b.position.y > TABLE_HEIGHT + 100
      ) {
        Matter.Body.setPosition(b, { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT / 2 });
        Matter.Body.setVelocity(b, { x: 0, y: 0 });
      } else {
        const speed = Matter.Vector.magnitude(b.velocity);
        if (speed > 0 && speed < 0.15) {
          Matter.Body.setVelocity(b, { x: 0, y: 0 });
          Matter.Body.setAngularVelocity(b, 0);
        }
      }
      return {
        id: b.label,
        x: b.position.x,
        y: b.position.y,
        angle: b.angle,
        index: parseInt(b.label.split('-')[1], 10),
      };
    });
};

export const computeShotPrediction = (
  engine: Matter.Engine,
  currentCueBall: PoolBall,
  pointerPos: Point2D
): ShotPrediction | null => {
  const dx = currentCueBall.x - pointerPos.x;
  const dy = currentCueBall.y - pointerPos.y;
  const angle = Math.atan2(dy, dx);
  const start = { x: currentCueBall.x, y: currentCueBall.y };
  const direction = { x: Math.cos(angle), y: Math.sin(angle) };
  const bodies = Matter.Composite.allBodies(engine.world).filter(
    (b) => b.label?.startsWith('ball-') && b.label !== 'ball-0'
  );

  let closestCollision: Point2D | null = null;
  let minT = 2000;
  let hitBall: Matter.Body | null = null;
  let hitNormal: Point2D | null = null;

  bodies.forEach((ball) => {
    const oc = { x: start.x - ball.position.x, y: start.y - ball.position.y };
    const a = direction.x * direction.x + direction.y * direction.y;
    const b = 2 * (oc.x * direction.x + oc.y * direction.y);
    const c = oc.x * oc.x + oc.y * oc.y - BALL_RADIUS * 2 * (BALL_RADIUS * 2);
    const discriminant = b * b - 4 * a * c;
    if (discriminant > 0) {
      const t = (-b - Math.sqrt(discriminant)) / (2 * a);
      if (t > 0 && t < minT) {
        minT = t;
        closestCollision = { x: start.x + direction.x * t, y: start.y + direction.y * t };
        hitBall = ball;
      }
    }
  });

  const tableBounds = [
    { x1: 0, y1: 0, normal: { x: 0, y: 1 } },
    { x1: 0, y1: TABLE_HEIGHT, normal: { x: 0, y: -1 } },
    { x1: 0, y1: 0, normal: { x: 1, y: 0 } },
    { x1: TABLE_WIDTH, y1: 0, normal: { x: -1, y: 0 } },
  ];

  tableBounds.forEach((bound) => {
    const t =
      bound.normal.x !== 0
        ? (bound.x1 - start.x) / direction.x
        : (bound.y1 - start.y) / direction.y;
    if (t > 0 && t < minT) {
      const hitX = start.x + direction.x * t;
      const hitY = start.y + direction.y * t;
      if (hitX >= 0 && hitX <= TABLE_WIDTH && hitY >= 0 && hitY <= TABLE_HEIGHT) {
        minT = t;
        closestCollision = { x: hitX, y: hitY };
        hitBall = null;
        hitNormal = bound.normal;
      }
    }
  });

  if (!closestCollision) return null;
  const impact = closestCollision as Point2D;

  if (hitBall) {
    const targetBody = hitBall as Matter.Body;
    const impactVector = {
      x: targetBody.position.x - impact.x,
      y: targetBody.position.y - impact.y,
    };
    const dist = Math.hypot(impactVector.x, impactVector.y) || 1;
    const impactUnit = { x: impactVector.x / dist, y: impactVector.y / dist };
    const targetAngle = Math.atan2(impactVector.y, impactVector.x);
    const dot = direction.x * impactUnit.x + direction.y * impactUnit.y;
    const tangentDir = {
      x: direction.x - dot * impactUnit.x,
      y: direction.y - dot * impactUnit.y,
    };
    const tangentDist = Math.hypot(tangentDir.x, tangentDir.y) || 1;

    return {
      type: 'ball',
      impact,
      cuePath: {
        x: impact.x,
        y: impact.y,
        dx: (tangentDir.x / tangentDist) * 100,
        dy: (tangentDir.y / tangentDist) * 100,
      },
      targetPath: {
        x: targetBody.position.x,
        y: targetBody.position.y,
        dx: Math.cos(targetAngle) * 150,
        dy: Math.sin(targetAngle) * 150,
      },
    };
  }

  if (hitNormal) {
    const normal = hitNormal as Point2D;
    const dot = direction.x * normal.x + direction.y * normal.y;
    const bounceDir = {
      x: direction.x - 2 * dot * normal.x,
      y: direction.y - 2 * dot * normal.y,
    };
    return {
      type: 'cushion',
      impact,
      bouncePath: {
        x: impact.x,
        y: impact.y,
        dx: bounceDir.x * 100,
        dy: bounceDir.y * 100,
      },
    };
  }

  return null;
};
