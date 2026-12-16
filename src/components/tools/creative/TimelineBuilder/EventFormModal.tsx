import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { FormattedMessage, useIntl } from 'react-intl';
import { HISTORICAL_EMOJIS, MONTH_NAMES, TimelineEvent } from './types';
import { validateBulkEvents } from './dateUtils';

export interface EventFormModalProps {
  isOpen: boolean;
  editingEventId: string | null;
  formDateType: TimelineEvent['dateType'];
  formYear: number;
  formMonth: number;
  formDay: number;
  formTime: string;
  formIncludeTime: boolean;
  formText: string;
  formEmoji: string;
  bulkText: string;
  onDateTypeChange: (value: TimelineEvent['dateType']) => void;
  onYearChange: (value: number) => void;
  onMonthChange: (value: number) => void;
  onDayChange: (value: number) => void;
  onTimeChange: (value: string) => void;
  onIncludeTimeChange: (value: boolean) => void;
  onTextChange: (value: string) => void;
  onEmojiChange: (value: string) => void;
  onBulkTextChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  onPlayTick: () => void;
}

/**
 * Dialog supporting both single-event creation/editing and bulk CSV-style event import.
 */
export const EventFormModal: React.FC<EventFormModalProps> = ({
  isOpen,
  editingEventId,
  formDateType,
  formYear,
  formMonth,
  formDay,
  formTime,
  formIncludeTime,
  formText,
  formEmoji,
  bulkText,
  onDateTypeChange,
  onYearChange,
  onMonthChange,
  onDayChange,
  onTimeChange,
  onIncludeTimeChange,
  onTextChange,
  onEmojiChange,
  onBulkTextChange,
  onSubmit,
  onClose,
  onPlayTick,
}) => {
  const intl = useIntl();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const bulkValidation = !editingEventId ? validateBulkEvents(bulkText) : null;

  const handlePaletteEmojiClick = (em: string) => {
    onPlayTick();
    if (editingEventId) {
      onEmojiChange(em);
      return;
    }

    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = textarea.value;
    const newVal = val.substring(0, start) + em + val.substring(end);
    onBulkTextChange(newVal);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + em.length, start + em.length);
    }, 0);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-background w-full max-w-lg rounded-[2.5rem] border-4 border-white flex flex-col overflow-hidden max-h-[90vh]"
          >
            <div className="px-6 py-4 bg-surface flex justify-between items-center border-b-4 border-border">
              <h3 className="text-base font-black uppercase tracking-widest text-text">
                {editingEventId ? (
                  <FormattedMessage id="timeline.edit_event" defaultMessage="Edit Event" />
                ) : (
                  <FormattedMessage id="timeline.add_events" defaultMessage="Add Events" />
                )}
              </h3>
              <button
                onClick={onClose}
                className="p-2 hover:bg-rose-50 text-slate-400 hover:text-rose-500 rounded-xl transition-colors"
                aria-label="Close"
              >
                <X size={16} strokeWidth={3} />
              </button>
            </div>

            <form
              onSubmit={onSubmit}
              className="p-6 overflow-y-auto space-y-4 text-left text-xs text-text font-bold no-scrollbar"
            >
              {editingEventId ? (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Year <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        value={formYear}
                        onChange={(e) => onYearChange(Number(e.target.value))}
                        className="w-full bg-surface border-2 border-border rounded-xl px-3 py-2 focus:border-indigo-400 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Month
                      </label>
                      <select
                        value={formMonth}
                        onChange={(e) => {
                          onMonthChange(Number(e.target.value));
                          if (formDateType === 'year') onDateTypeChange('month');
                        }}
                        className="w-full bg-surface border-2 border-border rounded-xl px-2 py-2 focus:border-indigo-400 focus:outline-none text-[11px]"
                      >
                        <option value="">--</option>
                        {MONTH_NAMES.map((name, i) => (
                          <option key={i + 1} value={i + 1}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                        Day
                      </label>
                      <select
                        value={formDay}
                        onChange={(e) => {
                          onDayChange(Number(e.target.value));
                          if (formDateType === 'year' || formDateType === 'month') {
                            onDateTypeChange('date');
                          }
                        }}
                        className="w-full bg-surface border-2 border-border rounded-xl px-2 py-2 focus:border-indigo-400 focus:outline-none text-[11px]"
                      >
                        <option value="">--</option>
                        {Array.from({ length: 31 }, (_, i) => (
                          <option key={i + 1} value={i + 1}>
                            {i + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formIncludeTime}
                        onChange={(e) => onIncludeTimeChange(e.target.checked)}
                        className="w-4 h-4 rounded border border-slate-300 text-indigo-600 focus:ring-indigo-400 focus:outline-none"
                      />
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                        Include Time
                      </span>
                    </label>

                    {formIncludeTime && (
                      <div className="space-y-1 pl-6">
                        <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 block font-bold">
                          Time
                        </label>
                        <input
                          type="time"
                          value={formTime}
                          onChange={(e) => onTimeChange(e.target.value)}
                          className="bg-surface border-2 border-border rounded-xl px-4 py-2 focus:border-indigo-400 focus:outline-none max-w-[150px] font-bold"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      <FormattedMessage id="timeline.description" defaultMessage="Description" />
                    </label>
                    <textarea
                      value={formText}
                      onChange={(e) => onTextChange(e.target.value)}
                      placeholder={intl.formatMessage({
                        id: 'timeline.placeholder_desc',
                        defaultMessage: 'Explain what happened...',
                      })}
                      rows={5}
                      className="w-full bg-surface border-2 border-border rounded-xl px-4 py-2 focus:border-indigo-400 focus:outline-none resize-none font-bold"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      Events Data
                    </label>
                    <textarea
                      ref={textareaRef}
                      value={bulkText}
                      onChange={(e) => onBulkTextChange(e.target.value)}
                      placeholder={
                        '1666,🔥,The Great Fire of London (With Emoji)\n1969,Moon Landing (Without Emoji)'
                      }
                      rows={9}
                      className="w-full bg-surface border-2 border-border rounded-xl px-4 py-3 focus:border-indigo-400 focus:outline-none font-mono text-[11px] leading-relaxed resize-none"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1 pt-1">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                  {editingEventId ? (
                    <FormattedMessage id="timeline.select_emoji" defaultMessage="Choose Symbol" />
                  ) : (
                    <FormattedMessage
                      id="timeline.emoji_palette"
                      defaultMessage="Emoji Palette"
                    />
                  )}
                </label>
                <div className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1.5 bg-surface p-2 border-2 border-border rounded-xl overflow-x-auto no-scrollbar w-full justify-start items-center">
                  {HISTORICAL_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handlePaletteEmojiClick(em)}
                      className={`w-8 h-8 rounded-lg text-lg flex items-center justify-center border transition-all shrink-0 ${
                        editingEventId && formEmoji === em
                          ? 'bg-indigo-50 border-indigo-600 scale-105'
                          : 'bg-transparent border-transparent hover:border-slate-100 hover:bg-slate-50 active:scale-90'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 space-y-3 shrink-0">
                {!editingEventId && bulkText.trim() && bulkValidation && !bulkValidation.isValid && (
                  <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 text-[10px] font-bold rounded-xl leading-normal">
                    {bulkValidation.error}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-3 rounded-2xl bg-slate-200 hover:bg-slate-300 text-text/80 transition-colors uppercase tracking-wider font-black"
                  >
                    <FormattedMessage id="timeline.close" defaultMessage="Cancel" />
                  </button>
                  <button
                    type="submit"
                    disabled={
                      editingEventId
                        ? !formText.trim()
                        : !bulkText.trim() || !bulkValidation?.isValid
                    }
                    className="flex-1 py-3 rounded-2xl bg-indigo-600 border-4 border-indigo-400 text-white hover:bg-indigo-700 disabled:bg-slate-300 disabled:border-slate-200 disabled:text-slate-400 disabled:opacity-70 transition-all uppercase tracking-wider font-black active:scale-95"
                  >
                    {editingEventId ? (
                      <FormattedMessage id="timeline.save" defaultMessage="Save" />
                    ) : (
                      <FormattedMessage id="timeline.bulk_add" defaultMessage="Bulk Add" />
                    )}
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
