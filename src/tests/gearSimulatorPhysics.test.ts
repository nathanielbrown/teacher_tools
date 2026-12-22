import { describe, it, expect } from 'vitest';
import {
  buildGearPath,
  computeMeshedAngle,
  findSnapPosition,
  formatRatio,
  getOuterRadius,
  getPitchRadius,
  propagateLiveAngles,
  solveGearTrain,
} from '../components/tools/science/GearSimulator/physics';
import { GEAR_CHALLENGES, SANDBOX_PRESETS } from '../components/tools/science/GearSimulator/presets';
import { Gear, ToothCount } from '../components/tools/science/GearSimulator/types';

interface Point2D {
  x: number;
  y: number;
}

const parseGearPolygon = (path: string, cx: number, cy: number, angle: number): Point2D[] => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const coords = path.match(/-?\d+(\.\d+)?/g) ?? [];
  const points: Point2D[] = [];
  for (let i = 0; i + 1 < coords.length; i += 2) {
    const lx = parseFloat(coords[i]);
    const ly = parseFloat(coords[i + 1]);
    points.push({
      x: cx + lx * cos - ly * sin,
      y: cy + lx * sin + ly * cos,
    });
  }
  return points;
};

const segmentsIntersect = (a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): boolean => {
  const orient = (p: Point2D, q: Point2D, r: Point2D) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = orient(a1, a2, b1);
  const d2 = orient(a1, a2, b2);
  const d3 = orient(b1, b2, a1);
  const d4 = orient(b1, b2, a2);
  return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
    ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6));
};

const polygonsOverlap = (polyA: Point2D[], polyB: Point2D[]): boolean => {
  for (let i = 0; i < polyA.length; i++) {
    const a1 = polyA[i];
    const a2 = polyA[(i + 1) % polyA.length];
    for (let j = 0; j < polyB.length; j++) {
      const b1 = polyB[j];
      const b2 = polyB[(j + 1) % polyB.length];
      if (segmentsIntersect(a1, a2, b1, b2)) return true;
    }
  }
  return false;
};

