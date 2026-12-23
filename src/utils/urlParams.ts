/**
 * Lightweight helpers for reading optional deep-link query parameters safely.
 */
export const getQueryParam = (key: string, search?: string): string | null => {
  if (typeof window === 'undefined' && search === undefined) return null;
  const params = new URLSearchParams(search ?? window.location.search);
  return params.get(key);
};

export const getNumericQueryParam = (
  key: string,
  min: number,
  max: number,
  search?: string
): number | null => {
  const raw = getQueryParam(key, search);
  if (raw === null || raw.trim() === '') return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(min, Math.min(max, Math.round(parsed)));
};
