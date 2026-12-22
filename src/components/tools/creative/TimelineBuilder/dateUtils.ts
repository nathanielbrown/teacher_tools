import {
  MONTH_NAMES,
  TimelineDateGroup,
  TimelineEvent,
  TimelineEventColor,
  TimelineGroupGranularity,
  TimelineRenderNode,
  TimelineScale,
  TimelineZoom,
} from './types';

export const formatCompactYear = (year: number): string => {
  const era = year < 0 ? ' BCE' : '';
  const absYear = Math.abs(year);
  let yearStr: string;
  if (absYear >= 1000000) {
    const millions = absYear / 1000000;
    yearStr = Number.isInteger(millions) ? `${millions}M` : `${millions.toFixed(1)}M`;
  } else {
    yearStr = absYear.toLocaleString();
  }
  return `${yearStr}${era}`;
};

export const formatEventDate = (
  dateType: 'year' | 'month' | 'date' | 'datetime',
  year: number,
  month?: number,
  day?: number,
  time?: string
): string => {
  const yearWithEra = formatCompactYear(year);

  if (dateType === 'year') {
    return yearWithEra;
  }

  const monthStr = month && month >= 1 && month <= 12 ? MONTH_NAMES[month - 1] : '--';

  if (dateType === 'month') {
    return `${monthStr} ${yearWithEra}`;
  }

  if (dateType === 'date') {
    return `${day || '--'} ${monthStr} ${yearWithEra}`;
  }

  if (dateType === 'datetime') {
    const timeStr = time ? ` ${time}` : '';
    return `${day || '--'} ${monthStr} ${yearWithEra}${timeStr}`;
  }

  return yearWithEra;
};

export const formatEventDateRange = (event: Omit<TimelineEvent, 'id'>): string => {
  const start = formatEventDate(
    event.dateType,
    event.year,
    event.month,
    event.day,
    event.time
  );
  if (event.endYear === undefined) return start;

  const endDateType: TimelineEvent['dateType'] = event.endDay
    ? 'date'
    : event.endMonth
      ? 'month'
      : 'year';
  const end = formatEventDate(endDateType, event.endYear, event.endMonth, event.endDay);
  return `${start} – ${end}`;
};

export const getEventSortValue = (event: Omit<TimelineEvent, 'id'>): number => {
  const shiftedYear = event.year + 1000000000;
  const monthVal = event.month ?? 0;
  const dayVal = event.day ?? 0;
  let timeVal = 0;
  if (event.time) {
    const [h, m] = event.time.split(':').map(Number);
    timeVal = (h || 0) * 60 + (m || 0);
  }
  return shiftedYear * 1000000 + monthVal * 10000 + dayVal * 100 + timeVal;
};

export const getEventLinearValue = (event: Omit<TimelineEvent, 'id'>): number => {
  const y = event.year;
  const m = (event.month ?? 1) - 1;
  const d = (event.day ?? 1) - 1;
  let t = 0;
  if (event.time) {
    const [h, min] = event.time.split(':').map(Number);
    t = ((h || 0) * 60 + (min || 0)) / 1440;
  }
  return y + m / 12 + d / 365 + t / 365;
};

export const getEventEndLinearValue = (event: Omit<TimelineEvent, 'id'>): number | null => {
  if (event.endYear === undefined) return null;
  const y = event.endYear;
  const m = (event.endMonth ?? 1) - 1;
  const d = (event.endDay ?? 1) - 1;
  return y + m / 12 + d / 365;
};

export const getLinearDateDetails = (val: number) => {
  const year = Math.floor(val);
  const fractionalPart = Math.max(0, val - year);
  const totalDays = fractionalPart * 365;
  const monthIdx = Math.min(11, Math.max(0, Math.floor(totalDays / 30.416)));
  const day = Math.min(31, Math.max(1, Math.floor(totalDays % 30.416) + 1));
  const timeFraction = (totalDays % 1) * 24;
  const hour = Math.min(23, Math.max(0, Math.floor(timeFraction)));
  const minute = Math.min(59, Math.max(0, Math.floor((timeFraction % 1) * 60)));

  return {
    year,
    month: monthIdx + 1,
    day,
    hour,
    minute,
  };
};

