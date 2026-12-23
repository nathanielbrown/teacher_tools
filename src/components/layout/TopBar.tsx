import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, ChevronDown, Info, Settings2, Search } from 'lucide-react';
import { useIntl } from 'react-intl';
import { ThemeIcon, FlagIcon } from '@shared';
import { MAIN_TABS } from '@data/tools';
import { VALID_TABS_REVERSE_MAP, buildLocalizedPathname } from '@hooks/useAppRoute';
import { handleSpaLinkClick } from '@utils';
import { DEFAULT_LOCALE, isSupportedLocale, type Locale } from '../../i18n';
import logo from '../../assets/ClassRex_logo.png';

const LANGUAGE_COUNTRY_MAP: Record<string, string> = {
  zh: 'CN',
  fr: 'FR',
  th: 'TH',
  vi: 'VN',
  ja: 'JP',
};

const NoCookieIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="inline-block">
    <circle cx="12" cy="12" r="7" stroke="#b45309" fill="#fde68a" strokeWidth="2" />
    <circle cx="10.5" cy="10.5" r="1" fill="#78350f" />
    <circle cx="14" cy="12.5" r="1" fill="#78350f" />
    <circle cx="12" cy="14.5" r="1" fill="#78350f" />
    <circle cx="13" cy="9.5" r="0.75" fill="#78350f" />
    <circle cx="9.5" cy="13" r="0.75" fill="#78350f" />
    <circle cx="12" cy="12" r="11" stroke="#ef4444" strokeWidth="2.5" />
    <line x1="4.5" y1="4.5" x2="19.5" y2="19.5" stroke="#ef4444" strokeWidth="2.5" />
  </svg>
);

const NoCloudIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="inline-block">
    <g transform="matrix(0.65 0 0 0.65 4.2 4.2)">
      <path d="M17.5 19c2.5 0 4.5-2 4.5-4.5 0-2.4-1.9-4.3-4.3-4.5C16.9 6.7 13.7 4 10 4 6.7 4 4 6.7 4 10c-2.2.3-4 2.2-4 4.5C0 17 2 19 4.5 19h13z" stroke="#0284c7" fill="#e0f2fe" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
    <circle cx="12" cy="12" r="11" stroke="#ef4444" strokeWidth="2.5" />
    <line x1="4.5" y1="4.5" x2="19.5" y2="19.5" stroke="#ef4444" strokeWidth="2.5" />
  </svg>
);

