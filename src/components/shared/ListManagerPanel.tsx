import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, SortAsc, Shuffle, LucideIcon } from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import { shuffle } from '../../utils/random';
import { audioEngine } from '../../utils/audio';

export interface SelectOptionItem {
  id: string;
  name: string;
}

interface ListManagerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  hideClose?: boolean;
  icon: LucideIcon;
  title: React.ReactNode;
  selectLabel: React.ReactNode;
  selectedId: string;
  onSelectChange: (id: string) => void;
  options: SelectOptionItem[];
  onManage?: () => void;
  manageLabel?: React.ReactNode;
  sortLabel: React.ReactNode;
  shuffleLabel: React.ReactNode;
  itemsLabel: React.ReactNode;
  items: string[];
  onItemsChange: (items: string[]) => void;
  placeholder: string;
  uppercaseTextarea?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Base animated sidebar panel shared by ClassPanel and WordPanel for loading,
 * sorting, shuffling, and editing newline-delimited classroom lists.
 */
export const ListManagerPanel: React.FC<ListManagerPanelProps> = ({
  isOpen,
  onClose,
  hideClose = false,
  icon: Icon,
  title,
  selectLabel,
  selectedId,
  onSelectChange,
  options,
  onManage,
  manageLabel,
  sortLabel,
  shuffleLabel,
  itemsLabel,
  items,
  onItemsChange,
  placeholder,
  uppercaseTextarea = false,
  className = '',
  children,
}) => {
  const { settings } = useSettings();
  const [localText, setLocalText] = useState(items.join('\n'));

  useEffect(() => {
    setLocalText((prev) => {
      const prevList = prev
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (JSON.stringify(prevList) !== JSON.stringify(items)) {
        return items.join('\n');
      }
      return prev;
    });
  }, [selectedId, items]);

  const handleSort = () => {
    onItemsChange([...items].sort((a, b) => a.localeCompare(b)));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleShuffle = () => {
    onItemsChange(shuffle([...items]));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setLocalText(val);
    const list = val
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    onItemsChange(list);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          layout
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -50 }}
          transition={{ layout: { duration: 0.5, type: 'spring', bounce: 0.2 } }}
          className={`w-full lg:w-[400px] bg-slate-50/80 backdrop-blur-xl rounded-[var(--radius-card)] border-4 border-white flex flex-col relative z-20 h-full overflow-hidden custom-scrollbar italic shrink-0 ${className}`}
        >
          {/* Header */}
          <div className="bg-white/80 backdrop-blur-sm px-6 py-4 flex justify-between items-center shrink-0 border-b-4 border-white">
            <div className="flex items-center gap-2">
              <Icon size={16} className="text-indigo-400" />
              <h3 className="text-xs font-black uppercase tracking-[0.2em] text-text leading-none">
                {title}
              </h3>
            </div>
            {!hideClose && (
              <button
                onClick={onClose}
                className="p-2 bg-surface border-2 border-border text-slate-300 hover:text-rose-600 hover:border-rose-100 rounded-[var(--radius-inner)] transition-all active:scale-90"
                aria-label="Close"
              >
                <X size={14} strokeWidth={3} />
              </button>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 flex flex-col p-6 space-y-4 overflow-hidden">
            {/* List Selection */}
            <div className="space-y-3 shrink-0">
              <div className="flex items-center justify-between ml-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  {selectLabel}
                </label>
                {onManage && manageLabel && (
                  <button
                    onClick={onManage}
                    className="text-[10px] font-black text-indigo-400 hover:text-indigo-600 uppercase tracking-widest transition-colors"
                  >
                    ({manageLabel})
                  </button>
                )}
              </div>
              <div className="relative group">
                <select
                  value={selectedId}
                  onChange={(e) => {
                    onSelectChange(e.target.value);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className="w-full appearance-none px-6 h-14 bg-surface border-4 border-transparent focus:border-indigo-100 text-text rounded-[var(--radius-inner)] text-xs font-black uppercase tracking-widest outline-none transition-all cursor-pointer"
                >
                  {options.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sort / Shuffle Controls */}
            <div className="grid grid-cols-2 gap-4 shrink-0">
              <button
                onClick={handleSort}
                className="flex items-center justify-center gap-2 py-4 bg-surface border-2 border-border text-slate-400 rounded-[var(--radius-inner)] font-black text-[10px] uppercase tracking-widest hover:border-indigo-100 hover:text-indigo-600 transition-all active:scale-95"
              >
                <SortAsc size={14} />
                {sortLabel}
              </button>
              <button
                onClick={handleShuffle}
                className="flex items-center justify-center gap-2 py-4 bg-surface border-2 border-border text-slate-400 rounded-[var(--radius-inner)] font-black text-[10px] uppercase tracking-widest hover:border-indigo-100 hover:text-indigo-600 transition-all active:scale-95"
              >
                <Shuffle size={14} />
                {shuffleLabel}
              </button>
            </div>

            {/* Items Textarea */}
            <div className="space-y-3 flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between ml-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  {itemsLabel}
                </label>
                <span className="bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-tighter">
                  {items.length}
                </span>
              </div>
              <textarea
                value={localText}
                onChange={handleTextareaChange}
                placeholder={placeholder}
                className={`flex-1 w-full p-6 bg-surface border-4 border-transparent focus:border-indigo-100 text-text rounded-[var(--radius-inner)] text-sm font-black outline-none transition-all resize-none custom-scrollbar leading-relaxed min-h-0 ${
                  uppercaseTextarea ? 'uppercase tracking-widest' : ''
                }`}
              />
            </div>

            {children && (
              <div className="pt-6 border-t-4 border-white shrink-0">{children}</div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
