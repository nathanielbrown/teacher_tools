import React, { useState } from 'react';
import { ListOrdered, Download, Trash2, TimerReset, X } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { useIntl } from 'react-intl';
import { PaginationBar } from './Controls';

export interface DefaultHistoryItem {
  id?: string | number;
  title?: React.ReactNode;
  content?: React.ReactNode;
  subtitle?: React.ReactNode;
  subContent?: React.ReactNode;
}

interface HistoryPanelProps<T = DefaultHistoryItem> {
  title?: React.ReactNode;
  items?: T[];
  onClear?: () => void;
  onDownload?: () => void;
  renderItem?: (item: T, index: number) => React.ReactNode;
  emptyMessage?: React.ReactNode;
  itemsPerPage?: number;
  badgeValue?: string | number;
  icon?: React.ElementType;
  listClassName?: string;
  className?: string;
  onClose?: () => void;
  reservePaginationSpace?: boolean;
  children?: React.ReactNode;
}

/**
 * Reusable history sidebar component with pagination, download, and clear actions.
 */
export const HistoryPanel = <T = DefaultHistoryItem,>({
  title = 'History',
  items = [],
  onClear,
  onDownload,
  renderItem,
  emptyMessage = 'No Data',
  itemsPerPage = 7,
  badgeValue,
  icon: Icon = ListOrdered,
  listClassName = 'space-y-2',
  className = '',
  onClose,
  reservePaginationSpace = false,
  children,
}: HistoryPanelProps<T>) => {
  const intl = useIntl();
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.ceil(items.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const displayItems = items.slice(
    (safeCurrentPage - 1) * itemsPerPage,
    safeCurrentPage * itemsPerPage
  );

  const defaultRenderItem = (item: T, index: number) => {
    const entry = item as DefaultHistoryItem;
    return (
      <div
        key={entry.id || index}
        className="p-4 bg-surface rounded-2xl border-2 border-border flex flex-col gap-1"
      >
        <span className="text-base sm:text-sm font-black text-text uppercase tracking-tight">
          {entry.title || entry.content}
        </span>
        {(entry.subtitle || entry.subContent) && (
          <span className="text-xs sm:text-[10px] font-black text-slate-400 tabular-nums">
            {entry.subtitle || entry.subContent}
          </span>
        )}
      </div>
    );
  };

  const finalRenderItem = renderItem || defaultRenderItem;

  return (
    <div
      className={`glass-card rounded-main border-card border-white flex-1 flex flex-col overflow-hidden italic ${className}`}
    >
      <div className="bg-slate-100/70 px-8 py-6 flex justify-between items-center shrink-0 border-b-card border-white">
        <div className="flex items-center gap-2">
          {onClose && (
            <button
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center p-2 rounded-xl hover:bg-slate-50 text-slate-400 lg:hidden mr-1"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          )}
          <Icon size={16} className="text-indigo-400" />
          <h4 className="text-sm sm:text-xs font-black uppercase tracking-[0.2em] text-text mb-0 leading-none">
            {title}
          </h4>
        </div>
        <div className="flex items-center gap-2">
          {onDownload && (
            <button
              onClick={onDownload}
              disabled={items.length === 0}
              className="tool-history-button"
              title={intl.formatMessage({ id: 'shared.history.download', defaultMessage: 'Download' })}
            >
              <Download size={14} />
            </button>
          )}
          {onClear && (
            <button
              onClick={onClear}
              disabled={items.length === 0}
              className="tool-history-button-danger"
              title={intl.formatMessage({ id: 'shared.history.clear', defaultMessage: 'Clear All' })}
            >
              <Trash2 size={14} />
            </button>
          )}
          {(badgeValue !== undefined || items.length > 0) && (
            <div className="tool-history-badge ml-1">{badgeValue ?? items.length}</div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar no-scrollbar italic flex flex-col">
        {children}
        <div className="flex-1">
          <AnimatePresence initial={false} mode="popLayout">
            {items.length === 0 ? (
              <div className="h-full min-h-[80px] lg:min-h-full flex flex-col items-center justify-center py-4 lg:py-8 bg-slate-50/50 border-2 border-border border-dashed rounded-card">
                <TimerReset size={24} strokeWidth={1} className="mb-2 lg:mb-3 text-slate-200 lg:w-8 lg:h-8" />
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-300 text-center px-4 leading-relaxed">
                  {emptyMessage}
                </div>
              </div>
            ) : (
              <div className={listClassName}>
                {displayItems.map((item, index) =>
                  finalRenderItem(item, (safeCurrentPage - 1) * itemsPerPage + index)
                )}
              </div>
            )}
          </AnimatePresence>
        </div>

        <PaginationBar
          currentPage={safeCurrentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          reserveSpace={reservePaginationSpace}
          className="mt-4 pt-4 border-t border-border"
        />
      </div>
    </div>
  );
};