export const formatTickLabel = (tickVal: number, scale: TimelineScale): string => {
  const { year, month, day, hour, minute } = getLinearDateDetails(tickVal);

  switch (scale) {
    case 'daily': {
      const hh = String(hour).padStart(2, '0');
      const mm = String(minute).padStart(2, '0');
      return `${hh}:${mm}`;
    }
    case 'monthly': {
      const monthName = MONTH_NAMES[month - 1] || '';
      return `${day} ${monthName}`;
    }
    case 'yearly': {
      return MONTH_NAMES[month - 1] || '';
    }
    case 'decade':
    case 'century':
    case 'dynamic':
    default: {
      return formatCompactYear(year);
    }
  }
};

export const getCappedIncrements = (y1: number, y2: number, step: number): number[] => {
  if (step <= 0) return [];

  const start = Math.ceil((y1 + 1) / step) * step;
  const end = Math.floor((y2 - 1) / step) * step;

  if (start > end) return [];

  const count = Math.floor((end - start) / step) + 1;
  if (count <= 8) {
    const list: number[] = [];
    for (let y = start; y <= end; y += step) {
      list.push(y);
    }
    return list;
  }

  const list: number[] = [];
  const stepMultiplier = Math.ceil(count / 6);
  const actualStep = step * stepMultiplier;

  const newStart = Math.ceil((y1 + 1) / actualStep) * actualStep;
  const newEnd = Math.floor((y2 - 1) / actualStep) * actualStep;

  for (let y = newStart; y <= newEnd; y += actualStep) {
    list.push(y);
  }
  return list;
};

export const sortEventsInYear = (eventsInYear: TimelineEvent[]): TimelineEvent[] => {
  return [...eventsInYear].sort((a, b) => {
    const aMonth = a.month ?? 0;
    const bMonth = b.month ?? 0;
    if (aMonth !== bMonth) return aMonth - bMonth;

    const aDay = a.day ?? 0;
    const bDay = b.day ?? 0;
    if (aDay !== bDay) return aDay - bDay;

    const aTime = a.time ?? '';
    const bTime = b.time ?? '';
    return aTime.localeCompare(bTime);
  });
};

export interface TimelineScaleResult {
  scale: TimelineScale;
  startBound: number;
  endBound: number;
  ticks: number[];
}

interface ZoomInBucket {
  maxDistance: number;
  scale: TimelineScale;
  unit: number;
  step: number;
  edgeBuffer: number;
  epsilonRatio: number;
}

const ZOOM_IN_BUCKETS: readonly ZoomInBucket[] = [
  { maxDistance: 1 / 365, scale: 'daily', unit: 1 / 365, step: 1 / 2190, edgeBuffer: 0.05 / 365, epsilonRatio: 0.01 },
  { maxDistance: 1 / 12, scale: 'monthly', unit: 1 / 12, step: 5 / 365, edgeBuffer: 0.05 / 12, epsilonRatio: 0.01 },
  { maxDistance: 1, scale: 'yearly', unit: 1, step: 1 / 12, edgeBuffer: 0.05, epsilonRatio: 0.01 },
  { maxDistance: 10, scale: 'decade', unit: 10, step: 1, edgeBuffer: 0.5, epsilonRatio: 0 },
  { maxDistance: 100, scale: 'century', unit: 100, step: 10, edgeBuffer: 5, epsilonRatio: 0 },
];

