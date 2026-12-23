import React, { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play, X, LucideIcon } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { SOUND_THEMES } from '../../utils/audio';

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  reserveSpace?: boolean;
  className?: string;
  label?: ReactNode;
}

/**
 * Standardized pagination footer bar shared across HistoryPanel, StarChart, GroupMaker, etc.
 */
export const PaginationBar: React.FC<PaginationBarProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  reserveSpace = false,
  className = '',
  label,
}) => {
  if (totalPages <= 1 && !reserveSpace) return null;

  const safeCurrent = Math.min(currentPage, Math.max(1, totalPages));

  return (
    <div
      className={`flex items-center justify-center gap-4 shrink-0 ${
        totalPages <= 1 ? 'invisible pointer-events-none' : 'visible'
      } ${className}`}
    >
      <button
        onClick={() => onPageChange(Math.max(1, safeCurrent - 1))}
        disabled={safeCurrent === 1}
        className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-xl bg-surface border border-border text-slate-400 disabled:opacity-30 transition-all hover:bg-slate-50 active:scale-95"
        aria-label="Previous page"
      >
        <ChevronLeft size={16} />
      </button>
      <span className="text-xs sm:text-[10px] font-black text-slate-400 tabular-nums uppercase tracking-widest">
        {label ?? (
          <FormattedMessage
            id="shared.history.page"
            defaultMessage="Page {current} of {total}"
            values={{ current: safeCurrent, total: Math.max(1, totalPages) }}
          />
        )}
      </span>
      <button
        onClick={() => onPageChange(Math.min(totalPages, safeCurrent + 1))}
        disabled={safeCurrent >= totalPages}
        className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2 rounded-xl bg-surface border border-border text-slate-400 disabled:opacity-30 transition-all hover:bg-slate-50 active:scale-95"
        aria-label="Next page"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
};

interface RangeSliderProps {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: ReactNode;
  onChange: (value: number) => void;
  accentColorClass?: string;
  dark?: boolean;
  className?: string;
}

/**
 * Reusable labeled range slider supporting both light and dark tool panels.
 */
export const RangeSlider: React.FC<RangeSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
  accentColorClass = 'bg-primary',
  dark = false,
  className = '',
}) => {
  const percent = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[10px] font-black uppercase tracking-widest ${
            dark ? 'text-white/60' : 'text-slate-400'
          }`}
        >
          {label}
        </span>
        {displayValue !== undefined && (
          <span
            className={`text-xs font-black tabular-nums ${
              dark ? 'text-white' : 'text-primary'
            }`}
          >
            {displayValue}
          </span>
        )}
      </div>
      <div className="relative h-10 flex items-center">
        <div
          className={`relative w-full h-3 rounded-full overflow-hidden ${
            dark ? 'bg-white/10' : 'bg-surface-muted'
          }`}
        >
          <div
            className={`h-full rounded-full transition-all duration-100 ${accentColorClass}`}
            style={{ width: `${percent}%` }}
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-pan-y"
        />
      </div>
    </div>
  );
};

interface SettingsToggleProps {
  label: ReactNode;
  isOn: boolean;
  onToggle: () => void;
  icon?: ReactNode;
  className?: string;
}

/**
 * Standardized settings sidebar toggle switch card.
 */
export const SettingsToggle: React.FC<SettingsToggleProps> = ({
  label,
  isOn,
  onToggle,
  icon,
  className = '',
}) => (
  <button
    onClick={onToggle}
    className={`w-full flex items-center justify-between p-4 bg-surface rounded-2xl border-2 border-border hover:border-primary/20 transition-all active:scale-[0.99] ${className}`}
  >
    <div className="flex items-center gap-3">
      {icon}
      <span className="text-xs font-black uppercase tracking-wider text-text">{label}</span>
    </div>
    <div
      className={`w-12 h-6 rounded-full p-1 transition-colors flex items-center ${
        isOn ? 'bg-primary justify-end' : 'bg-slate-200 justify-start'
      }`}
    >
      <div className="w-4 h-4 rounded-full bg-white" />
    </div>
  </button>
);

interface SoundThemePickerProps {
  value: string;
  onChange: (theme: string) => void;
  options?: readonly string[];
  label?: ReactNode;
  getOptionLabel?: (theme: string) => ReactNode;
}

/**
 * 3-column sound theme selector grid used across timer and metronome settings panels.
 */
export const SoundThemePicker: React.FC<SoundThemePickerProps> = ({
  value,
  onChange,
  options = SOUND_THEMES,
  label,
  getOptionLabel,
}) => (
  <div className="space-y-3">
    {label && (
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
        {label}
      </label>
    )}
    <div className="grid grid-cols-3 gap-2">
      {options.map((theme) => {
        const isActive = value === theme;
        return (
          <button
            key={theme}
            onClick={() => onChange(theme)}
            className={`py-2.5 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider border-2 transition-all active:scale-95 ${
              isActive
                ? 'bg-primary text-white border-primary'
                : 'bg-surface text-slate-500 border-border hover:border-primary/30 hover:text-primary'
            }`}
          >
            {getOptionLabel ? getOptionLabel(theme) : theme}
          </button>
        );
      })}
    </div>
  </div>
);

interface PlayPauseHeaderButtonProps {
  isPaused: boolean;
  onToggle: () => void;
  pausedLabel?: ReactNode;
  runningLabel?: ReactNode;
}

/**
 * Standardized header toggle button for pausing/resuming simulations.
 */
export const PlayPauseHeaderButton: React.FC<PlayPauseHeaderButtonProps> = ({
  isPaused,
  onToggle,
  pausedLabel = 'Play',
  runningLabel = 'Pause',
}) => (
  <button
    onClick={onToggle}
    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 transition-all active:scale-95 ${
      isPaused
        ? 'bg-success-bg text-success border-success-border'
        : 'bg-warning-bg text-warning border-warning-border'
    }`}
  >
    {isPaused ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}
    <span>{isPaused ? pausedLabel : runningLabel}</span>
  </button>
);

