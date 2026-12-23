import { describe, it, expect } from 'vitest';
import { isNewerVersion } from '@hooks/useAppVersionUpdate';

describe('isNewerVersion', () => {
  it('compares numeric integer versions accurately', () => {
    expect(isNewerVersion('1039', '1040')).toBe(true);
    expect(isNewerVersion('999', '1000')).toBe(true);
    expect(isNewerVersion('1039', '1039')).toBe(false);
    expect(isNewerVersion('1040', '1039')).toBe(false);
  });

  it('compares dotted semver versions accurately', () => {
    expect(isNewerVersion('1.2.3', '1.2.4')).toBe(true);
    expect(isNewerVersion('1.2.3', '1.3.0')).toBe(true);
    expect(isNewerVersion('1.2', '1.2.1')).toBe(true);
    expect(isNewerVersion('1.2.3', '1.2.3')).toBe(false);
    expect(isNewerVersion('2.0.0', '1.9.9')).toBe(false);
  });

  it('returns false for empty or malformed versions', () => {
    expect(isNewerVersion('', '1040')).toBe(false);
    expect(isNewerVersion('1039', '')).toBe(false);
    expect(isNewerVersion('abc', 'def')).toBe(false);
    expect(isNewerVersion('1.x', '1.2')).toBe(false);
  });
});
