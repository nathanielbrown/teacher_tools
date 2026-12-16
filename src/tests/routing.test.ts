import { describe, it, expect, beforeEach } from 'vitest';
import {
  parseToolFromPath,
  resolveRouteState,
  buildExpectedPathname,
} from '@hooks/useAppRoute';
import { storage } from '@utils';
import { STORAGE_KEYS } from '@data/storageKeys';

describe('URL routing helpers (useAppRoute)', () => {
  beforeEach(() => {
    storage.clear();
  });

  describe('parseToolFromPath', () => {
    it('returns config for /config and nested /config/* paths', () => {
      expect(parseToolFromPath(['config'])).toBe('config');
      expect(parseToolFromPath(['config', 'wordmanager'])).toBe('config');
      expect(parseToolFromPath(['config', 'classes'])).toBe('config');
    });

    it('returns the second segment for tabbed tool paths', () => {
      expect(parseToolFromPath(['TeacherTools', 'clock'])).toBe('clock');
      expect(parseToolFromPath(['StudentTools', 'spelling'])).toBe('spelling');
      expect(parseToolFromPath(['ClassroomGames', 'dice'])).toBe('dice');
    });

    it('returns null for bare tab routes and returns single-segment direct tool/privacy routes', () => {
      expect(parseToolFromPath(['TeacherTools'])).toBeNull();
      expect(parseToolFromPath(['StudentTools'])).toBeNull();
      expect(parseToolFromPath(['ClassroomGames'])).toBeNull();
      expect(parseToolFromPath(['privacy'])).toBe('privacy');
      expect(parseToolFromPath(['clock'])).toBe('clock');
      expect(parseToolFromPath([])).toBeNull();
    });
  });

  describe('resolveRouteState', () => {
    it('resolves tab and tool from pathname and aligns tab to matched tool mainSection', () => {
      expect(resolveRouteState(false, '/TeacherTools/clock', '')).toEqual({
        tool: 'clock',
        tab: 'Teacher Tools',
      });
      expect(resolveRouteState(false, '/StudentTools/spelling', '')).toEqual({
        tool: 'spelling',
        tab: 'Student Tools',
      });
      // Direct tool path resolves its canonical tab from the registry
      expect(resolveRouteState(false, '/spelling', '')).toEqual({
        tool: 'spelling',
        tab: 'Student Tools',
      });
    });

    it('supports legacy query parameters (?tool=...&tab=...)', () => {
      expect(resolveRouteState(false, '/', '?tool=stopwatch')).toEqual({
        tool: 'stopwatch',
        tab: 'Teacher Tools',
      });
      expect(resolveRouteState(false, '/', '?tab=Classroom%20Games')).toEqual({
        tool: 'home',
        tab: 'Classroom Games',
      });
    });

    it('falls back to persisted storage only when useStorageFallback is true', () => {
      storage.setItem(STORAGE_KEYS.CURRENT_TOOL, 'countdown');
      storage.setItem(STORAGE_KEYS.ACTIVE_TAB, 'Teacher Tools');

      expect(resolveRouteState(true, '/', '')).toEqual({
        tool: 'countdown',
        tab: 'Teacher Tools',
      });
      expect(resolveRouteState(false, '/', '')).toEqual({
        tool: 'home',
        tab: null,
      });
    });

    it('resolves privacy routes without altering tab to a tool section', () => {
      expect(resolveRouteState(false, '/privacy', '')).toEqual({
        tool: 'privacy',
        tab: null,
      });
      expect(resolveRouteState(false, '/privacy-policy', '')).toEqual({
        tool: 'privacy-policy',
        tab: null,
      });
    });
  });

  describe('buildExpectedPathname', () => {
    it('builds canonical paths for tabs, tools, config, and privacy', () => {
      expect(buildExpectedPathname('home', 'Teacher Tools', '/')).toBe('/TeacherTools');
      expect(buildExpectedPathname('home', 'Classroom Games', '/')).toBe('/ClassroomGames');
      expect(buildExpectedPathname('spelling', 'Student Tools', '/')).toBe('/StudentTools/spelling');
      expect(buildExpectedPathname('privacy', 'Teacher Tools', '/')).toBe('/privacy');
      expect(buildExpectedPathname('config', 'Teacher Tools', '/')).toBe('/config');
      expect(buildExpectedPathname('config', 'Teacher Tools', '/config/wordmanager')).toBe(
        '/config/wordmanager'
      );
    });
  });
});