export const computeTimelineViewScale = (
  visibleEvents: TimelineEvent[],
  minYear: number,
  maxYear: number,
  zoom: TimelineZoom
): TimelineScaleResult => {
  const minVisibleYear = visibleEvents.length > 0 ? visibleEvents[0].year : minYear;
  const maxVisibleYear =
    visibleEvents.length > 0 ? visibleEvents[visibleEvents.length - 1].year : maxYear;
  const visibleDiff = maxVisibleYear - minVisibleYear;

  if (zoom === 'out') {
    const margin = visibleDiff > 0 ? visibleDiff * 0.05 : 10;
    const startBound = minVisibleYear - margin;
    const endBound = maxVisibleYear + margin;
    const step = visibleDiff > 150 ? 100 : visibleDiff > 15 ? 10 : visibleDiff > 1 ? 1 : 0;
    return {
      scale: 'dynamic',
      startBound,
      endBound,
      ticks: step > 0 ? getCappedIncrements(startBound, endBound, step) : [],
    };
  }

  const minVal = visibleEvents.length > 0 ? getEventLinearValue(visibleEvents[0]) : minYear;
  const maxVal =
    visibleEvents.length > 0
      ? getEventLinearValue(visibleEvents[visibleEvents.length - 1])
      : maxYear;
  const distance = maxVal - minVal;

  const bucket = ZOOM_IN_BUCKETS.find((b) => distance <= b.maxDistance);
  if (bucket) {
    const b1 = Math.floor(minVal / bucket.unit) * bucket.unit;
    const b2 = Math.floor(maxVal / bucket.unit) * bucket.unit;
    let startBound: number;
    let endBound: number;
    if (b1 === b2) {
      startBound = b1;
      endBound = b1 + bucket.unit;
    } else {
      const center = (minVal + maxVal) / 2;
      startBound = center - bucket.unit / 2;
      endBound = center + bucket.unit / 2;
    }

    const ticks: number[] = [];
    const startTick = Math.ceil(startBound / bucket.step) * bucket.step;
    const endTick = Math.floor(endBound / bucket.step) * bucket.step;
    const endEpsilon = bucket.step * bucket.epsilonRatio;
    for (let t = startTick; t <= endTick + endEpsilon; t += bucket.step) {
      if (t > startBound + bucket.edgeBuffer && t < endBound - bucket.edgeBuffer) {
        ticks.push(t);
      }
    }
    return { scale: bucket.scale, startBound, endBound, ticks };
  }

  const margin = distance > 0 ? distance * 0.05 : 10;
  const startBound = minVal - margin;
  const endBound = maxVal + margin;
  let step = 100;
  if (distance > 1000000) step = 100000;
  else if (distance > 100000) step = 10000;
  else if (distance > 10000) step = 1000;
  else if (distance > 1000) step = 500;

  return {
    scale: 'dynamic',
    startBound,
    endBound,
    ticks: getCappedIncrements(startBound, endBound, step),
  };
};

/**
 * Computes scale bounds and ticks across all events (including optional range end dates)
 * for Proportional view.
 */
