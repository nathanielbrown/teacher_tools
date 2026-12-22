import { describe, it, expect } from 'vitest';
import {
  PIECE_IDS,
  PIECE_META,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  createTrayPieces,
  evaluatePuzzle,
  getTransformedVertices,
  pointInConvexPolygon,
  polygonArea,
  polygonsOverlapSampled,
  polygonsTouch,
  snapPiecePosition,
  unitToSvg,
} from '../components/tools/math/TangramBuilder/geometry';
import { TANGRAM_PUZZLES } from '../components/tools/math/TangramBuilder/puzzles';

describe('TangramBuilder geometry', () => {
  it('defines all 7 classic pieces whose areas sum to 16 square units', () => {
    let totalArea = 0;
    for (const id of PIECE_IDS) {
      const verts = getTransformedVertices(id, 0, 0, 0, false);
      const area = polygonArea(verts);
      expect(area).toBeCloseTo(PIECE_META[id].areaUnits, 5);
      totalArea += area;
    }
    expect(totalArea).toBeCloseTo(16, 5);
  });

  it('handles point-in-polygon for both clockwise and flipped counter-clockwise winding', () => {
    const normalVerts = getTransformedVertices('para', 0, 0, 0, false);
    const flippedVerts = getTransformedVertices('para', 0, 0, 0, true);
    expect(pointInConvexPolygon({ x: 0, y: 0 }, normalVerts)).toBe(true);
    expect(pointInConvexPolygon({ x: 0, y: 0 }, flippedVerts)).toBe(true);
    expect(pointInConvexPolygon({ x: 3, y: 3 }, flippedVerts)).toBe(false);
    // Flipped parallelogram should mirror x coordinates around its centroid
    expect(flippedVerts[0].x).toBeCloseTo(-normalVerts[0].x, 5);
    expect(flippedVerts[0].y).toBeCloseTo(normalVerts[0].y, 5);
  });

  it('snaps a piece vertex to a nearby anchor vertex when snap is enabled', () => {
    const tray = createTrayPieces('puzzle');
    const moving = { ...tray[0], x: 0.12, y: 0.1 };
    const anchor = getTransformedVertices('lt1', 0, 0, 0, false);
    const result = snapPiecePosition(moving, [], [anchor], true, 'off');
    expect(result.snapped).toBe(true);
    expect(result.x).toBeCloseTo(0, 5);
    expect(result.y).toBeCloseTo(0, 5);
  });

  it('places all tray pieces within stage bounds', () => {
    for (const mode of ['puzzle', 'free'] as const) {
      const tray = createTrayPieces(mode);
      expect(tray).toHaveLength(7);
      for (const piece of tray) {
        const verts = getTransformedVertices(
          piece.id,
          piece.x,
          piece.y,
          piece.rotation,
          piece.flipped
        );
        for (const v of verts) {
          const sp = unitToSvg(v);
          expect(sp.x).toBeGreaterThanOrEqual(-5);
          expect(sp.x).toBeLessThanOrEqual(STAGE_WIDTH + 5);
          expect(sp.y).toBeGreaterThanOrEqual(-5);
          expect(sp.y).toBeLessThanOrEqual(STAGE_HEIGHT + 5);
        }
      }
    }
  });
});

describe('TangramBuilder puzzles', () => {
  it('contains 10 unique puzzles that all pass zero-overlap, connectivity, bounds, and solved checks', () => {
    expect(TANGRAM_PUZZLES).toHaveLength(10);
    const seenIds = new Set<string>();

    for (const puzzle of TANGRAM_PUZZLES) {
      expect(seenIds.has(puzzle.id)).toBe(false);
      seenIds.add(puzzle.id);

      const pieceIds = new Set(puzzle.solution.map((p) => p.id));
      expect(pieceIds.size).toBe(7);

      const polys = puzzle.solution.map((p) =>
        getTransformedVertices(p.id, p.x, p.y, p.rotation, p.flipped)
      );

      // Zero pairwise overlap
      for (let i = 0; i < polys.length; i++) {
        for (let j = i + 1; j < polys.length; j++) {
          expect(
            polygonsOverlapSampled(polys[i], polys[j]),
            `${puzzle.id}: ${puzzle.solution[i].id} overlaps ${puzzle.solution[j].id}`
          ).toBeLessThan(0.01);
        }
      }

      // Connected figure
      const visited = new Set<number>([0]);
      const queue = [0];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (let j = 0; j < polys.length; j++) {
          if (!visited.has(j) && polygonsTouch(polys[cur], polys[j], 0.05)) {
            visited.add(j);
            queue.push(j);
          }
        }
      }
      expect(visited.size, `${puzzle.id} is disconnected`).toBe(7);

      // Inside visible stage bounds
      for (const poly of polys) {
        for (const v of poly) {
          const sp = unitToSvg(v);
          expect(sp.x).toBeGreaterThan(20);
          expect(sp.x).toBeLessThan(STAGE_WIDTH - 20);
          expect(sp.y).toBeGreaterThan(20);
          expect(sp.y).toBeLessThan(STAGE_HEIGHT - 20);
        }
      }

      // Passes self-evaluation
      const evalResult = evaluatePuzzle(puzzle.solution, puzzle.solution);
      expect(evalResult.isSolved, `${puzzle.id} should evaluate as solved`).toBe(true);
      expect(evalResult.coverage).toBeGreaterThanOrEqual(0.95);
    }
  });

  it('accepts swapped congruent pieces (lt1 <-> lt2, st1 <-> st2) and rejects tray layouts', () => {
    const square = TANGRAM_PUZZLES.find((p) => p.id === 'square')!;
    const swapped = square.solution.map((p) => {
      if (p.id === 'lt1') return { ...p, id: 'lt2' as const };
      if (p.id === 'lt2') return { ...p, id: 'lt1' as const };
      if (p.id === 'st1') return { ...p, id: 'st2' as const };
      if (p.id === 'st2') return { ...p, id: 'st1' as const };
      return p;
    });

    expect(evaluatePuzzle(swapped, square.solution).isSolved).toBe(true);

    const trayResult = evaluatePuzzle(createTrayPieces('puzzle'), square.solution);
    expect(trayResult.isSolved).toBe(false);
    expect(trayResult.unplacedTargetIndex).not.toBeNull();
  });
});
