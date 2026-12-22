import React, { useMemo, useRef } from 'react';
import { Upload, Download, Wand2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { HISTORICAL_EMOJIS } from './types';
import { parseTimelineCsv, ParsedCsvLine } from './csvUtils';

interface CsvEditorViewProps {
  csvText: string;
  onCsvChange: (nextText: string) => void;
  onImportFile: (fileText: string) => void;
  onExportCsv: () => void;
  onFormatCsv: () => void;
  onPlayTick: () => void;
}

const renderHighlightedLine = (line: ParsedCsvLine) => {
  if (line.status === 'empty') {
    return <span>{'\u00A0'}</span>;
  }

  if (line.status === 'header') {
    return <span className="text-text/45 font-bold">{line.raw}</span>;
  }

  if (line.status === 'valid') {
    return <span className="text-text">{line.raw}</span>;
  }

  const start = line.errorStart ?? 0;
  const end = line.errorEnd ?? line.raw.length;
  const before = line.raw.slice(0, start);
  const bad = line.raw.slice(start, end) || line.raw;
  const after = line.raw.slice(end);

  return (
    <span className="bg-rose-500/15 rounded-sm">
      {before && <span className="text-rose-700/80 dark:text-rose-300/80">{before}</span>}
      <span className="bg-rose-500/30 text-rose-600 dark:text-rose-300 underline decoration-wavy decoration-rose-500 rounded-sm">
        {bad}
      </span>
      {after && <span className="text-rose-700/80 dark:text-rose-300/80">{after}</span>}
    </span>
  );
};

/**
 * Live line-by-line CSV editor. Unrecognized or invalid text is highlighted red and ignored
 * without breaking valid events on other lines.
 */
export const CsvEditorView: React.FC<CsvEditorViewProps> = ({
  csvText,
  onCsvChange,
  onImportFile,
  onExportCsv,
  onFormatCsv,
  onPlayTick,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => parseTimelineCsv(csvText), [csvText]);
  const errorLines = useMemo(
    () => parsed.lines.filter((l) => l.status === 'error'),
    [parsed.lines]
  );

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (backdropRef.current) {
      backdropRef.current.scrollTop = ta.scrollTop;
      backdropRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    onPlayTick();
    const ta = textareaRef.current;
    if (!ta) {
      onCsvChange(`${csvText}${csvText.endsWith('\n') || !csvText ? '' : '\n'}${emoji}`);
      return;
    }
    const start = ta.selectionStart ?? csvText.length;
    const end = ta.selectionEnd ?? csvText.length;
    const next = `${csvText.slice(0, start)}${emoji}${csvText.slice(end)}`;
    onCsvChange(next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + emoji.length;
      ta.setSelectionRange(pos, pos);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportFile(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex-1 w-full flex flex-col gap-3 min-h-0 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border-2 border-border rounded-2xl px-3 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-black uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-1 rounded-xl font-mono">
            date, end_date, emoji, color, description
          </span>
          <span className="text-text/60 font-bold hidden sm:inline">
            <FormattedMessage
              id="timeline.csv.hint"
              defaultMessage="Or simply: date, description"
            />
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              onPlayTick();
              fileInputRef.current?.click();
            }}
            className="px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-text/80 hover:text-primary hover:border-primary/40 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Upload size={13} />
            <FormattedMessage id="timeline.csv.import" defaultMessage="Import CSV" />
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            disabled={parsed.validEvents.length === 0}
            className="px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-text/80 hover:text-primary hover:border-primary/40 disabled:opacity-40 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Download size={13} />
            <FormattedMessage id="timeline.export_csv" defaultMessage="Export CSV" />
          </button>
          <button
            type="button"
            onClick={onFormatCsv}
            disabled={parsed.validEvents.length === 0}
            className="px-3 py-1.5 rounded-xl bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-white disabled:opacity-40 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Wand2 size={13} />
            <FormattedMessage id="timeline.csv.format" defaultMessage="Clean Up" />
          </button>
        </div>
      </div>

      {/* Quick Emoji Strip */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar bg-surface border border-border rounded-2xl px-2.5 py-1.5 shrink-0">
        <span className="text-[10px] font-black uppercase tracking-wider text-text/50 shrink-0 pr-1.5">
          <FormattedMessage id="timeline.emoji_palette" defaultMessage="Emojis" />:
        </span>
        {HISTORICAL_EMOJIS.slice(0, 20).map((em) => (
          <button
            key={em}
            type="button"
            onClick={() => handleInsertEmoji(em)}
            className="w-7 h-7 rounded-lg hover:bg-surface-muted flex items-center justify-center text-base shrink-0 active:scale-90 transition-transform"
            aria-label={`Insert ${em}`}
          >
            {em}
          </button>
        ))}
      </div>

      {/* Highlighted CSV Editor */}
      <div className="flex-1 min-h-[220px] bg-surface border-2 border-border rounded-2xl overflow-hidden flex">
        {/* Line number gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-10 sm:w-12 bg-surface-muted border-r border-border py-3 pr-2 text-right font-mono text-xs leading-6 select-none overflow-hidden shrink-0"
        >
          {parsed.lines.map((line) => (
            <div
              key={line.lineNumber}
              className={
                line.status === 'error'
                  ? 'text-rose-600 dark:text-rose-400 font-black bg-rose-500/15 px-1 rounded-l'
                  : 'text-text/40'
              }
            >
              {line.lineNumber}
            </div>
          ))}
        </div>

        {/* Layered highlight backdrop + transparent textarea */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <div
            ref={backdropRef}
            aria-hidden="true"
            className="absolute inset-0 p-3 font-mono text-xs leading-6 whitespace-pre-wrap break-words overflow-y-scroll no-scrollbar pointer-events-none select-none"
          >
            {parsed.lines.map((line) => (
              <div key={line.lineNumber}>{renderHighlightedLine(line)}</div>
            ))}
          </div>

          <textarea
            ref={textareaRef}
            value={csvText}
            onChange={(e) => onCsvChange(e.target.value)}
            onScroll={syncScroll}
            spellCheck={false}
            aria-label="Timeline CSV data"
            placeholder={'date,end_date,emoji,color,description\n1969-07-20,,🚀,indigo,First Moon Landing'}
            className="absolute inset-0 w-full h-full p-3 font-mono text-xs leading-6 whitespace-pre-wrap break-words overflow-y-scroll no-scrollbar resize-none bg-transparent text-transparent caret-text focus:outline-none selection:bg-primary/25"
          />
        </div>
      </div>

      {/* Live Status & Ignored Line Details */}
      <div className="bg-surface border border-border rounded-2xl px-3.5 py-2.5 shrink-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 size={14} />
              <FormattedMessage
                id="timeline.csv.valid_count"
                defaultMessage="{count} valid events"
                values={{ count: parsed.validEvents.length }}
              />
            </span>

            {parsed.errorCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                <AlertCircle size={14} />
                <FormattedMessage
                  id="timeline.csv.error_count"
                  defaultMessage="{count} ignored"
                  values={{ count: parsed.errorCount }}
                />
              </span>
            )}
          </div>
          <span className="text-[11px] text-text/50">
            <FormattedMessage
              id="timeline.csv.colors_hint"
              defaultMessage="Colors: indigo, emerald, amber, rose, sky, violet"
            />
          </span>
        </div>

        {errorLines.length > 0 && (
          <div className="max-h-20 overflow-y-auto custom-scrollbar space-y-1 border-t border-border pt-1.5">
            {errorLines.map((err) => (
              <p
                key={err.lineNumber}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 leading-snug"
              >
                {err.errorMessage}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
