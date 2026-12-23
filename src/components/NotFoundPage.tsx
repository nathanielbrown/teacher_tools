import React, { useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Compass, Search, X } from 'lucide-react';
import { useHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { tools } from '@data/tools';
import { VALID_TABS_REVERSE_MAP, buildLocalizedPathname } from '@hooks/useAppRoute';
import { handleSpaLinkClick } from '@utils';
import { getRecentOrPopularTools, searchTools } from '@utils/toolSearch';
import { ThemeIcon } from '@shared';
import { DEFAULT_LOCALE, isSupportedLocale, type Locale } from '../i18n';

const formatInitialQuery = (rawPath: string): string => {
  let decoded = rawPath;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    decoded = rawPath;
  }
  return decoded.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
};

interface NotFoundPageProps {
  unknownPath: string;
  onNavigate: (tool: string) => void;
  onTabChange: (tab: string) => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  unknownPath,
  onNavigate,
  onTabChange,
}) => {
  const intl = useIntl();
  const { clearHeader } = useHeader();
  const { settings } = useSettings();
  const isPrimary = settings.theme === 'primary';
  const locale: Locale = isSupportedLocale(settings.language) ? settings.language : DEFAULT_LOCALE;
  const [query, setQuery] = useState(() => formatInitialQuery(unknownPath));

  useEffect(() => {
    clearHeader();
  }, [clearHeader]);

  useEffect(() => {
    setQuery(formatInitialQuery(unknownPath));
  }, [unknownPath]);

  const hasQuery = query.trim().length > 0;

  const { matches, isFallback } = useMemo(() => {
    if (!hasQuery) {
      return {
        isFallback: false,
        matches: getRecentOrPopularTools({ tools, intl, limit: 6 }).items.map((r) => r.tool),
      };
    }
    const found = searchTools({ tools, query, intl, limit: 8 }).map((r) => r.tool);
    if (found.length > 0) {
      return { isFallback: false, matches: found };
    }
    return {
      isFallback: true,
      matches: getRecentOrPopularTools({ tools, intl, limit: 6 }).items.map((r) => r.tool),
    };
  }, [hasQuery, query, intl]);

  return (
    <section className="w-full max-w-4xl mx-auto p-4 md:p-8 font-['Outfit'] flex flex-col gap-6 text-text pb-20">
      <div className="bg-surface border-2 border-border rounded-main p-6 md:p-10 space-y-6 text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Compass size={32} aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl md:text-4xl font-black text-text tracking-tight">
            <FormattedMessage id="notfound.title" defaultMessage="Tool not found" />
          </h1>
          <p className="text-sm md:text-base font-medium text-text/70 max-w-xl mx-auto">
            <FormattedMessage
              id="notfound.desc"
              defaultMessage="We couldn't find “{path}”. Search below or jump straight to one of our main collections."
              values={{ path: unknownPath }}
            />
          </p>
        </div>

        <div className="relative max-w-md mx-auto">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-text/40 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={intl.formatMessage({
              id: 'notfound.searchPlaceholder',
              defaultMessage: 'Search for a tool…',
            })}
            aria-label={intl.formatMessage({
              id: 'notfound.searchPlaceholder',
              defaultMessage: 'Search for a tool…',
            })}
            className="w-full pl-11 pr-10 py-3 rounded-2xl bg-surface-muted border border-border text-sm font-bold text-text placeholder:text-text/40 focus:outline-none focus:border-primary"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-text/50 hover:text-text transition-colors"
              aria-label={intl.formatMessage({
                id: 'dashboard.search.clear',
                defaultMessage: 'Clear search',
              })}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-text/50 mr-1">
            <FormattedMessage id="notfound.browse" defaultMessage="Browse:" />
          </span>
          <a
            href={buildLocalizedPathname('/TeacherTools', locale)}
            onClick={(e) => handleSpaLinkClick(e, () => onTabChange('Teacher Tools'))}
            className="px-4 py-2 rounded-xl bg-surface-muted border border-border text-xs font-black text-text hover:text-primary transition-colors"
          >
            <FormattedMessage id="nav.teacher_tools" defaultMessage="Teacher Tools" />
          </a>
          <a
            href={buildLocalizedPathname('/ClassroomGames', locale)}
            onClick={(e) => handleSpaLinkClick(e, () => onTabChange('Classroom Games'))}
            className="px-4 py-2 rounded-xl bg-surface-muted border border-border text-xs font-black text-text hover:text-secondary transition-colors"
          >
            <FormattedMessage id="nav.classroom_games" defaultMessage="Classroom Games" />
          </a>
          <a
            href={buildLocalizedPathname('/StudentTools', locale)}
            onClick={(e) => handleSpaLinkClick(e, () => onTabChange('Student Tools'))}
            className="px-4 py-2 rounded-xl bg-surface-muted border border-border text-xs font-black text-text hover:text-accent transition-colors"
          >
            <FormattedMessage id="nav.student_tools" defaultMessage="Student Tools" />
          </a>
        </div>

        {isFallback && (
          <p className="text-sm font-bold text-text/60 pt-2">
            <FormattedMessage
              id="dashboard.search.noResults"
              defaultMessage="No tools matched your search. Try a simpler word like 'timer', 'dice', or 'fractions'."
            />
          </p>
        )}

        {matches.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-left pt-4 border-t border-border">
            {matches.map((tool) => {
              const tabPath = VALID_TABS_REVERSE_MAP[tool.mainSection] || 'TeacherTools';
              return (
                <a
                  key={tool.id}
                  href={buildLocalizedPathname(`/${tabPath}/${tool.id}`, locale)}
                  onClick={(e) => handleSpaLinkClick(e, () => onNavigate(tool.id))}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-surface-muted border border-border hover:border-primary/40 transition-colors"
                >
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${tool.color || '#6366f1'}15`,
                      color: tool.color || '#6366f1',
                    }}
                  >
                    <ThemeIcon
                      useEmoji={isPrimary}
                      emoji={tool.emoji}
                      emojiClassName="text-lg leading-none"
                      icon={tool.icon}
                      iconSize={18}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-text truncate">
                      <FormattedMessage id={`tool.${tool.id}.name`} defaultMessage={tool.name} />
                    </p>
                    <p className="text-[11px] font-medium text-text/60 truncate">
                      <FormattedMessage
                        id={`tool.${tool.id}.description`}
                        defaultMessage={tool.description}
                      />
                    </p>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
