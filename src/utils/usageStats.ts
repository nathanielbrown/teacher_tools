import { STORAGE_KEYS } from '@data/storageKeys';
import { storage } from './storage';

export interface ToolUsageEntry {
  visits: number;
  totalSeconds: number;
  lastUsed: string;
}

export interface DailyUsageEntry {
  visits: number;
  totalSeconds: number;
}

export interface UsageStats {
  totalVisits: number;
  totalSeconds: number;
  firstUsed: string | null;
  tools: Record<string, ToolUsageEntry>;
  daily: Record<string, DailyUsageEntry>;
}

export interface DailyActivityPoint {
  dateKey: string;
  date: Date;
  visits: number;
  totalSeconds: number;
}

export interface ClassroomSnapshot {
  totalStars: number;
  totalBadges: number;
  marbleCount: number;
  marbleTarget: number;
  wordListCount: number;
  totalWords: number;
  classRexBest: number;
  simonBest: number;
  binaryBest: number;
  reactionBestMs: number | null;
  gearChallengesDone: number;
  pulleyChallengesDone: number;
}

export interface StatsCsvRow {
  toolId: string;
  toolName: string;
  area: string;
  visits: number;
  minutes: number;
  lastUsed: string;
}

const NON_TRACKABLE_TOOLS = new Set(['', 'home', 'config', 'privacy', 'privacy-policy']);
const MAX_DAILY_DAYS = 30;
const MAX_DURATION_CHUNK_SECONDS = 1800;

const createEmptyUsageStats = (): UsageStats => ({
  totalVisits: 0,
  totalSeconds: 0,
  firstUsed: null,
  tools: {},
  daily: {},
});

const safeJsonParse = (raw: string | null): unknown => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const readStoredNumber = (key: string, fallback = 0): number => {
  const parsed = safeJsonParse(storage.getItem(key));
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback;
};

const readStoredArrayLength = (key: string): number => {
  const parsed = safeJsonParse(storage.getItem(key));
  return Array.isArray(parsed) ? parsed.length : 0;
};

const isRecord = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

export const isTrackableTool = (toolId: string): boolean => !NON_TRACKABLE_TOOLS.has(toolId);

export const getLocalDateKey = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getUsageStats = (): UsageStats => {
  const parsed = safeJsonParse(storage.getItem(STORAGE_KEYS.USAGE_STATS));
  if (!isRecord(parsed)) {
    return createEmptyUsageStats();
  }

  const tools: Record<string, ToolUsageEntry> = {};
  if (isRecord(parsed.tools)) {
    for (const [id, entry] of Object.entries(parsed.tools)) {
      if (isRecord(entry)) {
        tools[id] = {
          visits: typeof entry.visits === 'number' && Number.isFinite(entry.visits) ? Math.max(0, entry.visits) : 0,
          totalSeconds:
            typeof entry.totalSeconds === 'number' && Number.isFinite(entry.totalSeconds)
              ? Math.max(0, entry.totalSeconds)
              : 0,
          lastUsed: typeof entry.lastUsed === 'string' ? entry.lastUsed : '',
        };
      }
    }
  }

  const daily: Record<string, DailyUsageEntry> = {};
  if (isRecord(parsed.daily)) {
    for (const [dateKey, entry] of Object.entries(parsed.daily)) {
      if (isRecord(entry)) {
        daily[dateKey] = {
          visits: typeof entry.visits === 'number' && Number.isFinite(entry.visits) ? Math.max(0, entry.visits) : 0,
          totalSeconds:
            typeof entry.totalSeconds === 'number' && Number.isFinite(entry.totalSeconds)
              ? Math.max(0, entry.totalSeconds)
              : 0,
        };
      }
    }
  }

  return {
    totalVisits:
      typeof parsed.totalVisits === 'number' && Number.isFinite(parsed.totalVisits)
        ? Math.max(0, parsed.totalVisits)
        : 0,
    totalSeconds:
      typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds)
        ? Math.max(0, parsed.totalSeconds)
        : 0,
    firstUsed: typeof parsed.firstUsed === 'string' ? parsed.firstUsed : null,
    tools,
    daily,
  };
};

