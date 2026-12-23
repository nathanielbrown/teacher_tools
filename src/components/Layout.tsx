import React, { useState, useEffect, useMemo, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, LayoutGrid } from 'lucide-react';
import { useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useHeader } from '@contexts/HeaderContext';
import { ToolHeader } from '@shared';
import { useLocalStorage, useIsMobile } from '@hooks';
import { getQueryParam } from '@utils';
import { tools, sectionIcons, sectionEmojis, MAIN_TABS, matchesYearFilter } from '@data/tools';
import { STORAGE_KEYS } from '@data/storageKeys';
import { ThemeBackground } from './ThemeBackground';
import { AboutModal } from './AboutModal';
import { Sidebar, SidebarReopenTab, ToolGroup } from './layout/Sidebar';
import { TopBar } from './layout/TopBar';
import { HelpOverlay } from './layout/HelpOverlay';
import { ToolSearchModal } from './layout/ToolSearchModal';

interface LayoutProps {
  children: ReactNode;
  onNavigate: (tool: string) => void;
  activeTab: string;
  onTabChange: (tab: string) => void;
  currentTool: string;
  isEmbedMode?: boolean;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  onNavigate,
  activeTab,
  onTabChange,
  currentTool,
  isEmbedMode = false,
}) => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isPrimary = settings.theme === 'primary';
  const isMobile = useIsMobile(1024);

  const toolGroups = useMemo(() => {
    const dynamicGroups = tools.reduce<ToolGroup[]>((acc, tool) => {
      if (tool.hidden || !matchesYearFilter(tool.yearRange, settings.selectedYear)) return acc;
      let group = acc.find((g) => g.title === tool.section && g.mainSection === tool.mainSection);
      if (!group) {
        group = {
          title: tool.section,
          mainSection: tool.mainSection,
          items: [],
          icon: sectionIcons[tool.section] || LayoutGrid,
          emoji: sectionEmojis[tool.section] || '🛠️',
        };
        acc.push(group);
      }
      group.items.push(tool);
      return acc;
    }, []);

    return [
      ...dynamicGroups.filter((g) => g.title === 'Word Management'),
      {
        title: '',
        mainSection: 'All',
        items: [
          {
            id: 'home',
            name: intl.formatMessage({ id: 'nav.dashboard', defaultMessage: 'Dashboard' }),
            icon: Home,
            emoji: '🏠',
          },
        ],
        icon: Home,
        emoji: '🏠',
      },
      ...dynamicGroups.filter((g) => g.title !== 'Word Management'),
    ];
  }, [intl, settings.selectedYear]);

  const [sidebarMode, setSidebarMode] = useLocalStorage<'hidden' | 'full'>(
    STORAGE_KEYS.SIDEBAR_MODE,
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'hidden' : 'full'
  );

  useEffect(() => {
    setSidebarMode(isMobile ? 'hidden' : 'full');
  }, [isMobile, setSidebarMode]);

  useEffect(() => {
    if (isMobile) setSidebarMode('hidden');
  }, [isMobile, currentTool, setSidebarMode]);

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [initialSearchQuery, setInitialSearchQuery] = useState<string>(
    () => (isEmbedMode ? '' : getQueryParam('q') || '')
  );
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(
    () => !isEmbedMode && Boolean(getQueryParam('q')?.trim())
  );
  const {
    headerActions,
    headerInfo,
    helpContent,
    clearHeader,
    activeOverlay,
    setActiveOverlay,
    isFullscreen,
  } = useHeader();

  const currentToolMetadata = tools.find((t) => t.id === currentTool);

  useEffect(() => {
    if (currentTool && currentTool !== 'home') {
      const activeGroup =
        toolGroups.find(
          (g) => g.mainSection === activeTab && g.items.some((i) => i.id === currentTool)
        ) ?? toolGroups.find((g) => g.items.some((i) => i.id === currentTool));
      if (activeGroup && activeGroup.title) {
        setExpandedSections({ [activeGroup.title]: true });
      }
    } else {
      setExpandedSections({});
    }
  }, [currentTool, activeTab, toolGroups]);

  useEffect(() => {
    return () => {
      clearHeader();
    };
  }, [currentTool, clearHeader]);

  const hideChrome = isFullscreen || isEmbedMode;

  useEffect(() => {
    if (isEmbedMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEmbedMode]);

  const toggleSection = (title: string) => {
    setExpandedSections((prev) => (prev[title] ? {} : { [title]: true }));
  };

  const filteredGroups = toolGroups.filter((group) => {
    if (group.items.length === 0) return false;
    if (group.mainSection === 'All') return true;
    return group.mainSection === activeTab;
  });

  const activeTabMeta =
    MAIN_TABS.find(
      (t) =>
        t.id === activeTab ||
        activeTab === intl.formatMessage({ id: t.labelId, defaultMessage: t.id })
    ) || MAIN_TABS[2];
  const themeColor = activeTabMeta.color;

  const isToolStage = Boolean(currentToolMetadata) && currentTool !== 'home';

  return (
    <div className="flex h-screen supports-[height:100dvh]:h-dvh overflow-hidden bg-transparent font-['Outfit']">
      {!hideChrome && (
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-primary focus:text-white focus:font-black focus:text-xs"
        >
          {intl.formatMessage({ id: 'a11y.skipToMain', defaultMessage: 'Skip to main content' })}
        </a>
      )}
      <ThemeBackground />

      {!hideChrome && (
        <Sidebar
          isMobile={isMobile}
          isPrimary={isPrimary}
          sidebarMode={sidebarMode}
          setSidebarMode={setSidebarMode}
          themeColor={themeColor}
          currentTool={currentTool}
          filteredGroups={filteredGroups}
          expandedSections={expandedSections}
          toggleSection={toggleSection}
          onNavigate={onNavigate}
        />
      )}

      <div
        className={`flex-1 flex flex-col overflow-hidden relative transition-all duration-700 cubic-bezier(0.4, 0, 0.2, 1) ${
          hideChrome ? 'lg:pl-0' : sidebarMode === 'full' ? 'lg:pl-[21rem]' : 'lg:pl-0'
        }`}
      >
        {sidebarMode === 'hidden' && !hideChrome && !isMobile && (
          <SidebarReopenTab
            themeColor={themeColor}
            onNavigate={onNavigate}
            onOpenSidebar={() => setSidebarMode('full')}
          />
        )}

        {!hideChrome && (
          <TopBar
            isPrimary={isPrimary}
            language={settings.language}
            activeTab={activeTab}
            themeColor={themeColor}
            currentTool={currentTool}
            activeOverlay={activeOverlay}
            onOpenSidebar={() => setSidebarMode('full')}
            onNavigate={onNavigate}
            onTabChange={onTabChange}
            onOpenAbout={() => setActiveOverlay('about')}
            onOpenSearch={() => setIsSearchOpen(true)}
          />
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 overflow-y-auto p-2 md:pt-4 md:pb-4 md:px-10 custom-scrollbar lg:scrollbar-gutter-stable focus:outline-none"
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full h-full max-w-7xl mx-auto flex flex-col"
          >
            <div
              className={
                isToolStage && activeOverlay !== 'help'
                  ? 'w-full h-full shrink-0 flex flex-col'
                  : 'w-full flex-1 flex flex-col'
              }
            >
              {!isEmbedMode && currentToolMetadata && currentTool !== 'home' && (
                <ToolHeader
                  title={currentToolMetadata.name}
                  icon={currentToolMetadata.icon}
                  toolId={currentToolMetadata.id}
                  emoji={currentToolMetadata.emoji}
                  color={currentToolMetadata.color}
                >
                  {headerActions}
                </ToolHeader>
              )}

              {activeOverlay === 'help' && currentToolMetadata && (
                <HelpOverlay
                  tool={currentToolMetadata}
                  isPrimary={isPrimary}
                  headerInfo={headerInfo}
                  helpContent={helpContent}
                  onClose={() => setActiveOverlay(null)}
                  onNavigate={onNavigate}
                  onTabChange={onTabChange}
                />
              )}

              <div className={activeOverlay === 'help' ? 'hidden' : 'contents'}>{children}</div>
            </div>
          </motion.div>
        </main>
      </div>

      {isSearchOpen && !isEmbedMode && (
        <ToolSearchModal
          isOpen={isSearchOpen}
          initialQuery={initialSearchQuery}
          onClose={() => {
            setIsSearchOpen(false);
            setInitialSearchQuery('');
          }}
          onNavigate={onNavigate}
          isPrimary={isPrimary}
        />
      )}

      <AnimatePresence>
        {activeOverlay === 'about' && (
          <AboutModal
            onClose={() => setActiveOverlay(null)}
            onNavigate={onNavigate}
            onTabChange={onTabChange}
          />
        )}
      </AnimatePresence>

      {!hideChrome && sidebarMode !== 'hidden' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-slate-800/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarMode('hidden')}
        />
      )}
    </div>
  );
};