interface ModalDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * Reusable accessible backdrop + animated modal card.
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  const modal = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className={`w-full ${maxWidthClass} bg-surface rounded-main border-card border-white p-6 md:p-8 max-h-[90vh] overflow-y-auto custom-scrollbar`}
            onClick={(e) => e.stopPropagation()}
          >
            {title && (
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-border">
                <h3 className="text-lg font-black text-text uppercase tracking-tight">{title}</h3>
                <button
                  onClick={onClose}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center p-2.5 rounded-xl bg-surface-muted hover:bg-slate-200 text-slate-500 transition-all active:scale-90"
                  aria-label="Close"
                >
                  <X size={16} strokeWidth={2.5} />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modal, document.body);
  }
  return modal;
};

interface ThemeIconProps {
  useEmoji: boolean;
  emoji?: string;
  icon: LucideIcon;
  iconSize?: number;
  iconClassName?: string;
  emojiClassName?: string;
  strokeWidth?: number;
  style?: React.CSSProperties;
}

/**
 * Renders an emoji when `useEmoji` is true (Primary theme) and a Lucide icon otherwise.
 */
export const ThemeIcon: React.FC<ThemeIconProps> = ({
  useEmoji,
  emoji = '🛠️',
  icon: Icon,
  iconSize = 20,
  iconClassName = '',
  emojiClassName = 'text-xl leading-none',
  strokeWidth = 2.5,
  style,
}) =>
  useEmoji ? (
    <span className={emojiClassName} aria-hidden="true">
      {emoji}
    </span>
  ) : (
    <Icon size={iconSize} className={iconClassName} strokeWidth={strokeWidth} style={style} aria-hidden="true" />
  );

export interface SettingsSectionProps {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  labelClassName?: string;
}

/**
 * Standardized labeled section wrapper for tool settings sidebars.
 */
export const SettingsSection: React.FC<SettingsSectionProps> = ({
  label,
  children,
  className = '',
  labelClassName = '',
}) => (
  <div className={`space-y-2 ${className}`}>
    <label
      className={`text-[10px] font-black uppercase tracking-widest text-text/50 block ${labelClassName}`}
    >
      {label}
    </label>
    {children}
  </div>
);

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  ariaLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedOption<T>[];
  size?: 'sm' | 'md';
  className?: string;
  buttonClassName?: string;
}

/**
 * Compact segmented pill toggle for switching between mutually exclusive modes or tabs.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  size = 'sm',
  className = '',
  buttonClassName = '',
}: SegmentedControlProps<T>) {
  const sizeClass = size === 'md' ? 'px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider' : 'px-3 py-1 rounded-lg text-xs font-bold';

  return (
    <div
      className={`flex items-center gap-1 bg-surface-muted p-1 rounded-xl border border-border ${className}`}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-label={option.ariaLabel}
            onClick={() => onChange(option.value)}
            className={`${sizeClass} flex items-center justify-center gap-1 transition-colors ${
              isActive
                ? 'bg-primary text-white'
                : 'text-text/70 hover:text-text'
            } ${buttonClassName}`}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