export const computeProportionalScale = (sortedEvents: TimelineEvent[]): TimelineScaleResult => {
  if (sortedEvents.length === 0) {
    return { scale: 'dynamic', startBound: 0, endBound: 100, ticks: [] };
  }

  let minVal = Infinity;
  let maxVal = -Infinity;

  for (const ev of sortedEvents) {
    const start = getEventLinearValue(ev);
    const end = getEventEndLinearValue(ev);
    if (start < minVal) minVal = start;
    if (start > maxVal) maxVal = start;
    if (end !== null) {
      if (end < minVal) minVal = end;
      if (end > maxVal) maxVal = end;
    }
  }

  const distance = maxVal - minVal;

  if (distance === 0) {
    return {
      scale: 'dynamic',
      startBound: minVal - 5,
      endBound: maxVal + 5,
      ticks: [],
    };
  }

  if (distance <= 1 / 365) {
    const margin = Math.max(1 / 1440, distance * 0.15);
    const startBound = minVal - margin;
    const endBound = maxVal + margin;
    const step = 1 / 2190; // ~4 hours
    const ticks: number[] = [];
    for (let t = Math.ceil(startBound / step) * step; t < endBound; t += step) {
      if (t > startBound + margin * 0.2 && t < endBound - margin * 0.2) ticks.push(t);
    }
    return { scale: 'daily', startBound, endBound, ticks: ticks.slice(0, 8) };
  }

  if (distance <= 1 / 12) {
    const margin = Math.max(1 / 365, distance * 0.12);
    const startBound = minVal - margin;
    const endBound = maxVal + margin;
    const step = 5 / 365;
    const ticks: number[] = [];
    for (let t = Math.ceil(startBound / step) * step; t < endBound; t += step) {
      if (t > startBound + margin * 0.2 && t < endBound - margin * 0.2) ticks.push(t);
    }
    return { scale: 'monthly', startBound, endBound, ticks: ticks.slice(0, 8) };
  }

  if (distance <= 1.2) {
    const margin = Math.max(1 / 24, distance * 0.1);
    const startBound = minVal - margin;
    const endBound = maxVal + margin;
    const step = 1 / 12;
    const ticks: number[] = [];
    for (let t = Math.ceil(startBound / step) * step; t < endBound; t += step) {
      if (t > startBound + margin * 0.2 && t < endBound - margin * 0.2) ticks.push(t);
    }
    return { scale: 'yearly', startBound, endBound, ticks: ticks.slice(0, 10) };
  }

  const margin = distance * 0.06;
  const startBound = minVal - margin;
  const endBound = maxVal + margin;

  let step = 1;
  if (distance > 100000000) step = 50000000;
  else if (distance > 10000000) step = 5000000;
  else if (distance > 1000000) step = 500000;
  else if (distance > 100000) step = 50000;
  else if (distance > 10000) step = 5000;
  else if (distance > 1000) step = 500;
  else if (distance > 150) step = 100;
  else if (distance > 30) step = 10;
  else if (distance > 10) step = 5;

  const scale: TimelineScale =
    distance <= 10 ? 'decade' : distance <= 100 ? 'century' : 'dynamic';

  return {
    scale,
    startBound,
    endBound,
    ticks: getCappedIncrements(startBound, endBound, step),
  };
};

/**
 * Compacts overlapping card clusters on each side of the axis and clamps card centers inside
 * `[size/2 + edgePad, axisLengthPx - size/2 - edgePad]` so cards never clip off container edges.
 */
export const computeAxisOffsets = (
  renderNodes: TimelineRenderNode[],
  axisLengthPx: number,
  getPositionPercent: (val: number) => number,
  getCardSize: (node: TimelineRenderNode) => number,
  gap = 10,
  edgePad = 8
): number[] => {
  const offsets = new Array<number>(renderNodes.length).fill(0);
  if (axisLengthPx <= 0) return offsets;

  [true, false].forEach((sideEven) => {
    const sideIndices = renderNodes
      .map((node, index) => ({ node, index }))
      .filter((entry) => entry.node.isEven === sideEven);

    if (sideIndices.length === 0) return;

    const sizes = sideIndices.map(({ node }) => getCardSize(node));
    const originals = sideIndices.map(
      ({ node }) => (getPositionPercent(node.linearVal) / 100) * axisLengthPx
    );

    const clusters: number[][] = [];
    for (let k = 0; k < sideIndices.length; k++) {
      if (k === 0) {
        clusters.push([0]);
      } else {
        const requiredDist = (sizes[k - 1] + sizes[k]) / 2 + gap;
        if (originals[k] - originals[k - 1] < requiredDist) {
          clusters[clusters.length - 1].push(k);
        } else {
          clusters.push([k]);
        }
      }
    }

    const compacted = new Array<number>(sideIndices.length).fill(0);
    clusters.forEach((cluster) => {
      const pivotIdx = Math.floor(cluster.length / 2);
      const pivotK = cluster[pivotIdx];
      compacted[pivotK] = originals[pivotK];

      for (let j = pivotIdx + 1; j < cluster.length; j++) {
        const currK = cluster[j];
        const prevK = cluster[j - 1];
        compacted[currK] = compacted[prevK] + (sizes[prevK] + sizes[currK]) / 2 + gap;
      }

      for (let j = pivotIdx - 1; j >= 0; j--) {
        const currK = cluster[j];
        const nextK = cluster[j + 1];
        compacted[currK] = compacted[nextK] - (sizes[currK] + sizes[nextK]) / 2 - gap;
      }
    });

    // Forward pass to ensure no overlap between adjacent clusters after compaction
    for (let k = 1; k < sideIndices.length; k++) {
      const minAllowed = compacted[k - 1] + (sizes[k - 1] + sizes[k]) / 2 + gap;
      if (compacted[k] < minAllowed) {
        compacted[k] = minAllowed;
      }
    }

    // Clamp to axis edges if total span fits within axisLengthPx
    const minCenterFirst = sizes[0] / 2 + edgePad;
    const maxCenterLast = axisLengthPx - sizes[sizes.length - 1] / 2 - edgePad;
    const totalOccupied =
      sizes.reduce((sum, s) => sum + s, 0) + Math.max(0, sideIndices.length - 1) * gap;

    if (totalOccupied + edgePad * 2 <= axisLengthPx) {
      if (compacted[0] < minCenterFirst) {
        compacted[0] = minCenterFirst;
        for (let k = 1; k < sideIndices.length; k++) {
          const minAllowed = compacted[k - 1] + (sizes[k - 1] + sizes[k]) / 2 + gap;
          if (compacted[k] < minAllowed) compacted[k] = minAllowed;
        }
      }
      const lastIdx = sideIndices.length - 1;
      if (compacted[lastIdx] > maxCenterLast) {
        compacted[lastIdx] = maxCenterLast;
        for (let k = lastIdx - 1; k >= 0; k--) {
          const maxAllowed = compacted[k + 1] - (sizes[k] + sizes[k + 1]) / 2 - gap;
          if (compacted[k] > maxAllowed) compacted[k] = maxAllowed;
        }
      }
    }

    sideIndices.forEach(({ index }, k) => {
      offsets[index] = compacted[k] - originals[k];
    });
  });

  return offsets;
};

