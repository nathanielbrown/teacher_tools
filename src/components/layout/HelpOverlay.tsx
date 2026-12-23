import React, { ReactNode } from 'react';
import { type Tool } from '@data/tools';
import { ToolGuideSection } from './ToolGuideSection';

interface HelpOverlayProps {
  tool: Tool;
  isPrimary: boolean;
  headerInfo: ReactNode;
  helpContent: ReactNode;
  onClose: () => void;
  onNavigate?: (toolId: string) => void;
  onTabChange?: (tab: string) => void;
}

export const HelpOverlay: React.FC<HelpOverlayProps> = ({
  tool,
  isPrimary,
  headerInfo,
  helpContent,
  onClose,
  onNavigate,
  onTabChange,
}) => (
  <ToolGuideSection
    tool={tool}
    isPrimary={isPrimary}
    headerInfo={headerInfo}
    helpContent={helpContent}
    onClose={onClose}
    onNavigate={onNavigate}
    onTabChange={onTabChange}
  />
);