interface TopBarProps {
  isPrimary: boolean;
  language: string;
  activeTab: string;
  themeColor: string;
  currentTool: string;
  activeOverlay: string | null;
  onOpenSidebar: () => void;
  onNavigate: (tool: string) => void;
  onTabChange: (tab: string) => void;
  onOpenAbout: () => void;
  onOpenSearch?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  isPrimary,
  language,
  activeTab,
  themeColor,
  currentTool,
  activeOverlay,
  onOpenSidebar,
  onNavigate,
  onTabChange,
  onOpenAbout,
  onOpenSearch,
}) => {
  const intl = useIntl();
  const [isNavDropdownOpen, setIsNavDropdownOpen] = useState(false);
  const locale: Locale = isSupportedLocale(language) ? language : DEFAULT_LOCALE;
  const homeHref = buildLocalizedPathname('/', locale);

  const getTabLabel = (tabId: string) => {
    const meta = MAIN_TABS.find((t) => t.id === tabId) || MAIN_TABS[2];
    return intl.formatMessage({ id: meta.labelId, defaultMessage: meta.id });
  };

  return (
    <header className="pt-2 md:pt-4 px-2 md:px-10 z-[60] custom-scrollbar lg:overflow-y-auto lg:scrollbar-gutter-stable">
      <div className="max-w-7xl mx-auto h-16 md:h-24 flex items-center justify-between px-4 md:px-8 glass-card rounded-main border-card border-white">
        <div className="flex items-center gap-2 md:gap-6">
          <button
            onClick={onOpenSidebar}
            className="lg:hidden p-2 sm:p-3 rounded-2xl hover:bg-background text-text/80 active:scale-90 -ml-2 sm:ml-0"
            aria-label="Open menu"
          >
            <Menu size={28} strokeWidth={3} />
          </button>
          <img src={logo} alt="ClassRex" width={32} height={32} className="h-8 w-auto object-contain lg:hidden" />

          <div className="hidden lg:flex items-center gap-6">
            <a
              href={homeHref}
              className="flex items-center gap-3 mr-4 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={(e) => handleSpaLinkClick(e, () => onNavigate('home'))}
            >
              <motion.img
                whileHover={{ scale: 1.1, rotate: -10 }}
                src={logo}
                alt="ClassRex"
                width={48}
                height={48}
                className="h-12 w-auto object-contain"
              />
              <span className="text-2xl font-black text-text tracking-tighter">ClassRex</span>
            </a>
            <div className="flex items-center bg-background/50 rounded-2xl p-1.5 border border-border gap-1">
              <div className="flex items-center justify-center p-1">
                <NoCookieIcon />
              </div>
              <div className="w-px h-6 bg-border" />
              <div className="flex items-center justify-center p-1">
                <NoCloudIcon />
              </div>
              <div className="w-px h-6 bg-border" />
              <div className="flex items-center justify-center p-1" title="Current Language">
                <FlagIcon
                  country={LANGUAGE_COUNTRY_MAP[language] || 'AU'}
                  className="w-[20px] h-[14px] rounded-sm"
                />
              </div>
            </div>
          </div>

          {/* Mobile Navigation Dropdown */}
          <div className="lg:hidden absolute left-1/2 -translate-x-1/2">
            <div className="relative">
              <button
                onClick={() => setIsNavDropdownOpen(!isNavDropdownOpen)}
                className={`flex items-center justify-between gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 w-36 sm:w-48 rounded-xl bg-${themeColor} text-white font-black text-[10px] uppercase tracking-wider active:scale-95 transition-all whitespace-nowrap`}
                aria-expanded={isNavDropdownOpen}
                aria-haspopup="menu"
              >
                <span className="truncate flex-1 text-center">{getTabLabel(activeTab)}</span>
                <ChevronDown
                  size={14}
                  strokeWidth={3}
                  className={`transform transition-transform duration-300 ${
                    isNavDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {isNavDropdownOpen && (
                  <>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-40"
                      onClick={() => setIsNavDropdownOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      className="absolute top-full mt-1.5 left-0 w-36 sm:w-48 flex flex-col gap-1.5 z-50 pointer-events-auto"
                    >
                      {MAIN_TABS.filter(
                        (tab) => tab.id.toLowerCase().trim() !== activeTab.toLowerCase().trim()
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => {
                            onTabChange(tab.id);
                            onNavigate('home');
                            setIsNavDropdownOpen(false);
                          }}
                          className={`w-full px-2 sm:px-4 py-2 text-center font-black text-[10px] uppercase tracking-wider transition-all rounded-xl bg-${tab.color} text-white italic active:scale-95`}
                        >
                          {intl.formatMessage({ id: tab.labelId, defaultMessage: tab.id })}
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav aria-label="Main sections" className="hidden lg:flex items-center p-1.5 bg-surface-muted/60 backdrop-blur-md rounded-full gap-1.5 border border-border/60">
          {MAIN_TABS.map((tab) => {
            const isTabActive = activeTab === tab.id && currentTool !== 'config';
            const tabHref = buildLocalizedPathname(
              `/${VALID_TABS_REVERSE_MAP[tab.id] || 'TeacherTools'}`,
              locale
            );
            return (
              <a
                key={tab.id}
                href={tabHref}
                onClick={(e) => handleSpaLinkClick(e, () => onTabChange(tab.id))}
                className={`px-8 py-3.5 rounded-full font-black text-xs uppercase tracking-widest transition-all duration-500 border-2 relative overflow-hidden group ${
                  isTabActive
                    ? `bg-${tab.color} border-${tab.color} text-white z-10`
                    : `bg-transparent border-transparent text-text/60 hover:text-${tab.color} hover:bg-surface`
                }`}
                aria-current={isTabActive ? 'page' : undefined}
              >
                <span className="relative z-10">
                  {intl.formatMessage({ id: tab.labelId, defaultMessage: tab.id })}
                </span>
                {isTabActive && (
                  <motion.div
                    layoutId="active-tab-glow"
                    className="absolute inset-0 bg-gradient-to-tr from-white/20 to-transparent"
                  />
                )}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-0 md:gap-2">
          {onOpenSearch && (
            <button
              type="button"
              onClick={onOpenSearch}
              className="p-2 md:px-3 md:py-2.5 rounded-2xl transition-all active:scale-90 hover:bg-surface text-text/80 flex items-center gap-2"
              title={intl.formatMessage({
                id: 'search.open',
                defaultMessage: 'Search tools (Ctrl+K)',
              })}
              aria-label={intl.formatMessage({
                id: 'search.open',
                defaultMessage: 'Search tools (Ctrl+K)',
              })}
            >
              <ThemeIcon
                useEmoji={isPrimary}
                emoji="🔍"
                emojiClassName="text-xl"
                icon={Search}
                iconSize={22}
              />
              <kbd className="hidden xl:inline-flex px-1.5 py-0.5 rounded-md bg-surface-muted border border-border text-[10px] font-black text-text/50">
                Ctrl+K
              </kbd>
            </button>
          )}

          <button
            onClick={onOpenAbout}
            className={`p-2 md:p-3 rounded-2xl transition-all active:scale-90 ${
              activeOverlay === 'about'
                ? 'bg-indigo-600 text-white'
                : 'hover:bg-surface text-text/80'
            } -mr-1 md:mr-0`}
            title="About ClassRex"
          >
            <ThemeIcon
              useEmoji={isPrimary}
              emoji="ℹ️"
              emojiClassName="text-2xl"
              icon={Info}
              iconSize={24}
            />
          </button>

          <a
            href={buildLocalizedPathname('/config', locale)}
            onClick={(e) => handleSpaLinkClick(e, () => onNavigate('config'))}
            className={`p-2 md:p-3 rounded-2xl transition-all active:scale-90 ${
              currentTool === 'config'
                ? 'bg-indigo-600 text-white'
                : 'hover:bg-surface text-text/80'
            }`}
            title={intl.formatMessage({ id: 'nav.settings', defaultMessage: 'Settings' })}
            aria-label={intl.formatMessage({ id: 'nav.settings', defaultMessage: 'Settings' })}
          >
            <ThemeIcon
              useEmoji={isPrimary}
              emoji="⚙️"
              emojiClassName="text-2xl"
              icon={Settings2}
              iconSize={24}
            />
          </a>
        </div>
      </div>
    </header>
  );
};
