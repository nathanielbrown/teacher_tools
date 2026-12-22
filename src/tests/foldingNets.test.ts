import { describe, it, expect } from 'vitest';
import {
  CUBE_NET_QUIZ_ITEMS,
  CUBE_VARIANTS,
  POLYHEDRA,
  SHAPE_LIST,
  countUniqueVertices,
  foldNetFaces,
  validateCubeNet,
} from '../components/tools/math/FoldingNets/geometry3d';

describe('FoldingNets 3D geometry engine', () => {
  it('folds all 7 polyhedra and all 3 cube variants to their exact vertex count and satisfies Euler formula', () => {
    for (const shapeId of SHAPE_LIST) {
      const spec = POLYHEDRA[shapeId];
      expect(spec.faces - spec.edges + spec.vertices, `${shapeId} Euler`).toBe(2);

      const variants = shapeId === 'cube' ? CUBE_VARIANTS : [undefined];
      for (const variant of variants) {
        const net = spec.buildNet(variant);
        expect(net.length, `${shapeId}/${variant ?? 'default'} face count`).toBe(spec.faces);

        const folded = foldNetFaces(net, 1);
        const uniqueV = countUniqueVertices(folded, 0.08);
        expect(
          uniqueV,
          `${shapeId}/${variant ?? 'default'} folded vertices`
        ).toBe(spec.vertices);
      }
    }
  });

  it('validates all 10 cube net quiz items accurately (5 valid, 5 invalid)', () => {
    expect(CUBE_NET_QUIZ_ITEMS).toHaveLength(10);
    let validCount = 0;
    let invalidCount = 0;

    for (const item of CUBE_NET_QUIZ_ITEMS) {
      const result = validateCubeNet(item.cells);
      expect(result.isValid, `Quiz net ${item.id} validity`).toBe(item.isValid);
      if (item.isValid) {
        validCount++;
        expect(result.collidingFaceIds).toHaveLength(0);
      } else {
        invalidCount++;
        expect(result.collidingFaceIds.length).toBeGreaterThan(0);
      }
    }

    expect(validCount).toBe(5);
    expect(invalidCount).toBe(5);
  });
});
