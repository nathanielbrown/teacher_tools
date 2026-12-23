import { STORAGE_KEYS } from '@data/storageKeys';
import { SOUND_THEMES } from '@utils';
import type { Class, Settings } from '@contexts/SettingsContext';
import { isSupportedLocale } from '../../../../i18n';

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_THEMES = new Set(['primary', 'secondary', 'dark']);
const ALLOWED_SOUND_THEMES = new Set<string>(['none', ...SOUND_THEMES]);
const SAFE_TEACHER_TOOLS_KEY_RE = /^[a-zA-Z0-9_-]+$/;
const SAFE_TOOL_SCOPED_KEY_RE = /^[a-zA-Z0-9][a-zA-Z0-9-]*_[a-zA-Z0-9_-]+$/;

const MAX_KEY_LENGTH = 128;
const MAX_CLASSES = 200;
const MAX_STUDENTS_PER_CLASS = 500;
const MAX_STRING_LENGTH = 100;
const MAX_YEAR_LENGTH = 40;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]';

/**
 * Returns true only for safe app-owned storage keys suitable for backup export/import.
 * Explicitly blocks prototype keys and `gdprConsent`.
 */
export const isSafeBackupStorageKey = (key: string): boolean => {
  if (!key || key.length > MAX_KEY_LENGTH) return false;
  if (FORBIDDEN_KEYS.has(key) || FORBIDDEN_KEYS.has(key.toLowerCase())) return false;
  if (key === STORAGE_KEYS.GDPR_CONSENT) return false;
  if (key === STORAGE_KEYS.SETTINGS) return true;
  if (key.startsWith('teacherTools') && SAFE_TEACHER_TOOLS_KEY_RE.test(key)) return true;
  return SAFE_TOOL_SCOPED_KEY_RE.test(key);
};

/**
 * Validates and sanitizes an imported `teacherToolsSettings` object, falling back
 * to existing settings values for any invalid or missing field.
 */
export const sanitizeImportedSettings = (raw: unknown, fallback: Settings): Settings => {
  if (!isPlainObject(raw)) {
    return fallback;
  }

  let theme = fallback.theme;
  if (typeof raw.theme === 'string') {
    const normalizedTheme = raw.theme === 'early-years' ? 'primary' : raw.theme;
    if (ALLOWED_THEMES.has(normalizedTheme)) {
      theme = normalizedTheme;
    }
  }

  let soundTheme = fallback.soundTheme;
  if (typeof raw.soundTheme === 'string' && ALLOWED_SOUND_THEMES.has(raw.soundTheme)) {
    soundTheme = raw.soundTheme;
  } else if (typeof raw.soundsEnabled === 'boolean') {
    soundTheme = raw.soundsEnabled ? 'classic' : 'none';
  }

  const selectedYear =
    typeof raw.selectedYear === 'string' &&
    raw.selectedYear.trim().length > 0 &&
    raw.selectedYear.length <= MAX_YEAR_LENGTH
      ? raw.selectedYear.trim()
      : fallback.selectedYear;

  const language =
    typeof raw.language === 'string' && isSupportedLocale(raw.language)
      ? raw.language
      : fallback.language;

  let classes: Class[] = fallback.classes;
  if (Array.isArray(raw.classes)) {
    const validClasses: Class[] = [];
    for (const item of raw.classes) {
      if (validClasses.length >= MAX_CLASSES) break;
      if (!isPlainObject(item)) continue;

      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (!id || id.length > MAX_STRING_LENGTH || !name || name.length > MAX_STRING_LENGTH) {
        continue;
      }
      if (!Array.isArray(item.students)) continue;

      const students: string[] = [];
      for (const student of item.students) {
        if (students.length >= MAX_STUDENTS_PER_CLASS) break;
        if (typeof student !== 'string') continue;
        const trimmed = student.trim();
        if (trimmed && trimmed.length <= MAX_STRING_LENGTH) {
          students.push(trimmed);
        }
      }

      validClasses.push({ id, name, students });
    }
    if (validClasses.length > 0) {
      classes = validClasses;
    }
  }

  return {
    theme,
    soundTheme,
    selectedYear,
    classes,
    language,
  };
};

export interface ParsedBackupPayload {
  entries: Array<[string, string]>;
  rawSettings?: unknown;
}

/**
 * Parses and filters a JSON backup payload into safe storage entries and optional raw settings.
 */
export const parseBackupPayload = (rawText: string): ParsedBackupPayload => {
  if (rawText.length > MAX_BACKUP_BYTES) {
    throw new Error('Backup file exceeds maximum allowed size.');
  }

  const parsed: unknown = JSON.parse(rawText);
  if (!isPlainObject(parsed)) {
    throw new Error('Backup payload must be a JSON object.');
  }

  const entries: Array<[string, string]> = [];
  let hasSettings = false;
  let rawSettings: unknown;

  for (const key of Object.keys(parsed)) {
    if (!isSafeBackupStorageKey(key)) continue;

    if (key === STORAGE_KEYS.SETTINGS) {
      hasSettings = true;
      rawSettings = parsed[key];
      continue;
    }

    const value = parsed[key];
    if (value === undefined) continue;
    const serialized = JSON.stringify(value);
    if (serialized !== undefined) {
      entries.push([key, serialized]);
    }
  }

  return hasSettings ? { entries, rawSettings } : { entries };
};
