import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Search, X, Clock, Sparkles, CornerDownLeft } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { ThemeIcon } from '@shared';
import { tools } from '@data/tools';
import { VALID_TABS_REVERSE_MAP, buildLocalizedPathname } from '@hooks/useAppRoute';
import { useSettings } from '@contexts/SettingsContext';
import { handleSpaLinkClick } from '@utils';
import {
  getRecentOrPopularTools,
  searchTools,
  type SearchTabFilter,
} from '@utils/toolSearch';
import { DEFAULT_LOCALE, isSupportedLocale, type Locale } from '../../i18n';

interface ToolSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (toolId: string) => void;
  isPrimary: boolean;
  initialQuery?: string;
}

const TAB_FILTERS: Array<{ id: SearchTabFilter; labelId: string; defaultLabel: string }> = [
  { id: 'All', labelId: 'search.filter.all', defaultLabel: 'All' },
  { id: 'Teacher Tools', labelId: 'nav.teacher_tools', defaultLabel: 'Teacher Tools' },
  { id: 'Classroom Games', labelId: 'nav.classroom_games', defaultLabel: 'Classroom Games' },
  { id: 'Student Tools', labelId: 'nav.student_tools', defaultLabel: 'Student Tools' },
];

export const ToolSearchModal: React.FC<ToolSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  isPrimary,
  initialQuery = '',
}) => {
  const intl = useIntl();
  const { settings } = useSettings();
  const locale: Locale = isSupportedLocale(settings.language) ? settings.language : DEFAULT_LOCALE;

  const [query, setQuery] = useState(initialQuery);
  const [tabFilter, setTabFilter] = useState<SearchTabFilter>('All');
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);

  useEffect(() => {
    if (!isOpen) return;
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [isOpen]);

  const isSearching = query.trim().length > 0;

  const { items, isRecent } = useMemo(() => {
    if (isSearching) {
      return {
        isRecent: false,
        items: searchTools({ tools, query, intl, tabFilter, limit: 24 }),
      };
    }
    return getRecentOrPopularTools({ tools, intl, tabFilter, limit: 8 });
  }, [isSearching, query, intl, tabFilter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, tabFilter]);

  useEffect(() => {
    const activeEl = itemRefs.current[activeIndex];
    activeEl?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      }
      return;
    }
    if (e.key === 'Enter' && items.length > 0) {
      e.preventDefault();
      const target = items[activeIndex] ?? items[0];
      if (target) {
        onNavigate(target.tool.id);
        onClose();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[180] flex items-start justify-center p-4 pt-12 sm:pt-20 font-['Outfit']"
      onClick={onClose}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label={intl.formatMessage({
        id: 'search.modal.placeholder',
        defaultMessage: 'Search all tools…',
      })}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: -10 }}
        transition={{ duration: 0.15 }}
        className="w-full max-w-2xl bg-surface border-2 border-border rounded-[2rem] overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <Search size={20} className="text-primary shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={intl.formatMessage({
              id: 'search.modal.placeholder',
              defaultMessage: 'Search all tools…',
            })}
            aria-label={intl.formatMessage({
              id: 'search.modal.placeholder',
              defaultMessage: 'Search all tools…',
            })}
            className="flex-1 min-w-0 bg-transparent text-text placeholder:text-text/40 text-base font-bold focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-surface-muted text-text/60 hover:text-text transition-colors shrink-0"
            aria-label={intl.formatMessage({ id: 'search.hint.close', defaultMessage: 'Close' })}
            title={intl.formatMessage({ id: 'search.hint.close', defaultMessage: 'Close' })}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-3 border-b border-border bg-surface-muted/40">
          {TAB_FILTERS.map((filter) => {
            const isSelected = tabFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => {
                  setTabFilter(filter.id);
                  inputRef.current?.focus();
                }}
                className={`px-3 py-1 rounded-xl text-[11px] font-black transition-colors border ${
                  isSelected
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-text/70 border-border hover:text-text'
                }`}
                aria-pressed={isSelected}
              >
                <FormattedMessage id={filter.labelId} defaultMessage={filter.defaultLabel} />
              </button>
            );
          })}
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
          <div className="px-3 py-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-text/50">
            {isSearching ? (
              <span>
                <FormattedMessage
                  id="dashboard.search.results"
                  defaultMessage="{count} matching {count, plural, one {tool} other {tools}}"
                  values={{ count: items.length }}
                />
              </span>
            ) : isRecent ? (
              <>
                <Clock size={12} aria-hidden="true" />
                <span>
                  <FormattedMessage id="search.section.recent" defaultMessage="Recently Used" />
                </span>
              </>
            ) : (
              <>
                <Sparkles size={12} aria-hidden="true" />
                <span>
                  <FormattedMessage id="search.section.popular" defaultMessage="Popular Tools" />
                </span>
              </>
            )}
          </div>

          {items.length === 0 ? (
            <div className="py-10 px-4 text-center text-sm font-bold text-text/60">
              <FormattedMessage
                id="dashboard.search.noResults"
                defaultMessage="No tools matched your search. Try a simpler word like 'timer', 'dice', or 'fractions'."
              />
            </div>
          ) : (
            <div role="listbox" className="space-y-1">
              {items.map((item, index) => {
                const { tool, localizedName, localizedDesc } = item;
                const isActive = index === activeIndex;
                const tabPath = VALID_TABS_REVERSE_MAP[tool.mainSection] || 'TeacherTools';
                const href = buildLocalizedPathname(`/${tabPath}/${tool.id}`, locale);
                const toolColor = tool.color || '#6366f1';

                return (
                  <a
                    key={`cmd-${tool.id}`}
                    ref={(el) => {
                      itemRefs.current[index] = el;
                    }}
                    href={href}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={(e) =>
                      handleSpaLinkClick(e, () => {
                        onNavigate(tool.id);
                        onClose();
                      })
                    }
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-2xl border transition-colors ${
                      isActive
                        ? 'bg-primary/10 border-primary/40 text-text'
                        : 'bg-transparent border-transparent hover:bg-surface-muted text-text'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${toolColor}15`, color: toolColor }}
                    >
                      <ThemeIcon
                        useEmoji={isPrimary}
                        emoji={tool.emoji}
                        emojiClassName="text-xl leading-none"
                        icon={tool.icon}
                        iconSize={20}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-text truncate">{localizedName}</p>
                      <p className="text-xs font-medium text-text/60 truncate">{localizedDesc}</p>
                    </div>
                    <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                      <span className="px-2 py-0.5 rounded-full bg-surface-muted border border-border text-[10px] font-black text-text/55">
                        {tool.mainSection}
                      </span>
                    </div>
                    {isActive && (
                      <CornerDownLeft size={14} className="text-primary shrink-0" aria-hidden="true" />
                    )}
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {/* Keyboard Hints Footer */}
        <div className="px-5 py-2.5 border-t border-border bg-surface-muted/40 flex flex-wrap items-center gap-4 text-[10px] font-black text-text/50">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-surface border border-border">↑↓</kbd>
            <FormattedMessage id="search.hint.navigate" defaultMessage="Navigate" />
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-surface border border-border">Enter</kbd>
            <FormattedMessage id="search.hint.open" defaultMessage="Open" />
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-surface border border-border">Esc</kbd>
            <FormattedMessage id="search.hint.close" defaultMessage="Close" />
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
};
