import { describe, it, expect, beforeEach } from 'vitest';
import {
  isTrackableTool,
  getLocalDateKey,
  getUsageStats,
  saveUsageStats,
  recordToolVisit,
  recordToolDuration,
  resetUsageStats,
  getLastNDaysActivity,
  calculateStreak,
  formatDurationShort,
  readClassroomSnapshot,
  storage,
} from '@utils';
import { STORAGE_KEYS } from '@data/storageKeys';

describe('usageStats utilities', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('filters out non-trackable routes', () => {
    expect(isTrackableTool('')).toBe(false);
    expect(isTrackableTool('home')).toBe(false);
    expect(isTrackableTool('config')).toBe(false);
    expect(isTrackableTool('privacy')).toBe(false);
    expect(isTrackableTool('privacy-policy')).toBe(false);
    expect(isTrackableTool('clock')).toBe(true);
    expect(isTrackableTool('classrex')).toBe(true);
  });

  it('formats local date keys as YYYY-MM-DD', () => {
    const date = new Date(2026, 2, 7, 23, 45, 0);
    expect(getLocalDateKey(date)).toBe('2026-03-07');
  });

  it('records tool visits and durations with 1800s cap and <1s ignore', () => {
    const day1 = new Date(2026, 5, 10, 9, 0, 0);

    recordToolVisit('clock', day1);
    recordToolVisit('clock', day1);
    recordToolVisit('home', day1); // ignored

    recordToolDuration('clock', 0.5, day1); // ignored (< 1s)
    recordToolDuration('clock', 125.9, day1); // +125s
    recordToolDuration('clock', 5000, day1); // clamped to +1800s

    const stats = getUsageStats();
    expect(stats.totalVisits).toBe(2);
    expect(stats.totalSeconds).toBe(1925);
    expect(stats.firstUsed).toBe(day1.toISOString());
    expect(stats.tools.clock).toEqual({
      visits: 2,
      totalSeconds: 1925,
      lastUsed: day1.toISOString(),
    });
    expect(stats.daily['2026-06-10']).toEqual({
      visits: 2,
      totalSeconds: 1925,
    });
  });

  it('prunes daily history to the most recent 30 days', () => {
    const daily: Record<string, { visits: number; totalSeconds: number }> = {};
    for (let i = 1; i <= 35; i += 1) {
      const date = new Date(2026, 0, i);
      daily[getLocalDateKey(date)] = { visits: 1, totalSeconds: 60 };
    }

    saveUsageStats({
      totalVisits: 35,
      totalSeconds: 2100,
      firstUsed: new Date(2026, 0, 1).toISOString(),
      tools: {},
      daily,
    });

    const loaded = getUsageStats();
    const keys = Object.keys(loaded.daily).sort();
    expect(keys).toHaveLength(30);
    expect(keys[0]).toBe('2026-01-06');
    expect(keys[keys.length - 1]).toBe('2026-02-04');
  });

  it('computes last N days activity and streaks accurately', () => {
    const today = new Date(2026, 5, 15, 12, 0, 0);
    const yesterday = new Date(2026, 5, 14, 12, 0, 0);
    const twoDaysAgo = new Date(2026, 5, 13, 12, 0, 0);
    const fourDaysAgo = new Date(2026, 5, 11, 12, 0, 0);

    recordToolVisit('countdown', fourDaysAgo);
    recordToolVisit('countdown', twoDaysAgo);
    recordToolVisit('countdown', yesterday);

    let stats = getUsageStats();
    // Yesterday active, today 0 -> streak still counts yesterday + twoDaysAgo = 2
    expect(calculateStreak(stats, today)).toBe(2);

    recordToolVisit('clock', today);
    stats = getUsageStats();
    expect(calculateStreak(stats, today)).toBe(3);

    const last7 = getLastNDaysActivity(stats, 7, today);
    expect(last7).toHaveLength(7);
    expect(last7[0].dateKey).toBe('2026-06-09');
    expect(last7[6].dateKey).toBe('2026-06-15');
    expect(last7[6].visits).toBe(1);
    expect(last7[5].visits).toBe(1);
    expect(last7[3].visits).toBe(0);
  });

  it('formats short durations cleanly', () => {
    expect(formatDurationShort(0)).toBe('0m');
    expect(formatDurationShort(42)).toBe('< 1m');
    expect(formatDurationShort(60)).toBe('1m');
    expect(formatDurationShort(3599)).toBe('59m');
    expect(formatDurationShort(3600)).toBe('1h');
    expect(formatDurationShort(5400)).toBe('1h 30m');
  });

  it('resets usage stats cleanly', () => {
    recordToolVisit('clock', new Date(2026, 5, 15));
    expect(getUsageStats().totalVisits).toBe(1);

    resetUsageStats();
    expect(storage.getItem(STORAGE_KEYS.USAGE_STATS)).toBeNull();
    expect(getUsageStats()).toEqual({
      totalVisits: 0,
      totalSeconds: 0,
      firstUsed: null,
      tools: {},
      daily: {},
    });
  });

  it('reads classroom snapshot and tolerates malformed storage JSON', () => {
    storage.setItem(
      'star_chart_customizations',
      JSON.stringify({
        'class-demo': {
          Alice: { stars: 4, totalStars: 9, ownedBadges: ['b1', 'b2'] },
          Bob: { stars: 3, ownedBadges: ['b1'] },
        },
      })
    );
    storage.setItem('marble_jar_count', JSON.stringify(7));
    storage.setItem('marble_jar_target', JSON.stringify(20));
    storage.setItem(
      STORAGE_KEYS.WORD_LISTS,
      JSON.stringify([{ id: '1', name: 'Animals', words: ['CAT', 'DOG', 'FOX'] }])
    );
    storage.setItem('class_rex_high_score', JSON.stringify(420));
    storage.setItem('simon_game_high_score', JSON.stringify(11));
    storage.setItem('binary_numbers_high_score', JSON.stringify(85));
    storage.setItem(
      'reaction_time_history',
      JSON.stringify([
        { attempt: 1, ms: null, failed: true },
        { attempt: 2, ms: 312, failed: false },
        { attempt: 3, ms: 248, failed: false },
      ])
    );
    storage.setItem('gear_simulator_completed', JSON.stringify(['c1', 'c2']));
    storage.setItem('pulley_simulator_completed', JSON.stringify(['p1']));

    expect(readClassroomSnapshot()).toEqual({
      totalStars: 12,
      totalBadges: 3,
      marbleCount: 7,
      marbleTarget: 20,
      wordListCount: 1,
      totalWords: 3,
      classRexBest: 420,
      simonBest: 11,
      binaryBest: 85,
      reactionBestMs: 248,
      gearChallengesDone: 2,
      pulleyChallengesDone: 1,
    });

    // Corrupt JSON should not throw
    storage.setItem(STORAGE_KEYS.USAGE_STATS, '{not-valid-json');
    storage.setItem('star_chart_customizations', '{bad');
    storage.setItem('reaction_time_history', 'oops');
    expect(getUsageStats().totalVisits).toBe(0);
    expect(readClassroomSnapshot().totalStars).toBe(0);
    expect(readClassroomSnapshot().reactionBestMs).toBeNull();
  });
});
