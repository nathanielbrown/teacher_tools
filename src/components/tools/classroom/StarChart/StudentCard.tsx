import React from 'react';
import { motion } from 'framer-motion';
import { useIntl } from 'react-intl';
import { StudentCustomization } from './shopData';

interface StudentCardProps {
  student: string;
  customization: StudentCustomization;
  isSelected: boolean;
  isMobile: boolean;
  cardStyles: React.CSSProperties;
  textStyles: React.CSSProperties;
  displayBadges: string[];
  onSelect: () => void;
  onAdjustStars: (delta: number) => void;
  onRemoveBadge: (emoji: string) => void;
}

/**
 * Individual customizable student reward card showing stars, name, badges, and +/- controls.
 */
export const StudentCard: React.FC<StudentCardProps> = ({
  student,
  customization,
  isSelected,
  isMobile,
  cardStyles,
  textStyles,
  displayBadges,
  onSelect,
  onAdjustStars,
  onRemoveBadge,
}) => {
  const intl = useIntl();
  const totalStars =
    customization.totalStars !== undefined ? customization.totalStars : customization.stars;

  return (
    <motion.div
      layoutId={`card-${student}`}
      onClick={onSelect}
      className={`relative flex flex-col items-center justify-center h-[118px] lg:h-[85px] rounded-[var(--radius-inner)] transition-all cursor-pointer border-[3px] select-none ${
        isSelected
          ? 'ring-4 ring-info scale-105 border-info'
          : 'border-neutral-900 hover:scale-[1.02] active:scale-95'
      }`}
      style={cardStyles}
    >
      <button
        onClick={(e) => {
          e.stopPropagation();
          onAdjustStars(-1);
        }}
        className="absolute left-1.5 top-1/2 -translate-y-1/2 w-10 h-10 lg:w-7 lg:h-7 rounded-[var(--radius-inner)] border-2 border-neutral-900 bg-caution hover:opacity-90 active:scale-90 transition-all text-white font-black text-lg lg:text-xs flex items-center justify-center z-20 touch-manipulation"
        title="Subtract 1 star"
      >
        -
      </button>

      <div className="flex flex-col items-center justify-between py-2 lg:py-1.5 px-12 lg:px-8 w-full h-full text-center">
        <span className="text-lg lg:text-base font-black flex items-center justify-center gap-1.5 text-text mb-0.5">
          ⭐ {totalStars}
          {customization.stars > 0 && (
            <span className="text-[11px] lg:text-[10px] font-bold text-neutral-500">
              ({customization.stars}{' '}
              {intl.formatMessage({ id: 'starchart.card.left', defaultMessage: 'left' })})
            </span>
          )}
        </span>

        <div className="w-full h-9 lg:h-6 flex items-center justify-center overflow-hidden">
          {student.length > 10 ? (
            <div
              className="w-full flex items-center justify-center line-clamp-2 leading-none text-center font-black uppercase"
              style={{
                ...textStyles,
                fontSize: isMobile ? '12px' : '9.5px',
                lineHeight: '1.1',
                wordBreak: 'break-word',
                hyphens: 'auto',
              }}
            >
              {student}
            </div>
          ) : (
            <div
              className="w-full flex items-center justify-center truncate text-center font-black uppercase tracking-wider"
              style={{
                ...textStyles,
                fontSize: isMobile ? '15.5px' : '12px',
                lineHeight: '1.2',
              }}
            >
              {student}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-0.5 min-h-[16px] max-w-full z-20">
          {displayBadges.map((emoji, idx) => (
            <button
              key={`${student}-badge-${idx}`}
              type="button"
              className="text-sm lg:text-xs p-0.5 transition-all hover:scale-125 select-none rounded"
              title="Click to remove badge"
              onClick={(e) => {
                e.stopPropagation();
                if (!isMobile || isSelected) {
                  onRemoveBadge(emoji);
                } else {
                  onSelect();
                }
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onAdjustStars(1);
        }}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 lg:w-7 lg:h-7 rounded-[var(--radius-inner)] border-2 border-neutral-900 bg-success hover:opacity-90 active:scale-90 transition-all text-white font-black text-lg lg:text-xs flex items-center justify-center z-20 touch-manipulation"
        title="Add 1 star"
      >
        +
      </button>
    </motion.div>
  );
};