const extractHourToken = (time?: string): string => {
  if (!time) return '';
  const match = time.trim().match(/^(\d{1,2}):\d{2}$/);
  if (!match) return '';
  const hh = Number(match[1]);
  if (!Number.isInteger(hh) || hh < 0 || hh > 23) return '';
  return String(hh).padStart(2, '0');
};

/**
 * Computes a grouping key for events at the given granularity
 * (`century`, `decade`, `year`, `month`, `day`, or `hour`).
 */
export const getEventDateGroupKey = (
  event: Omit<TimelineEvent, 'id'>,
  granularity: TimelineGroupGranularity = 'day'
): string => {
  switch (granularity) {
    case 'century': {
      const c =
        event.year >= 0
          ? Math.floor(event.year / 100) * 100
          : -Math.floor(Math.abs(event.year) / 100) * 100;
      return `${c}`;
    }
    case 'decade': {
      const d =
        event.year >= 0
          ? Math.floor(event.year / 10) * 10
          : -Math.floor(Math.abs(event.year) / 10) * 10;
      return `${d}`;
    }
    case 'year':
      return `${event.year}`;
    case 'month':
      return `${event.year}|${event.month ?? 0}`;
    case 'hour':
      return `${event.year}|${event.month ?? 0}|${event.day ?? 0}|${extractHourToken(event.time)}`;
    case 'day':
    default:
      return `${event.year}|${event.month ?? 0}|${event.day ?? 0}`;
  }
};

interface GranularityEvaluation {
  granularity: TimelineGroupGranularity;
  buckets: Map<string, TimelineEvent[]>;
  maxBlobRatio: number;
}

const GRANULARITIES: readonly TimelineGroupGranularity[] = [
  'century',
  'decade',
  'year',
  'month',
  'day',
  'hour',
];

