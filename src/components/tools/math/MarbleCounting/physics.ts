import { shuffle } from '@utils';

export interface MarbleType {
  name: string;
  color: string;
  text: string;
  conflictsWith: readonly string[];
}

export interface MarbleItem {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
}

export interface MarbleRound {
  targetType: MarbleType;
  targetCount: number;
  options: number[];
  marbles: MarbleItem[];
}

export const MARBLE_SIZE = 48;

export const MARBLE_TYPES: readonly MarbleType[] = [
  { name: 'Red', color: 'bg-red-600', text: 'text-red-600', conflictsWith: ['Orange', 'Pink'] },
  { name: 'Orange', color: 'bg-orange-500', text: 'text-orange-500', conflictsWith: ['Red', 'Yellow'] },
  { name: 'Yellow', color: 'bg-yellow-400', text: 'text-yellow-500', conflictsWith: ['Orange'] },
  { name: 'Green', color: 'bg-emerald-500', text: 'text-emerald-600', conflictsWith: [] },
  { name: 'Blue', color: 'bg-blue-600', text: 'text-blue-600', conflictsWith: ['Purple'] },
  { name: 'Purple', color: 'bg-purple-600', text: 'text-purple-600', conflictsWith: ['Blue', 'Pink'] },
  { name: 'Pink', color: 'bg-pink-400', text: 'text-pink-500', conflictsWith: ['Red', 'Purple'] },
];

export const areMarbleTypesCompatible = (a: MarbleType, b: MarbleType): boolean =>
  a.name !== b.name &&
  !a.conflictsWith.includes(b.name) &&
  !b.conflictsWith.includes(a.name);

export const pickDistinctMarbleTypes = (count = 3): MarbleType[] => {
  for (let attempt = 0; attempt < 20; attempt++) {
    const picked: MarbleType[] = [];
    for (const candidate of shuffle([...MARBLE_TYPES])) {
      if (picked.every((existing) => areMarbleTypesCompatible(existing, candidate))) {
        picked.push(candidate);
        if (picked.length === count) return picked;
      }
    }
  }
  const fallbackNames = ['Red', 'Yellow', 'Blue'];
  return fallbackNames
    .slice(0, count)
    .map((name) => MARBLE_TYPES.find((t) => t.name === name)!)
    .filter(Boolean);
};

export const createMarbleRound = (range: string): MarbleRound => {
  const [min, max] = range.split('-').map(Number);
  const selectedTypes = pickDistinctMarbleTypes(3);
  const targetType = selectedTypes[Math.floor(Math.random() * selectedTypes.length)];

  const marbles: MarbleItem[] = [];
  let targetCount = 0;

  selectedTypes.forEach((type) => {
    const count = Math.floor(Math.random() * (max - min + 1)) + min;
    if (type.name === targetType.name) targetCount = count;

    for (let i = 0; i < count; i++) {
      marbles.push({
        id: `${type.name}-${i}-${Math.random()}`,
        name: type.name,
        x: Math.random() * 70 + 15,
        y: Math.random() * 70 + 15,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        color: type.color,
        size: MARBLE_SIZE,
      });
    }
  });

  const opts = new Set<number>([targetCount]);
  while (opts.size < 4) {
    const offset = Math.floor(Math.random() * 7) - 3;
    const fake = Math.max(1, targetCount + offset);
    opts.add(fake);
  }

  return {
    targetType,
    targetCount,
    options: Array.from(opts).sort((a, b) => a - b),
    marbles,
  };
};

export const stepMarblePhysics = (
  marbles: MarbleItem[],
  width: number,
  height: number
): MarbleItem[] => {
  if (width <= 0 || height <= 0) return marbles;

  const getBounds = (size: number) => ({
    halfX: Math.min(50, (size / 2 / width) * 100),
    halfY: Math.min(50, (size / 2 / height) * 100),
  });

  const next = marbles.map((m) => {
    const { halfX, halfY } = getBounds(m.size);
    let nx = m.x + m.vx;
    let ny = m.y + m.vy;
    let nvx = m.vx;
    let nvy = m.vy;

    if (nx <= halfX) {
      nx = halfX;
      nvx = Math.abs(nvx);
    } else if (nx >= 100 - halfX) {
      nx = 100 - halfX;
      nvx = -Math.abs(nvx);
    }

    if (ny <= halfY) {
      ny = halfY;
      nvy = Math.abs(nvy);
    } else if (ny >= 100 - halfY) {
      ny = 100 - halfY;
      nvy = -Math.abs(nvy);
    }

    return { ...m, x: nx, y: ny, vx: nvx, vy: nvy };
  });

  for (let i = 0; i < next.length; i++) {
    for (let j = i + 1; j < next.length; j++) {
      const m1 = next[i];
      const m2 = next[j];
      const dx = (m1.x - m2.x) * (width / 100);
      const dy = (m1.y - m2.y) * (height / 100);
      const distance = Math.sqrt(dx * dx + dy * dy);
      const minDist = (m1.size + m2.size) / 2;

      if (distance > 0 && distance < minDist) {
        const v1x = m1.vx;
        const v1y = m1.vy;
        m1.vx = m2.vx;
        m1.vy = m2.vy;
        m2.vx = v1x;
        m2.vy = v1y;
        const overlap = minDist - distance;
        const nx = dx / distance;
        const ny = dy / distance;
        m1.x += ((nx * overlap) / 2) * (100 / width);
        m1.y += ((ny * overlap) / 2) * (100 / height);
        m2.x -= ((nx * overlap) / 2) * (100 / width);
        m2.y -= ((ny * overlap) / 2) * (100 / height);
      }
    }
  }

  for (const m of next) {
    const { halfX, halfY } = getBounds(m.size);
    if (m.x < halfX) {
      m.x = halfX;
      m.vx = Math.abs(m.vx);
    } else if (m.x > 100 - halfX) {
      m.x = 100 - halfX;
      m.vx = -Math.abs(m.vx);
    }
    if (m.y < halfY) {
      m.y = halfY;
      m.vy = Math.abs(m.vy);
    } else if (m.y > 100 - halfY) {
      m.y = 100 - halfY;
      m.vy = -Math.abs(m.vy);
    }
  }

  return next;
};