export const saveUsageStats = (stats: UsageStats): void => {
  const sortedKeys = Object.keys(stats.daily).sort();
  const prunedDaily: Record<string, DailyUsageEntry> = {};
  const keptKeys = sortedKeys.slice(-MAX_DAILY_DAYS);
  for (const key of keptKeys) {
    prunedDaily[key] = stats.daily[key];
  }

  const normalized: UsageStats = {
    ...stats,
    daily: prunedDaily,
  };

  storage.setItem(STORAGE_KEYS.USAGE_STATS, JSON.stringify(normalized));
};

export const recordToolVisit = (toolId: string, now: Date = new Date()): UsageStats => {
  const stats = getUsageStats();
  if (!isTrackableTool(toolId)) {
    return stats;
  }

  const dateKey = getLocalDateKey(now);
  const isoNow = now.toISOString();
  const prevTool = stats.tools[toolId] ?? { visits: 0, totalSeconds: 0, lastUsed: isoNow };
  const prevDay = stats.daily[dateKey] ?? { visits: 0, totalSeconds: 0 };

  const updated: UsageStats = {
    totalVisits: stats.totalVisits + 1,
    totalSeconds: stats.totalSeconds,
    firstUsed: stats.firstUsed ?? isoNow,
    tools: {
      ...stats.tools,
      [toolId]: {
        visits: prevTool.visits + 1,
        totalSeconds: prevTool.totalSeconds,
        lastUsed: isoNow,
      },
    },
    daily: {
      ...stats.daily,
      [dateKey]: {
        visits: prevDay.visits + 1,
        totalSeconds: prevDay.totalSeconds,
      },
    },
  };

  saveUsageStats(updated);
  return updated;
};

export const recordToolDuration = (
  toolId: string,
  elapsedSeconds: number,
  now: Date = new Date()
): UsageStats => {
  const stats = getUsageStats();
  if (!isTrackableTool(toolId) || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 1) {
    return stats;
  }

  const clampedSeconds = Math.min(Math.floor(elapsedSeconds), MAX_DURATION_CHUNK_SECONDS);
  if (clampedSeconds < 1) {
    return stats;
  }

  const dateKey = getLocalDateKey(now);
  const isoNow = now.toISOString();
  const prevTool = stats.tools[toolId] ?? { visits: 0, totalSeconds: 0, lastUsed: isoNow };
  const prevDay = stats.daily[dateKey] ?? { visits: 0, totalSeconds: 0 };

  const updated: UsageStats = {
    totalVisits: stats.totalVisits,
    totalSeconds: stats.totalSeconds + clampedSeconds,
    firstUsed: stats.firstUsed ?? isoNow,
    tools: {
      ...stats.tools,
      [toolId]: {
        visits: prevTool.visits,
        totalSeconds: prevTool.totalSeconds + clampedSeconds,
        lastUsed: prevTool.lastUsed || isoNow,
      },
    },
    daily: {
      ...stats.daily,
      [dateKey]: {
        visits: prevDay.visits,
        totalSeconds: prevDay.totalSeconds + clampedSeconds,
      },
    },
  };

  saveUsageStats(updated);
  return updated;
};

export const resetUsageStats = (): void => {
  storage.removeItem(STORAGE_KEYS.USAGE_STATS);
};

export const getLastNDaysActivity = (
  stats: UsageStats,
  days = 7,
  now: Date = new Date()
): DailyActivityPoint[] => {
  const safeDays = Math.max(1, Math.floor(days));
  const points: DailyActivityPoint[] = [];

  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const dateKey = getLocalDateKey(date);
    const entry = stats.daily[dateKey];
    points.push({
      dateKey,
      date,
      visits: entry?.visits ?? 0,
      totalSeconds: entry?.totalSeconds ?? 0,
    });
  }

  return points;
};

