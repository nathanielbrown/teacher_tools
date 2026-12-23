import type { IntlShape } from 'react-intl';
import { matchesYearFilter, type Tool } from '@data/tools';
import { TOOL_SYNONYMS } from '@data/seo';
import { getUsageStats } from './usageStats';

export type SearchTabFilter = 'All' | 'Teacher Tools' | 'Classroom Games' | 'Student Tools';

export interface ToolSearchResult {
  tool: Tool;
  localizedName: string;
  localizedDesc: string;
  score: number;
}

export interface SearchToolsOptions {
  tools: Tool[];
  query: string;
  intl: IntlShape;
  tabFilter?: SearchTabFilter;
  selectedYear?: string;
  limit?: number;
}

export interface RecentOrPopularOptions {
  tools: Tool[];
  intl: IntlShape;
  tabFilter?: SearchTabFilter;
  limit?: number;
}

export const POPULAR_TOOL_IDS = [
  'countdown',
  'namepicker',
  'whiteboard',
  'soundlevel',
  'groupmaker',
  'diceroller',
  'fractionwall',
  'wouldyourather',
] as const;

const getUniqueVisibleTools = (
  tools: Tool[],
  tabFilter: SearchTabFilter,
  selectedYear = 'All'
): Tool[] => {
  const candidates = tools.filter(
    (t) =>
      !t.hidden &&
      t.id !== 'config' &&
      (tabFilter === 'All' || t.mainSection === tabFilter) &&
      matchesYearFilter(t.yearRange, selectedYear)
  );

  const byId = new Map<string, Tool>();
  for (const tool of candidates) {
    if (!byId.has(tool.id)) {
      byId.set(tool.id, tool);
    }
  }
  return Array.from(byId.values());
};

const getLocalizedFields = (tool: Tool, intl: IntlShape) => {
  const localizedName = intl.formatMessage({
    id: `tool.${tool.id.toLowerCase()}.name`,
    defaultMessage: tool.name,
  });
  const localizedDesc = intl.formatMessage({
    id: `tool.${tool.id.toLowerCase()}.description`,
    defaultMessage: tool.description,
  });
  const localizedInfo = intl.formatMessage({
    id: `tool.${tool.id.toLowerCase()}.info`,
    defaultMessage: '',
  });
  return { localizedName, localizedDesc, localizedInfo };
};

export const searchTools = ({
  tools,
  query,
  intl,
  tabFilter = 'All',
  selectedYear = 'All',
  limit,
}: SearchToolsOptions): ToolSearchResult[] => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const pool = getUniqueVisibleTools(tools, tabFilter, selectedYear);
  const results: ToolSearchResult[] = [];

  for (const tool of pool) {
    const { localizedName, localizedDesc, localizedInfo } = getLocalizedFields(tool, intl);
    const synonyms = (TOOL_SYNONYMS[tool.id] || []).map((s) => s.toLowerCase());
    const nameLower = localizedName.toLowerCase();
    const rawNameLower = tool.name.toLowerCase();
    const descLower = `${tool.description} ${localizedDesc}`.toLowerCase();
    const sectionLower = `${tool.section} ${tool.mainSection}`.toLowerCase();
    const infoLower = localizedInfo.toLowerCase();
    const haystack = `${nameLower} ${rawNameLower} ${descLower} ${sectionLower} ${infoLower} ${synonyms.join(' ')}`;

    if (!tokens.every((tok) => haystack.includes(tok))) continue;

    let score = 0;

    if (nameLower === normalizedQuery || rawNameLower === normalizedQuery) {
      score += 120;
    } else if (nameLower.startsWith(normalizedQuery) || rawNameLower.startsWith(normalizedQuery)) {
      score += 90;
    } else if (nameLower.includes(normalizedQuery) || rawNameLower.includes(normalizedQuery)) {
      score += 70;
    }

    if (synonyms.some((s) => s === normalizedQuery)) {
      score += 65;
    } else if (synonyms.some((s) => s.startsWith(normalizedQuery))) {
      score += 55;
    } else if (synonyms.some((s) => s.includes(normalizedQuery))) {
      score += 45;
    }

    const nameWords = `${nameLower} ${rawNameLower}`.split(/[^a-z0-9]+/).filter(Boolean);
    for (const tok of tokens) {
      if (nameWords.some((word) => word.startsWith(tok))) {
        score += 25;
      } else if (descLower.includes(tok) || sectionLower.includes(tok)) {
        score += 15;
      } else if (infoLower.includes(tok)) {
        score += 5;
      }
    }

    results.push({ tool, localizedName, localizedDesc, score });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.localizedName.localeCompare(b.localizedName);
  });

  return typeof limit === 'number' ? results.slice(0, limit) : results;
};

export const getRecentOrPopularTools = ({
  tools,
  intl,
  tabFilter = 'All',
  limit = 8,
}: RecentOrPopularOptions): { isRecent: boolean; items: ToolSearchResult[] } => {
  const pool = getUniqueVisibleTools(tools, tabFilter);
  const byId = new Map<string, Tool>(pool.map((t) => [t.id, t]));
  const stats = getUsageStats();

  const recentEntries = Object.entries(stats.tools)
    .filter(([id]) => byId.has(id))
    .sort(([, a], [, b]) => {
      if (b.lastUsed !== a.lastUsed) return b.lastUsed.localeCompare(a.lastUsed);
      return b.visits - a.visits;
    });

  if (recentEntries.length > 0) {
    const items = recentEntries.slice(0, limit).map(([id], index) => {
      const tool = byId.get(id)!;
      const { localizedName, localizedDesc } = getLocalizedFields(tool, intl);
      return { tool, localizedName, localizedDesc, score: recentEntries.length - index };
    });
    return { isRecent: true, items };
  }

  const ordered: Tool[] = [];
  const seen = new Set<string>();
  for (const id of POPULAR_TOOL_IDS) {
    const match = byId.get(id);
    if (match && !seen.has(match.id)) {
      ordered.push(match);
      seen.add(match.id);
    }
  }
  for (const tool of pool) {
    if (ordered.length >= limit) break;
    if (!seen.has(tool.id)) {
      ordered.push(tool);
      seen.add(tool.id);
    }
  }

  return {
    isRecent: false,
    items: ordered.slice(0, limit).map((tool, index) => {
      const { localizedName, localizedDesc } = getLocalizedFields(tool, intl);
      return { tool, localizedName, localizedDesc, score: limit - index };
    }),
  };
};
