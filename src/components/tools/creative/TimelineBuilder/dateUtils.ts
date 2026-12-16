import {
  MONTH_NAMES,
  TimelineEvent,
  TimelineRenderNode,
  TimelineScale,
  TimelineZoom,
} from './types';

export const formatCompactYear = (year: number): string => {
  const era = year < 0 ? ' BCE' : '';
  const absYear = Math.abs(year);
  const yearStr =
    absYear >= 1000000 ? `${(absYear / 1000000).toFixed(0)}M` : absYear.toLocaleString();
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

export interface BulkValidationResult {
  isValid: boolean;
  error?: string;
  parsedEvents: Omit<TimelineEvent, 'id'>[];
}

const isEmojiToken = (str: string): boolean => {
  if (!str) return false;
  const charCode = str.charCodeAt(0);
  return str.length <= 2 && (charCode > 127 || /\p{Emoji}/u.test(str));
};

export const validateBulkEvents = (text: string): BulkValidationResult => {
  if (!text.trim()) {
    return { isValid: false, parsedEvents: [] };
  }

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const parsedEvents: Omit<TimelineEvent, 'id'>[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const parts = line.split(',');
    if (parts.length < 2) {
      return {
        isValid: false,
        error: `Line ${i + 1}: Must contain date and description, separated by a comma (e.g. "1969, details").`,
        parsedEvents: [],
      };
    }

    const datePart = parts[0].trim();
    let emoji = 'ℹ️';
    let details = '';
    const secondPart = parts[1].trim();

    if (isEmojiToken(secondPart)) {
      emoji = secondPart;
      details = parts.slice(2).join(',').trim();
    } else {
      details = parts.slice(1).join(',').trim();
    }

    if (!details) {
      return {
        isValid: false,
        error: `Line ${i + 1}: Description cannot be empty.`,
        parsedEvents: [],
      };
    }

    let year = NaN;
    let month: number | undefined;
    let day: number | undefined;
    let time: string | undefined;
    let dateType: 'year' | 'month' | 'date' | 'datetime' = 'year';

    const isBCE = datePart.toLowerCase().includes('bce');
    const cleanBCEStr = datePart.toLowerCase().replace('bce', '').trim();

    const parseYearToken = (tok: string): number => {
      if (tok.toLowerCase().endsWith('m')) {
        const num = parseFloat(tok.slice(0, -1));
        return isBCE ? -Math.round(num * 1000000) : Math.round(num * 1000000);
      }
      const num = parseInt(tok, 10);
      return isBCE ? -Math.abs(num) : num;
    };

    if (cleanBCEStr.includes('/')) {
      const slashParts = cleanBCEStr.split('/');
      if (slashParts.length >= 2) {
        year = parseYearToken(slashParts[0].trim());
        month = parseInt(slashParts[1].trim(), 10);
        dateType = 'month';

        if (slashParts.length >= 3) {
          const dayTimeTokens = slashParts[2].trim().split(/\s+/).filter(Boolean);
          if (dayTimeTokens.length >= 1) {
            day = parseInt(dayTimeTokens[0], 10);
            dateType = 'date';
          }
          if (dayTimeTokens.length >= 2) {
            time = dayTimeTokens[1];
            dateType = 'datetime';
          }
        }
      }
    } else {
      const dateTokens = cleanBCEStr.split(/\s+/).filter(Boolean);
      if (dateTokens.length === 1) {
        year = parseYearToken(dateTokens[0]);
        dateType = 'year';
      } else if (dateTokens.length >= 2) {
        const findMonth = (tok: string) => {
          const t = tok.toLowerCase().slice(0, 3);
          return MONTH_NAMES.findIndex((m) => m.toLowerCase() === t);
        };

        const m0 = findMonth(dateTokens[0]);
        const m1 = findMonth(dateTokens[1]);

        if (m1 !== -1) {
          year = parseYearToken(dateTokens[0]);
          month = m1 + 1;
          dateType = 'month';
        } else if (m0 !== -1) {
          year = parseYearToken(dateTokens[1]);
          month = m0 + 1;
          dateType = 'month';
        } else {
          const m1Three = dateTokens.length >= 3 ? findMonth(dateTokens[1]) : -1;
          if (m1Three !== -1) {
            day = parseInt(dateTokens[0], 10);
            month = m1Three + 1;
            year = parseYearToken(dateTokens[2]);
            dateType = 'date';
            if (dateTokens.length >= 4) {
              time = dateTokens[3];
              dateType = 'datetime';
            }
          } else {
            return {
              isValid: false,
              error: `Line ${i + 1}: Invalid date format "${datePart}". Supports: year, year/month, year/month/day, year/month/day time, year month.`,
              parsedEvents: [],
            };
          }
        }
      }
    }

    if (Number.isNaN(year)) {
      return {
        isValid: false,
        error: `Line ${i + 1}: Year is invalid or missing in date "${datePart}".`,
        parsedEvents: [],
      };
    }
    if (month !== undefined && (Number.isNaN(month) || month < 1 || month > 12)) {
      return {
        isValid: false,
        error: `Line ${i + 1}: Month must be a number between 1 and 12, or a valid month name.`,
        parsedEvents: [],
      };
    }
    if (day !== undefined && (Number.isNaN(day) || day < 1 || day > 31)) {
      return {
        isValid: false,
        error: `Line ${i + 1}: Day must be between 1 and 31.`,
        parsedEvents: [],
      };
    }

    parsedEvents.push({
      dateType,
      year,
      month,
      day,
      time,
      text: details,
      emoji,
    });
  }

  return { isValid: true, parsedEvents };
};

/**
 * Compacts overlapping card clusters around each cluster's median pivot so cards never collide.
 */
export const computeAxisOffsets = (
  renderNodes: TimelineRenderNode[],
  axisLengthPx: number,
  getPositionPercent: (val: number) => number,
  getCardSize: (node: TimelineRenderNode) => number,
  gap = 10
): number[] => {
  const offsets = new Array<number>(renderNodes.length).fill(0);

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

    sideIndices.forEach(({ index }, k) => {
      offsets[index] = compacted[k] - originals[k];
    });
  });

  return offsets;
};
