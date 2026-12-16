import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronDown, ChevronLeft, Home, LucideIcon } from 'lucide-react';
import { useIntl } from 'react-intl';
import { ThemeIcon } from '@shared';
import { Tool, sectionKeyMap } from '@data/tools';
import logo from '../../assets/ClassRex_logo.png';

export interface ToolGroup {
  title: string;
  mainSection: string;
  items: (Tool | { id: string; name: string; icon: LucideIcon; emoji: string })[];
  icon: LucideIcon;
  emoji: string;
}

interface SidebarProps {
  isMobile: boolean;
  isEarlyYears: boolean;
  sidebarMode: 'hidden' | 'full';
  setSidebarMode: (mode: 'hidden' | 'full') => void;
  themeColor: string;
  currentTool: string;
  filteredGroups: ToolGroup[];
  expandedSections: Record<string, boolean>;
  toggleSection: (title: string) => void;
  onNavigate: (tool: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  isMobile,
  isEarlyYears,
  sidebarMode,
  setSidebarMode,
  themeColor,
  currentTool,
  filteredGroups,
  expandedSections,
  toggleSection,
  onNavigate,
}) => {
  const intl = useIntl();

  return (
    <aside
      className={`fixed ${
        isMobile ? 'top-24 bottom-6' : 'inset-y-4'
      } left-4 z-50 glass-card rounded-[3rem] transition-all duration-700 cubic-bezier(0.4, 0, 0.2, 1) flex flex-col ${
        sidebarMode === 'hidden' ? '-translate-x-[120%]' : 'translate-x-0'
      } w-80`}
    >
      <div className="flex items-center p-4 justify-between">
        <button
          onClick={() => onNavigate('home')}
          className="flex items-center transition-all active:scale-95 group gap-3"
          title="Go to Dashboard"
        >
          <motion.img
            whileHover={{ rotate: 15, scale: 1.1 }}
            src={logo}
            alt="ClassRex"
            width={40}
            height={40}
            className="h-10 w-auto object-contain"
          />
          <span className="text-2xl font-medium text-text tracking-tighter">ClassRex</span>
        </button>

        <button
          onClick={() => setSidebarMode('hidden')}
          className={`p-2.5 rounded-2xl hover:bg-surface-muted/80 text-${themeColor} transition-all active:scale-90`}
          title="Hide Sidebar"
          aria-label="Hide Sidebar"
        >
          <ThemeIcon
            isEarlyYears={isEarlyYears}
            emoji="👈"
            emojiClassName="text-2xl"
            icon={ChevronLeft}
            iconSize={24}
            strokeWidth={3}
          />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto custom-scrollbar py-0.5 px-3 space-y-0.5">
        {filteredGroups.map((group, idx) => {
          const isExpanded = group.title === '' || expandedSections[group.title];

          return (
            <React.Fragment key={idx}>
              <div className="space-y-2">
                {group.title && (
                  <button
                    onClick={() => toggleSection(group.title)}
                    className={`flex items-center transition-all group w-full justify-between px-3 py-1 text-[11px] font-medium uppercase tracking-[0.25em] ${
                      isExpanded
                        ? 'text-' + themeColor
                        : 'text-text/40 hover:text-' + themeColor
                    }`}
                    aria-expanded={isExpanded}
                  >
                    <div className="flex items-center gap-2">
                      <ThemeIcon
                        isEarlyYears={isEarlyYears}
                        emoji={group.emoji || '🛠️'}
                        emojiClassName="text-sm"
                        icon={group.icon}
                        iconSize={16}
                      />
                      <span>
                        {intl.formatMessage({
                          id: sectionKeyMap[group.title] || 'section.unknown',
                          defaultMessage: group.title,
                        })}
                      </span>
                    </div>
                    <ChevronDown
                      size={14}
                      className={`transform transition-transform duration-500 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                )}

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-0.5"
                    >
                      {group.items.map((tool) => {
                        const isActive = tool.id === currentTool;
                        return (
                          <button
                            key={`${tool.id}-${'mainSection' in tool ? tool.mainSection : ''}-${
                              'section' in tool ? tool.section : ''
                            }`}
                            onClick={() => onNavigate(tool.id)}
                            className={`group relative flex items-center transition-all duration-300 w-full px-4 py-1.5 space-x-3 rounded-2xl ${
                              isActive
                                ? `bg-${themeColor} text-white scale-[1.02] z-10`
                                : `hover:bg-surface/60 text-text/70 ${
                                    isEarlyYears ? '' : `hover:text-${themeColor}`
                                  }`
                            }`}
                            aria-current={isActive ? 'page' : undefined}
                          >
                            <div
                              className={`flex items-center justify-center transform transition-transform duration-300 w-6 h-6 ${
                                isActive ? '' : 'group-hover:scale-125 group-hover:rotate-6'
                              }`}
                            >
                              <ThemeIcon
                                isEarlyYears={isEarlyYears}
                                emoji={tool.emoji || '🛠️'}
                                emojiClassName="text-2xl leading-none"
                                icon={tool.icon}
                                iconSize={18}
                                strokeWidth={isActive ? 3 : 2.5}
                              />
                            </div>
                            <span className="text-sm font-medium truncate">
                              {intl.formatMessage({
                                id: `tool.${tool.id}.name`,
                                defaultMessage: tool.name,
                              })}
                            </span>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </React.Fragment>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border flex justify-center">
        <button
          onClick={() => onNavigate('home')}
          className="p-3 text-text/40 hover:text-indigo-500 transition-all rounded-2xl hover:bg-background active:scale-90"
          title="Go to Dashboard"
        >
          <Home size={24} strokeWidth={3} />
        </button>
      </div>
    </aside>
  );
};

interface SidebarReopenTabProps {
  themeColor: string;
  onNavigate: (tool: string) => void;
  onOpenSidebar: () => void;
}

export const SidebarReopenTab: React.FC<SidebarReopenTabProps> = ({
  themeColor,
  onNavigate,
  onOpenSidebar,
}) => (
  <motion.div
    initial={{ x: -20, opacity: 0 }}
    animate={{ x: 0, opacity: 1 }}
    className="fixed left-0 bottom-10 z-40 flex flex-col gap-3"
  >
    <button
      onClick={() => onNavigate('home')}
      className="bg-surface/90 backdrop-blur-xl border border-border/40 p-4 rounded-r-2xl text-text/80 hover:bg-background transition-all active:scale-95 group flex items-center justify-center overflow-hidden"
      title="Go to Dashboard"
    >
      <motion.img
        whileHover={{ rotate: 15, scale: 1.1 }}
        src={logo}
        alt="ClassRex"
        width={32}
        height={32}
        className="h-8 w-auto object-contain"
      />
    </button>

    <button
      onClick={onOpenSidebar}
      className={`bg-surface/90 backdrop-blur-xl border border-border/40 p-5 rounded-r-[3rem] text-${themeColor} hover:bg-${themeColor} hover:text-white transition-all group active:scale-95 flex items-center justify-center`}
      title="Show Sidebar"
    >
      <ChevronRight size={28} className="group-hover:translate-x-1 transition-transform" />
    </button>
  </motion.div>
);