export const calculateStreak = (stats: UsageStats, now: Date = new Date()): number => {
  const todayKey = getLocalDateKey(now);
  const todayVisits = stats.daily[todayKey]?.visits ?? 0;
  let offset = todayVisits > 0 ? 0 : 1;
  let streak = 0;

  // Walk backwards at most 365 days to avoid unbounded loops on crafted inputs
  for (let i = 0; i < 365; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = getLocalDateKey(date);
    if ((stats.daily[key]?.visits ?? 0) > 0) {
      streak += 1;
      offset += 1;
    } else {
      break;
    }
  }

  return streak;
};

export const formatDurationShort = (totalSeconds: number): string => {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '0m';
  }
  const rounded = Math.floor(totalSeconds);
  if (rounded < 60) {
    return '< 1m';
  }
  const totalMinutes = Math.floor(rounded / 60);
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
};

export const readClassroomSnapshot = (): ClassroomSnapshot => {
  let totalStars = 0;
  let totalBadges = 0;
  const starChartRaw = safeJsonParse(storage.getItem('star_chart_customizations'));
  if (isRecord(starChartRaw)) {
    for (const classEntry of Object.values(starChartRaw)) {
      if (!isRecord(classEntry)) continue;
      for (const studentEntry of Object.values(classEntry)) {
        if (!isRecord(studentEntry)) continue;
        if (typeof studentEntry.totalStars === 'number' && Number.isFinite(studentEntry.totalStars)) {
          totalStars += Math.max(0, studentEntry.totalStars);
        } else if (typeof studentEntry.stars === 'number' && Number.isFinite(studentEntry.stars)) {
          totalStars += Math.max(0, studentEntry.stars);
        }
        if (Array.isArray(studentEntry.ownedBadges)) {
          totalBadges += studentEntry.ownedBadges.length;
        }
      }
    }
  }

  const marbleCount = Math.max(0, readStoredNumber('marble_jar_count', 0));
  const marbleTarget = Math.max(1, readStoredNumber('marble_jar_target', 10));

  let wordListCount = 0;
  let totalWords = 0;
  const wordListsRaw = safeJsonParse(storage.getItem(STORAGE_KEYS.WORD_LISTS));
  if (Array.isArray(wordListsRaw)) {
    wordListCount = wordListsRaw.length;
    for (const list of wordListsRaw) {
      if (isRecord(list) && Array.isArray(list.words)) {
        totalWords += list.words.length;
      }
    }
  }

  const classRexBest = Math.max(0, readStoredNumber('class_rex_high_score', 0));
  const simonBest = Math.max(0, readStoredNumber('simon_game_high_score', 0));
  const binaryBest = Math.max(0, readStoredNumber('binary_numbers_high_score', 0));

  let reactionBestMs: number | null = null;
  const reactionRaw = safeJsonParse(storage.getItem('reaction_time_history'));
  if (Array.isArray(reactionRaw)) {
    for (const item of reactionRaw) {
      if (
        isRecord(item) &&
        item.failed !== true &&
        typeof item.ms === 'number' &&
        Number.isFinite(item.ms) &&
        item.ms > 0
      ) {
        reactionBestMs = reactionBestMs === null ? item.ms : Math.min(reactionBestMs, item.ms);
      }
    }
  }

  const gearChallengesDone = readStoredArrayLength('gear_simulator_completed');
  const pulleyChallengesDone = readStoredArrayLength('pulley_simulator_completed');

  return {
    totalStars,
    totalBadges,
    marbleCount,
    marbleTarget,
    wordListCount,
    totalWords,
    classRexBest,
    simonBest,
    binaryBest,
    reactionBestMs,
    gearChallengesDone,
    pulleyChallengesDone,
  };
};

export const calculateStorageSummary = (): { totalBytes: number; keyCount: number } => {
  let totalBytes = 0;
  let keyCount = 0;

  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key) {
        const item = storage.getItem(key);
        if (item !== null) {
          totalBytes += (key.length + item.length) * 2;
          keyCount += 1;
        }
      }
    }
  } catch (err) {
    console.error('Failed to calculate storage summary', err);
  }

  return { totalBytes, keyCount };
};
