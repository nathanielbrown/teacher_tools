import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Maximize2, Minimize2, Settings2, RotateCcw, HelpCircle, LucideIcon } from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { useHeader } from '@contexts/HeaderContext';
import { useIntl } from 'react-intl';
import { ThemeIcon } from './Controls';

interface ToolHeaderProps {
  title: string;
  icon: LucideIcon;
  toolId?: string;
  emoji?: string;
  color?: string;
  children?: ReactNode;
}

export const ToolHeader: React.FC<ToolHeaderProps> = ({
  title,
  icon,
  toolId,
  emoji,
  color,
  children,
}) => {
  const { settings } = useSettings();
  const {
    isFullscreen,
    setIsFullscreen,
    hasConfig,
    isConfigOpen,
    onConfigToggle,
    onReset,
    activeOverlay,
    setActiveOverlay,
  } = useHeader();
  const intl = useIntl();
  const isPrimary = settings.theme === 'primary';

  const toolEmoji = emoji;
  const toolColor = color || '#6366f1';

  const displayTitle = toolId
    ? intl.formatMessage({ id: `tool.${toolId}.name`, defaultMessage: title })
    : title;

  const toggleOverlay = (type: 'info' | 'help' | 'settings' | 'about') => {
    setActiveOverlay((prev) => (prev === type ? null : type));
  };

  return (
    <div className="max-w-7xl mx-auto w-full glass-card rounded-main border-card border-white px-3 py-2 md:px-6 md:py-3 mb-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 md:gap-4 relative z-30 group">
      <div className="absolute inset-0 overflow-hidden rounded-main pointer-events-none">
        <div
          className="absolute -top-10 -right-10 w-40 h-40 rounded-main blur-[80px] opacity-10 transition-colors duration-700"
          style={{ backgroundColor: toolColor }}
        />
      </div>

      <div className="flex items-center gap-2 md:gap-5 relative z-10 min-w-0 flex-1 sm:flex-initial">
        <motion.div
          initial={{ rotate: -10, scale: 0.9 }}
          animate={{ rotate: 0, scale: 1 }}
          className="relative shrink-0"
        >
          <div
            className="w-10 h-10 md:w-14 md:h-14 rounded-xl md:rounded-[1.25rem] flex items-center justify-center transform group-hover:rotate-6 transition-transform duration-500"
            style={{ backgroundColor: `${toolColor}15` }}
          >
            <ThemeIcon
              useEmoji={isPrimary}
              emoji={toolEmoji || '🛠️'}
              emojiClassName="text-xl md:text-3xl"
              icon={icon}
              iconSize={24}
              iconClassName="md:w-8 md:h-8"
              style={{ color: toolColor }}
            />
          </div>
        </motion.div>

        <div className="space-y-0.5 relative min-w-0">
          <h1 className="text-lg md:text-2xl font-black text-text tracking-tight leading-none truncate">
            {displayTitle}
          </h1>
        </div>
      </div>

      <div className="contents sm:flex sm:items-center sm:gap-2 md:gap-4 relative z-10 shrink-0">
        {children && (
          <>
            <div className="order-last w-full sm:order-none sm:w-auto flex items-center justify-end gap-1.5 md:gap-3 pt-1 sm:pt-0 flex-wrap sm:flex-nowrap relative z-10">
              {children}
            </div>
            <div className="hidden md:block h-10 w-px bg-border" />
          </>
        )}

        <div className="flex items-center gap-1 md:gap-2 justify-end relative z-10 shrink-0">
          {hasConfig && (
            <button
              onClick={onConfigToggle ?? undefined}
              className={`min-w-[36px] min-h-[36px] md:min-w-[40px] md:min-h-[40px] flex items-center justify-center p-1.5 md:p-2.5 rounded-lg md:rounded-[1rem] transition-all duration-300 ${
                isConfigOpen
                  ? 'bg-primary text-white'
                  : 'text-primary bg-surface-muted hover:bg-border'
              }`}
              title={intl.formatMessage({
                id: 'header.tooltip.config',
                defaultMessage: 'Configuration',
              })}
            >
              <ThemeIcon
                useEmoji={isPrimary}
                emoji="⚙️"
                emojiClassName="text-base"
                icon={Settings2}
                iconSize={16}
                iconClassName="md:w-5 md:h-5"
              />
            </button>
          )}

          {onReset && (
            <button
              onClick={onReset}
              className="min-w-[36px] min-h-[36px] md:min-w-[40px] md:min-h-[40px] flex items-center justify-center p-1.5 md:p-2.5 rounded-lg md:rounded-[1rem] transition-all duration-300 text-rose-600 bg-rose-50/50 hover:bg-rose-100/80 dark:bg-rose-900/20 dark:hover:bg-rose-900/40"
              title={intl.formatMessage({
                id: 'header.tooltip.reset',
                defaultMessage: 'Reset Settings',
              })}
            >
              <ThemeIcon
                useEmoji={isPrimary}
                emoji="🔄"
                emojiClassName="text-base"
                icon={RotateCcw}
                iconSize={16}
                iconClassName="md:w-5 md:h-5"
              />
            </button>
          )}

          <button
            onClick={() => toggleOverlay('help')}
            className={`min-w-[36px] min-h-[36px] md:min-w-[40px] md:min-h-[40px] flex items-center justify-center p-1.5 md:p-2.5 rounded-lg md:rounded-[1rem] transition-all duration-300 ${
              activeOverlay === 'help'
                ? 'bg-primary text-white'
                : 'text-primary bg-surface-muted hover:bg-border'
            }`}
            title={intl.formatMessage({
              id: 'header.tooltip.help',
              defaultMessage: 'Help & Usage',
            })}
          >
            <ThemeIcon
              useEmoji={isPrimary}
              emoji="❓"
              emojiClassName="text-base"
              icon={HelpCircle}
              iconSize={16}
              iconClassName="md:w-5 md:h-5"
            />
          </button>

          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className={`min-w-[36px] min-h-[36px] md:min-w-[40px] md:min-h-[40px] flex items-center justify-center p-1.5 md:p-2.5 rounded-lg md:rounded-[1rem] transition-all duration-300 ${
              isFullscreen
                ? 'bg-primary text-white'
                : 'text-primary bg-surface-muted hover:bg-border'
            }`}
            title={
              isFullscreen
                ? intl.formatMessage({
                    id: 'header.tooltip.fullscreen.exit',
                    defaultMessage: 'Exit Fullscreen',
                  })
                : intl.formatMessage({
                    id: 'header.tooltip.fullscreen.enter',
                    defaultMessage: 'Enter Fullscreen',
                  })
            }
          >
            <ThemeIcon
              useEmoji={isPrimary}
              emoji={isFullscreen ? '↘️' : '↗️'}
              emojiClassName="text-base"
              icon={isFullscreen ? Minimize2 : Maximize2}
              iconSize={16}
              iconClassName="md:w-5 md:h-5"
            />
          </button>
        </div>
      </div>
    </div>
  );
};
