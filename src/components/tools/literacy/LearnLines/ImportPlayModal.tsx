import React, { useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Check, FileText, Upload } from 'lucide-react';
import { ModalDialog } from '@shared';
import { parsePlayScript } from './parser';
import type { SavedPlay } from './types';

interface ImportPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSavePlay: (play: SavedPlay) => void;
}

const SAMPLE_PLACEHOLDER = `Title: The Three Little Pigs

NARRATOR: Once upon a time there were three little pigs.
PIG 1: I will build my house of straw!
WOLF: Little pig, little pig, let me come in!`;

export const ImportPlayModal: React.FC<ImportPlayModalProps> = ({
  isOpen,
  onClose,
  onSavePlay,
}) => {
  const intl = useIntl();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [customTitle, setCustomTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const parsed = useMemo(
    () => parsePlayScript(rawText, { fileName }),
    [rawText, fileName]
  );

  const effectiveTitle = customTitle.trim() || parsed.title || 'Imported Play';

  const handleFile = async (file: File) => {
    const text = await file.text();
    setFileName(file.name);
    setRawText(text);
    const result = parsePlayScript(text, { fileName: file.name });
    setCustomTitle(result.title);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleSave = () => {
    if (parsed.speeches.length === 0) return;

    const newPlay: SavedPlay = {
      id: `custom:${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: effectiveTitle,
      author: parsed.author,
      source: 'custom',
      characters: parsed.characters,
      speechCount: parsed.speeches.length,
      speeches: parsed.speeches,
      createdAt: Date.now(),
    };

    onSavePlay(newPlay);
    setRawText('');
    setFileName(undefined);
    setCustomTitle('');
    onClose();
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={
        <FormattedMessage id="learnlines.import.title" defaultMessage="Import a Play" />
      }
    >
      <div className="space-y-4">
        {/* File Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
            isDragging
              ? 'border-primary bg-primary/5'
              : 'border-border bg-surface-muted'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.fountain,.html,.htm,.md,.json,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-left">
              <div className="w-10 h-10 rounded-xl bg-surface border border-border flex items-center justify-center text-primary shrink-0">
                <Upload size={18} />
              </div>
              <div>
                <p className="text-xs font-black text-text">
                  <FormattedMessage
                    id="learnlines.import.upload.title"
                    defaultMessage="Upload a script file"
                  />
                </p>
                <p className="text-[11px] font-bold text-slate-400">
                  <FormattedMessage
                    id="learnlines.import.upload.formats"
                    defaultMessage="Supports .txt, .fountain, .html, .md, and .json"
                  />
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-surface border-2 border-border text-xs font-black text-text hover:border-primary/40 active:scale-95 transition-all shrink-0"
            >
              {fileName ?? (
                <FormattedMessage
                  id="learnlines.import.choosefile"
                  defaultMessage="Choose File"
                />
              )}
            </button>
          </div>
        </div>

        {/* Paste Area */}
        <div className="space-y-1.5">
          <label
            htmlFor="learnlines-paste-script"
            className="text-[11px] font-black uppercase tracking-wider text-slate-400 block"
          >
            <FormattedMessage
              id="learnlines.import.paste.label"
              defaultMessage="Or paste your script here"
            />
          </label>
          <textarea
            id="learnlines-paste-script"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={6}
            placeholder={SAMPLE_PLACEHOLDER}
            className="w-full rounded-2xl bg-surface-muted border-2 border-border p-3 text-base sm:text-xs font-mono text-text outline-none focus:border-primary resize-y"
          />
        </div>

        {/* Play Title */}
        <div className="space-y-1.5">
          <label
            htmlFor="learnlines-play-title"
            className="text-[11px] font-black uppercase tracking-wider text-slate-400 block"
          >
            <FormattedMessage id="learnlines.import.name.label" defaultMessage="Play Title" />
          </label>
          <input
            id="learnlines-play-title"
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder={parsed.title || intl.formatMessage({ id: 'learnlines.import.name.placeholder', defaultMessage: 'Enter play title' })}
            className="w-full rounded-xl bg-surface-muted border-2 border-border px-3 py-2 text-base sm:text-sm font-bold text-text outline-none focus:border-primary"
          />
        </div>

        {/* Live Preview */}
        {rawText.trim().length > 0 && (
          <div className="rounded-2xl bg-surface-muted border-2 border-border p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FileText size={13} />
                <FormattedMessage
                  id="learnlines.import.preview"
                  defaultMessage="Detected: {lines} lines · {roles} roles"
                  values={{
                    lines: parsed.speeches.length,
                    roles: parsed.characters.length,
                  }}
                />
              </span>
              <span className="px-2 py-0.5 rounded-md bg-surface border border-border text-[10px] font-black uppercase text-slate-400">
                {parsed.formatDetected}
              </span>
            </div>

            {parsed.characters.length > 0 ? (
              <>
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {parsed.characters.slice(0, 12).map((c) => (
                    <span
                      key={c.name}
                      className="px-2 py-0.5 rounded-lg bg-surface border border-border text-[11px] font-bold text-text"
                    >
                      {c.name} ({c.lineCount})
                    </span>
                  ))}
                  {parsed.characters.length > 12 && (
                    <span className="px-2 py-0.5 text-[11px] font-bold text-slate-400">
                      +{parsed.characters.length - 12}
                    </span>
                  )}
                </div>

                <div className="space-y-1 pt-1 border-t border-border">
                  {parsed.speeches.slice(0, 3).map((s) => (
                    <p key={s.id} className="text-xs text-slate-500 truncate">
                      <strong className="text-text">{s.speaker}:</strong> {s.text}
                    </p>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs font-bold text-caution">
                <FormattedMessage
                  id="learnlines.import.nolines"
                  defaultMessage="No lines found yet. Try lines like NAME: Hello!"
                />
              </p>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-surface-muted border-2 border-border text-xs font-black uppercase tracking-wider text-slate-500 hover:text-text transition-colors"
          >
            <FormattedMessage id="learnlines.cancel" defaultMessage="Cancel" />
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={parsed.speeches.length === 0}
            className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-40"
          >
            <Check size={15} />
            <FormattedMessage id="learnlines.import.save" defaultMessage="Save Play" />
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
