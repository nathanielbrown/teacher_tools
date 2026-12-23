import { BracketMatch } from './types';

export interface MatchRect {
  x: number;
  y: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  slotYs?: [number, number];
}

export interface BracketConnector {
  id: string;
  fromMatchId: string;
  toMatchId: string;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  midX: number;
  path: string;
  isCompleted: boolean;
}

interface PendingConnector {
  id: string;
  fromMatchId: string;
  toMatchId: string;
  start: MatchRect;
  end: MatchRect;
  goingRight: boolean;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  midX: number;
  isCompleted: boolean;
}

const LANE_PADDING_Y = 10;

/**
 * Builds an orthogonal SVG path connecting (sx, sy) to (ex, ey) via vertical spine midX,
 * using straight segments when aligned and subtle quadratic-rounded corners otherwise.
 */
export const buildOrthogonalPath = (
  sx: number,
  sy: number,
  midX: number,
  ex: number,
  ey: number
): string => {
  if (Math.abs(sy - ey) < 1) {
    return `M ${sx} ${sy} H ${ex}`;
  }

  const r = Math.min(
    14,
    Math.abs(midX - sx) / 2,
    Math.abs(ex - midX) / 2,
    Math.abs(ey - sy) / 2
  );

  if (r < 1) {
    return `M ${sx} ${sy} H ${midX} V ${ey} H ${ex}`;
  }

  const dirX = ex > sx ? 1 : -1;
  const dirY = ey > sy ? 1 : -1;

  return `M ${sx} ${sy} H ${midX - dirX * r} Q ${midX} ${sy} ${midX} ${sy + dirY * r} V ${ey - dirY * r} Q ${midX} ${ey} ${midX + dirX * r} ${ey} H ${ex}`;
};

/**
 * Computes non-overlapping, slot-aligned SVG connector paths for all bracket links.
 * Assigns distinct target slot ports for 2-to-1 merges and greedily staggers vertical
 * lanes within any shared horizontal corridor so segments never overlap.
 */
export const computeBracketConnectors = (
  matches: BracketMatch[],
  positions: Record<string, MatchRect>
): BracketConnector[] => {
  const targetGroups = new Map<string, PendingConnector[]>();
  const pending: PendingConnector[] = [];

  matches.forEach((m) => {
    if (!m.nextMatchId) return;
    const start = positions[m.id];
    const end = positions[m.nextMatchId];
    if (!start || !end) return;

    const goingRight = start.x < end.x;
    const sx = goingRight ? start.right : start.left;
    const sy = start.slotYs ? (start.slotYs[0] + start.slotYs[1]) / 2 : start.y;
    const ex = goingRight ? end.left : end.right;
    const defaultEy = end.slotYs ? (end.slotYs[0] + end.slotYs[1]) / 2 : end.y;

    const item: PendingConnector = {
      id: `link-${m.id}`,
      fromMatchId: m.id,
      toMatchId: m.nextMatchId,
      start,
      end,
      goingRight,
      sx,
      sy,
      ex,
      ey: defaultEy,
      midX: (sx + ex) / 2,
      isCompleted: m.state === 'DONE',
    };

    pending.push(item);

    const groupKey = `${m.nextMatchId}:${goingRight ? 'left' : 'right'}`;
    const existing = targetGroups.get(groupKey);
    if (existing) {
      existing.push(item);
    } else {
      targetGroups.set(groupKey, [item]);
    }
  });

  // Assign distinct vertical target ports when 2+ feeders enter the same side of a match.
  targetGroups.forEach((group) => {
    if (group.length < 2) return;

    const sorted = [...group].sort((a, b) => a.start.y - b.start.y);
    const end = sorted[0].end;

    if (sorted.length === 2) {
      sorted[0].ey = end.slotYs ? end.slotYs[0] : end.top + end.height * 0.35;
      sorted[1].ey = end.slotYs ? end.slotYs[1] : end.top + end.height * 0.75;
    } else {
      const minY = end.top + 24;
      const maxY = end.bottom - 24;
      const step = (maxY - minY) / (sorted.length - 1);
      sorted.forEach((item, idx) => {
        item.ey = minY + idx * step;
      });
    }
  });

  // Defensively assign staggered vertical midX lanes within each shared horizontal corridor.
  const corridors = new Map<string, PendingConnector[]>();
  pending.forEach((item) => {
    if (Math.abs(item.sy - item.ey) < 1) {
      item.midX = (item.sx + item.ex) / 2;
      return;
    }
    const corridorKey = `${Math.round(Math.min(item.sx, item.ex) / 24)}:${Math.round(
      Math.max(item.sx, item.ex) / 24
    )}`;
    const existing = corridors.get(corridorKey);
    if (existing) {
      existing.push(item);
    } else {
      corridors.set(corridorKey, [item]);
    }
  });

  corridors.forEach((group) => {
    const sorted = [...group].sort((a, b) => {
      const minDiff = Math.min(a.sy, a.ey) - Math.min(b.sy, b.ey);
      if (minDiff !== 0) return minDiff;
      return Math.max(a.sy, a.ey) - Math.max(b.sy, b.ey);
    });

    const laneLastMaxY: number[] = [];
    const assignedLanes: number[] = [];

    sorted.forEach((item) => {
      const minY = Math.min(item.sy, item.ey);
      const maxY = Math.max(item.sy, item.ey);

      let chosenLane = -1;
      for (let lane = 0; lane < laneLastMaxY.length; lane++) {
        if (laneLastMaxY[lane] + LANE_PADDING_Y <= minY) {
          chosenLane = lane;
          break;
        }
      }

      if (chosenLane === -1) {
        chosenLane = laneLastMaxY.length;
        laneLastMaxY.push(maxY);
      } else {
        laneLastMaxY[chosenLane] = maxY;
      }

      assignedLanes.push(chosenLane);
    });

    const totalLanes = laneLastMaxY.length;
    sorted.forEach((item, idx) => {
      if (totalLanes === 1) {
        item.midX = (item.sx + item.ex) / 2;
      } else {
        const lane = assignedLanes[idx];
        item.midX = item.sx + (item.ex - item.sx) * (0.25 + (0.5 * (lane + 0.5)) / totalLanes);
      }
    });
  });

  const connectors: BracketConnector[] = pending.map((item) => ({
    id: item.id,
    fromMatchId: item.fromMatchId,
    toMatchId: item.toMatchId,
    sx: item.sx,
    sy: item.sy,
    ex: item.ex,
    ey: item.ey,
    midX: item.midX,
    path: buildOrthogonalPath(item.sx, item.sy, item.midX, item.ex, item.ey),
    isCompleted: item.isCompleted,
  }));

  // Render incomplete connectors first and completed connectors last so active lines sit on top.
  return [
    ...connectors.filter((c) => !c.isCompleted),
    ...connectors.filter((c) => c.isCompleted),
  ];
};
