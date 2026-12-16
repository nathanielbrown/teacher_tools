import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { X, Info, HelpCircle } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { ThemeIcon } from '@shared';
import { Tool } from '@data/tools';

const renderOverlayContent = (content: ReactNode) => {
  if (!content) return null;
  if (typeof content === 'string') return <p>{content}</p>;
  if (Array.isArray(content)) {
    return (
      <div className="space-y-4">
        {content.map((item, i) => {
          if (typeof item === 'string') {
            const [title, ...rest] = item.split(':');
            if (rest.length > 0 && title.length < 40) {
              return (
                <p key={i}>
                  <strong className="text-text">{title}:</strong>
                  {rest.join(':')}
                </p>
              );
            }
            return <p key={i}>{item}</p>;
          }
          return <React.Fragment key={i}>{item as ReactNode}</React.Fragment>;
        })}
      </div>
    );
  }
  return content;
};

interface HelpOverlayProps {
  tool: Tool;
  isEarlyYears: boolean;
  headerInfo: ReactNode;
  helpContent: ReactNode;
  onClose: () => void;
}

export const HelpOverlay: React.FC<HelpOverlayProps> = ({
  tool,
  isEarlyYears,
  headerInfo,
  helpContent,
  onClose,
}) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.98, y: 10 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.98, y: 10 }}
    transition={{ duration: 0.2 }}
    className="w-full flex-1 flex flex-col justify-start items-center py-4"
    onClick={onClose}
  >
    <div
      className="w-full bg-surface rounded-[2rem] p-6 md:p-10 border-4 border-border flex flex-col gap-6 md:gap-8 max-h-[85vh] overflow-y-auto"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <h3 className="text-xl md:text-2xl font-black text-text flex items-center gap-2">
          <ThemeIcon
            isEarlyYears={isEarlyYears}
            emoji="❓"
            emojiClassName="text-xl leading-none"
            icon={HelpCircle}
            iconSize={24}
            iconClassName="text-indigo-600"
          />
          <span>
            <FormattedMessage id="header.tooltip.help" defaultMessage="Help & Info" />
          </span>
        </h3>
        <button
          onClick={onClose}
          className="p-2 rounded-xl bg-surface-muted hover:bg-border text-text/60 hover:text-text transition-all hover:scale-105 active:scale-95 flex items-center justify-center"
          title="Close"
          aria-label="Close"
        >
          <X size={20} strokeWidth={2.5} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        <div className="space-y-4">
          <h4 className="text-lg font-black text-indigo-600 pb-2 border-b-2 border-indigo-50 flex items-center gap-2">
            <ThemeIcon
              isEarlyYears={isEarlyYears}
              emoji="ℹ️"
              emojiClassName="text-lg leading-none"
              icon={Info}
              iconSize={18}
            />
            <span>Information</span>
          </h4>
          <div className="text-text/80 font-medium leading-relaxed space-y-3">
            {headerInfo || (
              <FormattedMessage
                id={`tool.${tool.id}.info`}
                defaultMessage={typeof tool.infoContent === 'string' ? tool.infoContent : undefined}
              >
                {(txt) => renderOverlayContent(txt || tool.infoContent)}
              </FormattedMessage>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <h4 className="text-lg font-black text-rose-600 pb-2 border-b-2 border-rose-50 flex items-center gap-2">
            <ThemeIcon
              isEarlyYears={isEarlyYears}
              emoji="❓"
              emojiClassName="text-lg leading-none"
              icon={HelpCircle}
              iconSize={18}
            />
            <span>How to Use</span>
          </h4>
          <div className="text-text/80 font-medium leading-relaxed space-y-3">
            {renderOverlayContent(helpContent || tool.helpContent)}
          </div>
        </div>
      </div>
    </div>
  </motion.div>
);
