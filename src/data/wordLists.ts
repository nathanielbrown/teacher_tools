import wordBanksData from './wordLists.json';

export interface WordList {
  theme: string;
  words: string[];
}

export interface RecommendedWordList {
  id: string;
  name: string;
  year: number;
  week: number;
  words: string[];
}

const WORD_BANKS: Record<string, WordList[]> = wordBanksData;

export const RECOMMENDED_DATA: Record<string, RecommendedWordList[]> = Object.entries(WORD_BANKS).reduce<
  Record<string, RecommendedWordList[]>
>((acc, [year, weeks]) => {
  acc[year] = weeks.map((theme, i) => ({
    id: `y${year}-w${i + 1}`,
    name: `Year ${year} - Week ${i + 1} (${theme.theme})`,
    year: parseInt(year, 10),
    week: i + 1,
    words: [...theme.words],
  }));
  return acc;
}, {});

export const YEAR_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8];
