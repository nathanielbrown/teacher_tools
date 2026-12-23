import { extractCharacters } from './parser';
import type { CharacterSummary, PlayScript } from './types';

export const SHAKESPEARE_CACHE_NAME = 'shakespeare-plays';

const shakespeareCache = new Map<string, PlayScript>();

const getPlayUrl = (slug: string): string => {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}plays/shakespeare/${slug}.json`;
};

export const loadShakespearePlay = async (slug: string): Promise<PlayScript> => {
  const cached = shakespeareCache.get(slug);
  if (cached) return cached;

  const response = await fetch(getPlayUrl(slug));
  if (!response.ok) {
    throw new Error(`Could not load play (${response.status})`);
  }

  const data = (await response.json()) as PlayScript;
  shakespeareCache.set(slug, data);
  return data;
};

export const getCharactersForPlay = (play: PlayScript): CharacterSummary[] =>
  extractCharacters(play.speeches);

export const getCachedShakespeareCount = async (slugs: string[]): Promise<number> => {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  try {
    const cache = await window.caches.open(SHAKESPEARE_CACHE_NAME);
    let count = 0;
    for (const slug of slugs) {
      const match = await cache.match(getPlayUrl(slug));
      if (match) count++;
    }
    return count;
  } catch {
    return 0;
  }
};

export const downloadAllShakespearePlays = async (
  slugs: string[],
  onProgress?: (done: number, total: number) => void
): Promise<number> => {
  if (typeof window === 'undefined' || !('caches' in window)) {
    throw new Error('Offline caching is not supported in this browser.');
  }

  const cache = await window.caches.open(SHAKESPEARE_CACHE_NAME);
  const total = slugs.length;
  let done = 0;
  let cachedCount = 0;
  const concurrency = 4;

  const queue = [...slugs];
  const worker = async () => {
    while (queue.length > 0) {
      const slug = queue.shift();
      if (!slug) break;
      const url = getPlayUrl(slug);
      try {
        const existing = await cache.match(url);
        if (existing) {
          cachedCount++;
        } else {
          const response = await fetch(url);
          if (response.ok) {
            await cache.put(url, response.clone());
            cachedCount++;
          }
        }
      } finally {
        done++;
        onProgress?.(done, total);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
  return cachedCount;
};
