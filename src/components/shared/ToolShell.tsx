import React, { ReactNode } from 'react';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile } from '@hooks';
import { SettingsPanel } from './SettingsPanel';
import { ToolPanel } from './ToolPanel';

export interface ToolShellProps {
  children: ReactNode;
  help?: ReactNode;
  info?: ReactNode;
  onReset?: () => void;
  actions?: ReactNode;
  settings?: ReactNode | ((close: () => void) => ReactNode);
  settingsTitle?: string;
  settingsCompact?: boolean;
  settingsSide?: 'left' | 'right';
  settingsClassName?: string;
  sidebar?: ReactNode;
  baseWidth?: number;
  mobileBaseWidth?: number;
  desktopBaseWidth?: number;
  baseHeight?: number;
  mobileBaseHeight?: number;
  desktopBaseHeight?: number;
  alignTop?: boolean;
  fluid?: boolean;
  scalable?: boolean;
  padding?: number;
  wrapperClassName?: string;
  contentClassName?: string;
  containerClassName?: string;
  mobileBreakpoint?: number;
}

/**
 * Standardized outer layout shell for classroom tools.
 * Wires `useToolHeader`, responsive `baseWidth`/`baseHeight`, optional `SettingsPanel`,
 * `ToolPanel`, and an optional extra sibling sidebar.
 */
export const ToolShell: React.FC<ToolShellProps> = ({
  children,
  help,
  info,
  onReset,
  actions,
  settings,
  settingsTitle,
  settingsCompact,
  settingsSide,
  settingsClassName,
  sidebar,
  baseWidth,
  mobileBaseWidth = 540,
  desktopBaseWidth = 1200,
  baseHeight,
  mobileBaseHeight,
  desktopBaseHeight,
  alignTop = true,
  fluid = true,
  scalable = true,
  padding,
  wrapperClassName,
  contentClassName,
  containerClassName = '',
  mobileBreakpoint = 1024,
}) => {
  const isMobile = useIsMobile(mobileBreakpoint);
  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help,
    info,
    onReset,
    hasConfig: Boolean(settings),
    actions,
  });

  const resolvedBaseWidth = baseWidth ?? (isMobile ? mobileBaseWidth : desktopBaseWidth);
  const resolvedBaseHeight =
    baseHeight ?? (isMobile ? mobileBaseHeight : desktopBaseHeight);

  return (
    <div
      className={`flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden ${containerClassName}`}
    >
      {settings && (
        <SettingsPanel
          isOpen={isConfigOpen}
          onClose={() => setIsConfigOpen(false)}
          title={settingsTitle}
          compact={settingsCompact}
          side={settingsSide}
          className={settingsClassName}
        >
          {typeof settings === 'function' ? settings(() => setIsConfigOpen(false)) : settings}
        </SettingsPanel>
      )}
      <ToolPanel
        alignTop={alignTop}
        fluid={fluid}
        scalable={scalable}
        baseWidth={resolvedBaseWidth}
        baseHeight={resolvedBaseHeight}
        padding={padding}
        wrapperClassName={wrapperClassName}
        contentClassName={contentClassName}
      >
        {children}
      </ToolPanel>
      {sidebar}
    </div>
  );
};
