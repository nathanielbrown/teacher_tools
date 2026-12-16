import { extractCharacters } from './parser';
import type { CharacterSummary, PlayScript } from './types';

const shakespeareCache = new Map<string, PlayScript>();

export const loadShakespearePlay = async (slug: string): Promise<PlayScript> => {
  const cached = shakespeareCache.get(slug);
  if (cached) return cached;

  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const response = await fetch(`${normalizedBase}plays/shakespeare/${slug}.json`);
  if (!response.ok) {
    throw new Error(`Could not load play (${response.status})`);
  }

  const data = (await response.json()) as PlayScript;
  shakespeareCache.set(slug, data);
  return data;
};

export const getCharactersForPlay = (play: PlayScript): CharacterSummary[] =>
  extractCharacters(play.speeches);