describe('GearSimulator physics', () => {
  it('computes pitch radius proportional to tooth count and generates a valid closed SVG path', () => {
    expect(getPitchRadius(8)).toBe(40);
    expect(getPitchRadius(12)).toBe(60);
    expect(getPitchRadius(16)).toBe(80);
    expect(getPitchRadius(24)).toBe(120);

    const path = buildGearPath(12);
    expect(path.startsWith('M ')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
  });

  it('computes meshed angle and preserves tooth alignment under rotation', () => {
    const anchor = { x: 200, y: 200, teeth: 16, angle: 0 };
    const target = { x: 200 + 80 + 40, y: 200, teeth: 8 };

    const angleAt0 = computeMeshedAngle(anchor, target);
    // At phi=0 and anchor.angle=0, target tooth valley faces anchor (pi + pi/8)
    expect(angleAt0).toBeCloseTo(Math.PI + Math.PI / 8, 6);

    const dTheta = 0.4;
    const angleRotated = computeMeshedAngle({ ...anchor, angle: dTheta }, target);
    expect(angleRotated - angleAt0).toBeCloseTo(-(16 / 8) * dTheta, 6);
  });

  it('solves speed ratios and directions across meshed chains and uncoupled gears', () => {
    const gears: Gear[] = [
      { id: 'm', x: 200, y: 200, teeth: 24, color: '#f59e0b', angle: 0, isMotor: true },
      { id: 'g2', x: 360, y: 200, teeth: 8, color: '#10b981', angle: 0 }, // dist 160 = 120 + 40 -> 3x
      { id: 'g3', x: 460, y: 200, teeth: 12, color: '#6366f1', angle: 0 }, // dist 100 = 40 + 60 -> 2x
      { id: 'free', x: 750, y: 400, teeth: 12, color: '#ef4444', angle: 0 },
    ];

    const sol = solveGearTrain(gears, 10, 1);
    expect(sol.isAnyJammed).toBe(false);

    expect(sol.states['m'].rpm).toBeCloseTo(10, 5);
    expect(sol.states['m'].direction).toBe(1);

    expect(sol.states['g2'].rpm).toBeCloseTo(-30, 5);
    expect(sol.states['g2'].ratio).toBeCloseTo(3, 5);
    expect(sol.states['g2'].direction).toBe(-1);

    expect(sol.states['g3'].rpm).toBeCloseTo(20, 5);
    expect(sol.states['g3'].ratio).toBeCloseTo(2, 5);
    expect(sol.states['g3'].direction).toBe(1);

    expect(sol.states['free'].isDriven).toBe(false);
    expect(sol.states['free'].rpm).toBe(0);
    expect(sol.states['free'].direction).toBe(0);
  });

  it('detects odd-loop jams and allows even-loop gear trains', () => {
    const triangleJam = SANDBOX_PRESETS.find((p) => p.id === 'triangle_jam')!;
    const jamSol = solveGearTrain(triangleJam.gears, 12, 1);
    expect(jamSol.isAnyJammed).toBe(true);
    for (const g of triangleJam.gears) {
      expect(jamSol.states[g.id].isJammed).toBe(true);
      expect(jamSol.states[g.id].rpm).toBe(0);
    }

    // 4-gear square loop (even cycle) should NOT jam
    const squareLoop: Gear[] = [
      { id: 'a', x: 200, y: 200, teeth: 12, color: '#f59e0b', angle: 0, isMotor: true },
      { id: 'b', x: 320, y: 200, teeth: 12, color: '#10b981', angle: 0 },
      { id: 'c', x: 320, y: 320, teeth: 12, color: '#6366f1', angle: 0 },
      { id: 'd', x: 200, y: 320, teeth: 12, color: '#ec4899', angle: 0 },
    ];
    const evenSol = solveGearTrain(squareLoop, 12, 1);
    expect(evenSol.isAnyJammed).toBe(false);
    expect(evenSol.states['c'].direction).toBe(1);
    expect(evenSol.states['d'].direction).toBe(-1);
  });

  it('snaps dragged gears to single neighbors, bridges two gears, and flags overlap', () => {
    const anchorA: Gear = {
      id: 'a',
      x: 250,
      y: 280,
      teeth: 16,
      color: '#f59e0b',
      angle: 0,
      isMotor: true,
    };
    const anchorB: Gear = {
      id: 'b',
      x: 530,
      y: 280,
      teeth: 16,
      color: '#10b981',
      angle: 0,
    };

    // Single snap near anchorA (rA=80, drag 12T r=60 => target dist 140)
    const singleSnap = findSnapPosition(250 + 150, 280, 12, 0, [anchorA]);
    expect(singleSnap.isOverlapping).toBe(false);
    expect(singleSnap.snappedToIds).toEqual(['a']);
    expect(Math.hypot(singleSnap.x - anchorA.x, singleSnap.y - anchorA.y)).toBeCloseTo(140, 4);

    // Dual snap bridging anchorA and anchorB with a 12T gear at (390, 280)
    const dualSnap = findSnapPosition(392, 285, 12, 0, [anchorA, anchorB]);
    expect(dualSnap.isOverlapping).toBe(false);
    expect(dualSnap.snappedToIds.sort()).toEqual(['a', 'b']);
    expect(dualSnap.x).toBeCloseTo(390, 3);
    expect(dualSnap.y).toBeCloseTo(280, 3);

    // Direct overlap on anchorA
    const overlap = findSnapPosition(255, 280, 12, 0, [anchorA]);
    expect(overlap.isOverlapping).toBe(true);
  });

  it('formats speed ratios cleanly', () => {
    expect(formatRatio(0)).toBe('0×');
    expect(formatRatio(2)).toBe('2×');
    expect(formatRatio(0.5)).toBe('0.5×');
    expect(formatRatio(1 / 3)).toBe('0.33×');
  });

  it('verifies all 6 mini-challenges start unsolved and can be solved', () => {
    for (const challenge of GEAR_CHALLENGES) {
      const initialSol = solveGearTrain(challenge.gears, 12, 1);
      expect(challenge.checkSolved(challenge.gears, initialSol)).toBe(false);
    }

    // Challenge 1: connect 16T (310,280) & 16T (590,280) with 12T at (450,280)
    const c1 = GEAR_CHALLENGES[0];
    const c1Solved: Gear[] = [
      ...c1.gears,
      { id: 'bridge', x: 450, y: 280, teeth: 12, color: '#6366f1', angle: 0 },
    ];
    expect(c1.checkSolved(c1Solved, solveGearTrain(c1Solved, 12, 1))).toBe(true);

    // Challenge 2: same way 12T (310,280) & 12T (590,280) with 16T at (450,280)
    const c2 = GEAR_CHALLENGES[1];
    const c2Solved: Gear[] = [
      ...c2.gears,
      { id: 'idler', x: 450, y: 280, teeth: 16, color: '#6366f1', angle: 0 },
    ];
    expect(c2.checkSolved(c2Solved, solveGearTrain(c2Solved, 12, 1))).toBe(true);

    // Challenge 3: 16T motor at (400,280) + 8T at (520,280) -> 2x
    const c3 = GEAR_CHALLENGES[2];
    const c3Solved: Gear[] = [
      ...c3.gears,
      { id: 'fast', x: 520, y: 280, teeth: 8, color: '#10b981', angle: 0 },
    ];
    expect(c3.checkSolved(c3Solved, solveGearTrain(c3Solved, 12, 1))).toBe(true);

    // Challenge 4: 12T motor at (380,280) + 24T at (560,280) -> 0.5x
    const c4 = GEAR_CHALLENGES[3];
    const c4Solved: Gear[] = [
      ...c4.gears,
      { id: 'slow', x: 560, y: 280, teeth: 24, color: '#8b5cf6', angle: 0 },
    ];
    expect(c4.checkSolved(c4Solved, solveGearTrain(c4Solved, 12, 1))).toBe(true);

    // Challenge 5: 24T motor (300,280) + 12T idler (480,280) + 8T target (580,280) -> 3x same way
    const c5 = GEAR_CHALLENGES[4];
    const c5Solved: Gear[] = [
      ...c5.gears,
      { id: 'idler', x: 480, y: 280, teeth: 12, color: '#6366f1', angle: 0 },
      { id: 'fast', x: 580, y: 280, teeth: 8, color: '#10b981', angle: 0 },
    ];
    expect(c5.checkSolved(c5Solved, solveGearTrain(c5Solved, 12, 1))).toBe(true);

    // Challenge 6: unjam by removing the non-locked jammer gear
    const c6 = GEAR_CHALLENGES[5];
    const c6Solved = c6.gears.filter((g) => g.locked);
    expect(c6.checkSolved(c6Solved, solveGearTrain(c6Solved, 12, 1))).toBe(true);
  });

  it('interleaves teeth with zero polygon overlap across all tooth pairs and rotation steps', () => {
    const pairs: Array<[ToothCount, ToothCount]> = [
      [8, 8],
      [8, 12],
      [8, 16],
      [8, 24],
      [12, 16],
      [12, 24],
      [16, 24],
    ];
    const placementAngles = [0, (37 * Math.PI) / 180];

    for (const [teethA, teethB] of pairs) {
      const pathA = buildGearPath(teethA);
      const pathB = buildGearPath(teethB);
      const dist = getPitchRadius(teethA) + getPitchRadius(teethB);
      expect(getOuterRadius(teethA) + getOuterRadius(teethB)).toBeGreaterThan(dist);

      for (const phi of placementAngles) {
        const gearA: Gear = {
          id: 'a',
          x: 300,
          y: 280,
          teeth: teethA,
          color: '#f59e0b',
          angle: 0,
          isMotor: true,
        };
        const gearB: Gear = {
          id: 'b',
          x: 300 + dist * Math.cos(phi),
          y: 280 + dist * Math.sin(phi),
          teeth: teethB,
          color: '#10b981',
          angle: 0,
        };
        const pair = [gearA, gearB];
        const sol = solveGearTrain(pair, 12, 1);

        const stepCount = 24;
        const cycle = (2 * Math.PI) / teethA;
        for (let s = 0; s < stepCount; s++) {
          const angleA = (s / stepCount) * cycle;
          const liveAngles = propagateLiveAngles(pair, sol, { a: angleA, b: 0 });
          const polyA = parseGearPolygon(pathA, gearA.x, gearA.y, liveAngles['a']);
          const polyB = parseGearPolygon(pathB, gearB.x, gearB.y, liveAngles['b']);
          expect(polygonsOverlap(polyA, polyB)).toBe(false);
        }
      }
    }
  });

  it('propagates live angles downstream when bridging a spinning motor to a stationary gear', () => {
    const motor: Gear = {
      id: 'm',
      x: 310,
      y: 280,
      teeth: 16,
      color: '#f59e0b',
      angle: 0,
      isMotor: true,
      locked: true,
    };
    const bridge: Gear = {
      id: 'b',
      x: 450,
      y: 280,
      teeth: 12,
      color: '#6366f1',
      angle: 0.5,
    };
    const goal: Gear = {
      id: 'g',
      x: 590,
      y: 280,
      teeth: 16,
      color: '#10b981',
      angle: 0,
      isGoal: true,
      locked: true,
    };
    const chain = [motor, bridge, goal];
    const sol = solveGearTrain(chain, 12, 1);
    const live = propagateLiveAngles(chain, sol, { m: 1.23, b: 0.5, g: 0 });

    const polyM = parseGearPolygon(buildGearPath(motor.teeth), motor.x, motor.y, live['m']);
    const polyB = parseGearPolygon(buildGearPath(bridge.teeth), bridge.x, bridge.y, live['b']);
    const polyG = parseGearPolygon(buildGearPath(goal.teeth), goal.x, goal.y, live['g']);

    expect(polygonsOverlap(polyM, polyB)).toBe(false);
    expect(polygonsOverlap(polyB, polyG)).toBe(false);
    expect(live['b']).toBeCloseTo(computeMeshedAngle({ ...motor, angle: live['m'] }, bridge), 6);
    expect(live['g']).toBeCloseTo(computeMeshedAngle({ ...bridge, angle: live['b'] }, goal), 6);
  });
});