const evaluateGranularity = (
  sortedEvents: TimelineEvent[],
  granularity: TimelineGroupGranularity
): GranularityEvaluation => {
  const buckets = new Map<string, TimelineEvent[]>();
  for (const ev of sortedEvents) {
    const key = getEventDateGroupKey(ev, granularity);
    const list = buckets.get(key);
    if (list) {
      list.push(ev);
    } else {
      buckets.set(key, [ev]);
    }
  }

  const total = sortedEvents.length;
  let maxGroupSize = 0;
  for (const list of buckets.values()) {
    if (list.length > maxGroupSize) maxGroupSize = list.length;
  }

  return {
    granularity,
    buckets,
    maxBlobRatio: total > 0 ? maxGroupSize / total : 0,
  };
};

/**
 * Tries grouping by `century`, `decade`, `year`, `month`, `day`, then `hour`,
 * selecting the first granularity that does not put more than 50% of events in a single group.
 */
export const selectSmartGroupGranularity = (
  sortedEvents: TimelineEvent[]
): TimelineGroupGranularity => {
  if (sortedEvents.length === 0) return 'year';
  if (sortedEvents.length === 1) {
    const only = sortedEvents[0];
    if (only.day) return 'day';
    if (only.month) return 'month';
    return 'year';
  }

  for (const granularity of GRANULARITIES) {
    const { maxBlobRatio } = evaluateGranularity(sortedEvents, granularity);
    if (maxBlobRatio <= 0.5) {
      return granularity;
    }
  }

  return sortedEvents.some((ev) => Boolean(extractHourToken(ev.time))) ? 'hour' : 'day';
};

const formatPlainYear = (year: number): string => {
  if (Math.abs(year) >= 1000000) return formatCompactYear(year);
  if (year < 0) return `${Math.abs(year)} BCE`;
  return `${year}`;
};

const formatGroupLabel = (
  events: TimelineEvent[],
  granularity: TimelineGroupGranularity
): string => {
  const first = events[0];

  if (granularity === 'century') {
    if (Math.abs(first.year) >= 1000000) return formatCompactYear(first.year);
    if (first.year < 0) return `${Math.floor(Math.abs(first.year) / 100) * 100}s BCE`;
    return `${Math.floor(first.year / 100) * 100}s`;
  }

  if (granularity === 'decade') {
    if (Math.abs(first.year) >= 1000000) return formatCompactYear(first.year);
    if (first.year < 0) return `${Math.floor(Math.abs(first.year) / 10) * 10}s BCE`;
    return `${Math.floor(first.year / 10) * 10}s`;
  }

  const yearLabel = formatPlainYear(first.year);
  if (granularity === 'year') {
    return yearLabel;
  }

  const monthLabel = first.month ? `${MONTH_NAMES[first.month - 1]} ${yearLabel}` : yearLabel;
  if (granularity === 'month') {
    return monthLabel;
  }

  const dayLabel =
    first.day && first.month
      ? `${first.day} ${MONTH_NAMES[first.month - 1]} ${yearLabel}`
      : monthLabel;

  if (granularity === 'hour') {
    const hh = extractHourToken(first.time);
    if (hh && first.day && first.month) {
      return `${dayLabel} ${hh}:00`;
    }
  }

  return dayLabel;
};

/**
 * Groups chronologically sorted events using smart granularity selection for Collapsed mode.
 */
export const groupEventsByDate = (sortedEvents: TimelineEvent[]): TimelineDateGroup[] => {
  if (sortedEvents.length === 0) return [];

  const granularity = selectSmartGroupGranularity(sortedEvents);
  const { buckets } = evaluateGranularity(sortedEvents, granularity);

  const groups: TimelineDateGroup[] = [];
  for (const [rawKey, events] of buckets.entries()) {
    const first = events[0];
    const colors: TimelineEventColor[] = [];
    for (const ev of events) {
      const c = ev.color ?? 'indigo';
      if (!colors.includes(c)) colors.push(c);
    }
    groups.push({
      key: `${granularity}:${rawKey}`,
      label: formatGroupLabel(events, granularity),
      linearVal: getEventLinearValue(first),
      endLinearVal:
        granularity === 'century' || granularity === 'decade'
          ? null
          : events.length === 1
            ? getEventEndLinearValue(first)
            : null,
      events,
      colors,
      granularity,
    });
  }

  return groups;
};
