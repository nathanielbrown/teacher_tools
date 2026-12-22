import type { TangramPuzzle } from './types';

/**
 * 10 mathematically verified 7-piece tangram puzzles.
 * Each puzzle uses all 7 unique pieces with zero overlap, full edge connectivity,
 * and unit-space bounds centered near (0, 0).
 */
export const TANGRAM_PUZZLES: TangramPuzzle[] = [
  {
    id: 'square',
    difficulty: 'starter',
    solution: [
      {
        id: 'lt1',
        x: 0,
        y: -1.333333,
        rotation: 180,
        flipped: false
      },
      {
        id: 'lt2',
        x: -1.333333,
        y: 0,
        rotation: 90,
        flipped: false
      },
      {
        id: 'mt',
        x: 1.333333,
        y: 1.333333,
        rotation: 0,
        flipped: false
      },
      {
        id: 'st1',
        x: 1.666667,
        y: -1,
        rotation: 270,
        flipped: false
      },
      {
        id: 'sq',
        x: 1,
        y: 0,
        rotation: 0,
        flipped: false
      },
      {
        id: 'st2',
        x: 0,
        y: 0.666667,
        rotation: 0,
        flipped: false
      },
      {
        id: 'para',
        x: -0.5,
        y: 1.5,
        rotation: 0,
        flipped: false
      }
    ]
  },
  {
    id: 'house',
    difficulty: 'starter',
    solution: [
      {
        id: 'lt1',
        x: 0.471405,
        y: 2.592725,
        rotation: 135,
        flipped: false
      },
      {
        id: 'lt2',
        x: -0.471405,
        y: 1.649916,
        rotation: 315,
        flipped: false
      },
      {
        id: 'mt',
        x: 0,
        y: 0.235702,
        rotation: 225,
        flipped: false
      },
      {
        id: 'sq',
        x: 2.12132,
        y: 2.828427,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: 1.885618,
        y: 1.649916,
        rotation: 225,
        flipped: false
      },
      {
        id: 'st2',
        x: -1.885618,
        y: 3.064129,
        rotation: 135,
        flipped: false
      },
      {
        id: 'para',
        x: 0.707107,
        y: -2.12132,
        rotation: 315,
        flipped: false
      }
    ]
  },
  {
    id: 'arrow',
    difficulty: 'starter',
    solution: [
      {
        id: 'lt1',
        x: 2.357023,
        y: -0.942809,
        rotation: 225,
        flipped: false
      },
      {
        id: 'lt2',
        x: 2.357023,
        y: 0.942809,
        rotation: 315,
        flipped: false
      },
      {
        id: 'sq',
        x: 0.707107,
        y: -0.707107,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: -0.471405,
        y: -0.471405,
        rotation: 135,
        flipped: false
      },
      {
        id: 'mt',
        x: 0,
        y: 0.471405,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st2',
        x: 0.942809,
        y: 0.942809,
        rotation: 135,
        flipped: false
      },
      {
        id: 'para',
        x: -2.828427,
        y: -0.707107,
        rotation: 225,
        flipped: false
      }
    ]
  },
  {
    id: 'boat',
    difficulty: 'explorer',
    solution: [
      {
        id: 'para',
        x: -1.414214,
        y: 2.12132,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: -0.471405,
        y: 1.885618,
        rotation: 45,
        flipped: false
      },
      {
        id: 'sq',
        x: 0.707107,
        y: 2.12132,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st2',
        x: 1.885618,
        y: 2.357023,
        rotation: 225,
        flipped: false
      },
      {
        id: 'lt1',
        x: -0.942809,
        y: 0.471405,
        rotation: 135,
        flipped: false
      },
      {
        id: 'lt2',
        x: 0.942809,
        y: 0.471405,
        rotation: 225,
        flipped: false
      },
      {
        id: 'mt',
        x: -0.942809,
        y: -1.414214,
        rotation: 315,
        flipped: false
      }
    ]
  },
  {
    id: 'cat',
    difficulty: 'explorer',
    solution: [
      {
        id: 'lt1',
        x: -1.649916,
        y: 1.885618,
        rotation: 135,
        flipped: false
      },
      {
        id: 'lt2',
        x: 0.235702,
        y: 0.942809,
        rotation: 315,
        flipped: false
      },
      {
        id: 'sq',
        x: 1.414214,
        y: -0.707107,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: 0.235702,
        y: -1.885618,
        rotation: 135,
        flipped: false
      },
      {
        id: 'st2',
        x: 2.592725,
        y: -1.885618,
        rotation: 225,
        flipped: false
      },
      {
        id: 'mt',
        x: 1.649916,
        y: 1.414214,
        rotation: 135,
        flipped: false
      },
      {
        id: 'para',
        x: -2.828427,
        y: 1.414214,
        rotation: 315,
        flipped: false
      }
    ]
  },
  {
    id: 'fish',
    difficulty: 'explorer',
    solution: [
      {
        id: 'lt1',
        x: 0.942809,
        y: -0.942809,
        rotation: 225,
        flipped: false
      },
      {
        id: 'lt2',
        x: 0.942809,
        y: 0.942809,
        rotation: 315,
        flipped: false
      },
      {
        id: 'sq',
        x: -0.707107,
        y: -0.707107,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: -0.471405,
        y: 0.942809,
        rotation: 135,
        flipped: false
      },
      {
        id: 'st2',
        x: -0.942809,
        y: -1.885618,
        rotation: 225,
        flipped: false
      },
      {
        id: 'para',
        x: -2.12132,
        y: 1.414214,
        rotation: 135,
        flipped: false
      },
      {
        id: 'mt',
        x: -2.357023,
        y: 0,
        rotation: 315,
        flipped: false
      }
    ]
  },
  {
    id: 'candle',
    difficulty: 'explorer',
    solution: [
      {
        id: 'lt1',
        x: -0.942809,
        y: 1.649916,
        rotation: 45,
        flipped: false
      },
      {
        id: 'lt2',
        x: 0.942809,
        y: 1.649916,
        rotation: 315,
        flipped: false
      },
      {
        id: 'sq',
        x: -0.707107,
        y: 0,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: 0.471405,
        y: 0.235702,
        rotation: 225,
        flipped: false
      },
      {
        id: 'st2',
        x: 0.942809,
        y: -0.235702,
        rotation: 45,
        flipped: false
      },
      {
        id: 'para',
        x: 0,
        y: -1.414214,
        rotation: 45,
        flipped: false
      },
      {
        id: 'mt',
        x: 0,
        y: -2.592725,
        rotation: 225,
        flipped: false
      }
    ]
  },
  {
    id: 'swan',
    difficulty: 'master',
    solution: [
      {
        id: 'lt1',
        x: -1.649916,
        y: 2.592725,
        rotation: 135,
        flipped: false
      },
      {
        id: 'lt2',
        x: 0.235702,
        y: 1.649916,
        rotation: 315,
        flipped: false
      },
      {
        id: 'mt',
        x: -3.064129,
        y: 2.12132,
        rotation: 315,
        flipped: false
      },
      {
        id: 'para',
        x: 1.414214,
        y: -0.707107,
        rotation: 315,
        flipped: false
      },
      {
        id: 'sq',
        x: 1.414214,
        y: -2.828427,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: 0.235702,
        y: -2.592725,
        rotation: 135,
        flipped: false
      },
      {
        id: 'st2',
        x: 2.592725,
        y: -1.649916,
        rotation: 315,
        flipped: false
      }
    ]
  },
  {
    id: 'fox',
    difficulty: 'master',
    solution: [
      {
        id: 'lt1',
        x: 0.942809,
        y: -0.235702,
        rotation: 225,
        flipped: false
      },
      {
        id: 'lt2',
        x: -0.942809,
        y: 2.592725,
        rotation: 135,
        flipped: false
      },
      {
        id: 'sq',
        x: 2.12132,
        y: -1.414214,
        rotation: 45,
        flipped: false
      },
      {
        id: 'st1',
        x: 0.942809,
        y: -2.592725,
        rotation: 135,
        flipped: false
      },
      {
        id: 'st2',
        x: 2.357023,
        y: -0.235702,
        rotation: 45,
        flipped: false
      },
      {
        id: 'mt',
        x: 1.414214,
        y: 3.064129,
        rotation: 225,
        flipped: false
      },
      {
        id: 'para',
        x: -2.12132,
        y: 2.12132,
        rotation: 315,
        flipped: false
      }
    ]
  },
  {
    id: 'rocket',
    difficulty: 'master',
    solution: [
      {
        id: 'mt',
        x: 0,
        y: -1.885618,
        rotation: 225,
        flipped: false
      },
      {
        id: 'lt1',
        x: 0.471405,
        y: 0.471405,
        rotation: 135,
        flipped: false
      },
      {
        id: 'lt2',
        x: -0.471405,
        y: -0.471405,
        rotation: 315,
        flipped: false
      },
      {
        id: 'st1',
        x: -1.885618,
        y: 0.942809,
        rotation: 135,
        flipped: false
      },
      {
        id: 'st2',
        x: 1.885618,
        y: 0.942809,
        rotation: 225,
        flipped: false
      },
      {
        id: 'sq',
        x: -0.707107,
        y: 2.12132,
        rotation: 45,
        flipped: false
      },
      {
        id: 'para',
        x: 1.414214,
        y: 2.12132,
        rotation: 45,
        flipped: false
      }
    ]
  }
];

export const getPuzzleById = (id: string): TangramPuzzle =>
  TANGRAM_PUZZLES.find((p) => p.id === id) ?? TANGRAM_PUZZLES[0];
