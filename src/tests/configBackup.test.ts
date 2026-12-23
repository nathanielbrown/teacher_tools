import { describe, it, expect } from 'vitest';
import type { Settings } from '../contexts/SettingsContext';
import {
  MAX_BACKUP_BYTES,
  isSafeBackupStorageKey,
  parseBackupPayload,
  sanitizeImportedSettings,
} from '../components/tools/classroom/Config/backup';

const fallbackSettings: Settings = {
  theme: 'secondary',
  soundTheme: 'classic',
  selectedYear: 'All',
  classes: [{ id: 'class-demo', name: 'Demo', students: ['Alice', 'Bob'] }],
  language: 'en',
};

describe('Config backup validation', () => {
  it('accepts safe app keys and rejects forbidden or consent keys', () => {
    expect(isSafeBackupStorageKey('teacherToolsSettings')).toBe(true);
    expect(isSafeBackupStorageKey('graph_elements')).toBe(true);
    expect(isSafeBackupStorageKey('word_manager_lists')).toBe(true);

    expect(isSafeBackupStorageKey('__proto__')).toBe(false);
    expect(isSafeBackupStorageKey('constructor')).toBe(false);
    expect(isSafeBackupStorageKey('prototype')).toBe(false);
    expect(isSafeBackupStorageKey('gdprConsent')).toBe(false);
    expect(isSafeBackupStorageKey('')).toBe(false);
    expect(isSafeBackupStorageKey('_leading_underscore')).toBe(false);
    expect(isSafeBackupStorageKey('bad key_name')).toBe(false);
  });

  it('parses valid backup payloads while stripping unsafe keys', () => {
    const raw =
      '{"__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"bad":2},"gdprConsent":true,"graph_elements":[{"id":1,"raw":"x","color":"#000"}],"teacherToolsSettings":{"theme":"early-years","soundTheme":"soft","selectedYear":"Year 3","language":"fr","classes":[{"id":"c1","name":"3A","students":[" Sam ","","Mia"]}]}}';

    const result = parseBackupPayload(raw);
    expect(result.entries).toEqual([
      ['graph_elements', JSON.stringify([{ id: 1, raw: 'x', color: '#000' }])],
    ]);
    expect(result.rawSettings).toBeDefined();

    const sanitized = sanitizeImportedSettings(result.rawSettings, fallbackSettings);
    expect(sanitized).toEqual({
      theme: 'primary',
      soundTheme: 'soft',
      selectedYear: 'Year 3',
      language: 'fr',
      classes: [{ id: 'c1', name: '3A', students: ['Sam', 'Mia'] }],
    });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('rejects non-object JSON and oversized payloads', () => {
    expect(() => parseBackupPayload('[]')).toThrow();
    expect(() => parseBackupPayload('null')).toThrow();
    expect(() => parseBackupPayload('"hello"')).toThrow();
    expect(() => parseBackupPayload('123')).toThrow();
    expect(() => parseBackupPayload(' '.repeat(MAX_BACKUP_BYTES + 1))).toThrow();
  });

  it('falls back safely on invalid settings fields and malformed classes', () => {
    expect(sanitizeImportedSettings(null, fallbackSettings)).toEqual(fallbackSettings);
    expect(sanitizeImportedSettings([], fallbackSettings)).toEqual(fallbackSettings);

    const sanitized = sanitizeImportedSettings(
      {
        theme: 'invalid-theme',
        soundTheme: 'invalid-sound',
        selectedYear: '   ',
        language: 'xx',
        classes: [
          null,
          { id: '', name: 'No ID', students: ['A'] },
          { id: 'c2', name: 'Bad Students', students: 'not-an-array' },
        ],
      },
      fallbackSettings
    );

    expect(sanitized).toEqual(fallbackSettings);
  });

  it('migrates legacy soundsEnabled boolean when soundTheme is absent', () => {
    const off = sanitizeImportedSettings({ soundsEnabled: false }, fallbackSettings);
    expect(off.soundTheme).toBe('none');

    const on = sanitizeImportedSettings({ soundsEnabled: true }, fallbackSettings);
    expect(on.soundTheme).toBe('classic');
  });
});
