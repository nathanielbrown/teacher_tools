import React, { useRef, useState } from 'react';
import { Pencil, Check, X } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  VENN2_CIRCLES,
  VENN3_CIRCLES,
  VENN_VIEWBOX,
  clampNotePosition,
  getZoneCounts,
} from './templates';
import type { OrganizerBoardData, OrganizerTemplateId, StickyNote } from './types';

interface OrganizerBoardProps {
  template: OrganizerTemplateId;
  board: OrganizerBoardData;
  showLabels: boolean;
  showCounts: boolean;
  isMobile: boolean;
  onUpdateTitle: (index: number, title: string) => void;
  onMoveNote: (noteId: string, x: number, y: number, bringToFront?: boolean) => void;
  onEditNote: (noteId: string, text: string) => void;
  onDeleteNote: (noteId: string) => void;
}

interface DragState {
  noteId: string;
  offsetX: number;
  offsetY: number;
}

const TitleInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}> = ({ value, onChange, ariaLabel, className = '' }) => (
  <input
    type="text"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    aria-label={ariaLabel}
    maxLength={32}
    className={`bg-surface/95 border-2 border-border focus:border-primary rounded-xl px-3 py-1 text-center font-black text-base sm:text-xs text-text outline-none transition-colors ${className}`}
  />
);

export const OrganizerBoard: React.FC<OrganizerBoardProps> = ({
  template,
  board,
  showLabels,
  showCounts,
  isMobile,
  onUpdateTitle,
  onMoveNote,
  onEditNote,
  onDeleteNote,
}) => {
  const intl = useIntl();
  const boardRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const isVenn = template === 'venn2' || template === 'venn3';
  const zoneCounts = showCounts ? getZoneCounts(template, board) : [];

  const getRelativePercent = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    };
  };

  const handleNotePointerDown = (e: React.PointerEvent<HTMLDivElement>, note: StickyNote) => {
    if (editingNoteId === note.id) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input')) return;

    const pt = getRelativePercent(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onMoveNote(note.id, note.x, note.y, true);
    setDragState({
      noteId: note.id,
      offsetX: pt ? note.x - pt.x : 0,
      offsetY: pt ? note.y - pt.y : 0,
    });
  };

  const handleNotePointerMove = (e: React.PointerEvent<HTMLDivElement>, noteId: string) => {
    if (!dragState || dragState.noteId !== noteId) return;
    const pt = getRelativePercent(e.clientX, e.clientY);
    if (!pt) return;
    const clamped = clampNotePosition(pt.x + dragState.offsetX, pt.y + dragState.offsetY);
    onMoveNote(noteId, clamped.x, clamped.y);
  };

  const handleNotePointerEnd = (e: React.PointerEvent<HTMLDivElement>, noteId: string) => {
    if (!dragState || dragState.noteId !== noteId) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setDragState(null);
  };

  const startEditing = (note: StickyNote) => {
    setEditingNoteId(note.id);
    setEditDraft(note.text);
  };

  const commitEdit = (noteId: string) => {
    const trimmed = editDraft.trim();
    if (trimmed) {
      onEditNote(noteId, trimmed);
    }
    setEditingNoteId(null);
  };

  const boardContainerClass = isVenn
    ? isMobile
      ? 'relative w-full aspect-[4/3] max-h-full rounded-2xl border-2 border-border bg-surface-muted/40 overflow-hidden select-none'
      : 'relative h-full max-w-full aspect-[4/3] rounded-2xl border-2 border-border bg-surface-muted/40 overflow-hidden select-none'
    : 'relative w-full h-full min-h-[260px] rounded-2xl border-2 border-border bg-surface-muted/40 overflow-hidden select-none';

  return (
    <div className="flex-1 flex flex-col gap-2 min-h-0 w-full">
      <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
        <div ref={boardRef} className={boardContainerClass} data-testid="organizer-board">
          {/* Template Diagram Layer */}
          {template === 'venn2' && (
            <svg
              viewBox={`0 0 ${VENN_VIEWBOX.width} ${VENN_VIEWBOX.height}`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx={VENN2_CIRCLES[0].cx}
                cy={VENN2_CIRCLES[0].cy}
                r={VENN2_CIRCLES[0].r}
                fill="#6366f1"
                fillOpacity={0.12}
                stroke="#6366f1"
                strokeWidth={3.5}
              />
              <circle
                cx={VENN2_CIRCLES[1].cx}
                cy={VENN2_CIRCLES[1].cy}
                r={VENN2_CIRCLES[1].r}
                fill="#10b981"
                fillOpacity={0.12}
                stroke="#10b981"
                strokeWidth={3.5}
              />
            </svg>
          )}

          {template === 'venn3' && (
            <svg
              viewBox={`0 0 ${VENN_VIEWBOX.width} ${VENN_VIEWBOX.height}`}
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx={VENN3_CIRCLES[0].cx}
                cy={VENN3_CIRCLES[0].cy}
                r={VENN3_CIRCLES[0].r}
                fill="#6366f1"
                fillOpacity={0.12}
                stroke="#6366f1"
                strokeWidth={3.5}
              />
              <circle
                cx={VENN3_CIRCLES[1].cx}
                cy={VENN3_CIRCLES[1].cy}
                r={VENN3_CIRCLES[1].r}
                fill="#10b981"
                fillOpacity={0.12}
                stroke="#10b981"
                strokeWidth={3.5}
              />
              <circle
                cx={VENN3_CIRCLES[2].cx}
                cy={VENN3_CIRCLES[2].cy}
                r={VENN3_CIRCLES[2].r}
                fill="#f59e0b"
                fillOpacity={0.12}
                stroke="#f59e0b"
                strokeWidth={3.5}
              />
            </svg>
          )}

          {template === 'tchart' && (
            <svg
              viewBox="0 0 1000 600"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <line x1="500" y1="18" x2="500" y2="582" className="stroke-border" strokeWidth={4} />
              <line x1="20" y1="88" x2="980" y2="88" className="stroke-border" strokeWidth={4} />
            </svg>
          )}

          {template === 'kwl' && (
            <svg
              viewBox="0 0 1000 600"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <line x1="333.3" y1="18" x2="333.3" y2="582" className="stroke-border" strokeWidth={4} />
              <line x1="666.6" y1="18" x2="666.6" y2="582" className="stroke-border" strokeWidth={4} />
              <line x1="20" y1="88" x2="980" y2="88" className="stroke-border" strokeWidth={4} />
            </svg>
          )}

          {template === 'mindmap' && (
            <svg
              viewBox="0 0 1000 600"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              {board.notes.map((note) => (
                <line
                  key={`branch-${note.id}`}
                  x1="500"
                  y1="300"
                  x2={note.x * 10}
                  y2={note.y * 6}
                  stroke={note.color}
                  strokeOpacity={0.55}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                />
              ))}
            </svg>
          )}

          {/* Editable Zone Titles */}
          {showLabels && template === 'venn2' && (
            <>
              <div className="absolute top-3 left-[25%] -translate-x-1/2 z-10 w-[34%] max-w-[180px]">
                <TitleInput
                  value={board.titles[0] ?? ''}
                  onChange={(val) => onUpdateTitle(0, val)}
                  ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                  className="w-full"
                />
              </div>
              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
                <span className="px-2.5 py-1 rounded-full bg-surface border border-border text-[10px] font-black uppercase tracking-wider text-text/70">
                  <FormattedMessage id="graphicorganizer.venn.both" defaultMessage="Both" />
                </span>
              </div>
              <div className="absolute top-3 left-[75%] -translate-x-1/2 z-10 w-[34%] max-w-[180px]">
                <TitleInput
                  value={board.titles[1] ?? ''}
                  onChange={(val) => onUpdateTitle(1, val)}
                  ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                  className="w-full"
                />
              </div>
            </>
          )}

          {showLabels && template === 'venn3' && (
            <>
              <div className="absolute top-2.5 left-[24%] -translate-x-1/2 z-10 w-[30%] max-w-[160px]">
                <TitleInput
                  value={board.titles[0] ?? ''}
                  onChange={(val) => onUpdateTitle(0, val)}
                  ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                  className="w-full"
                />
              </div>
              <div className="absolute top-2.5 left-[76%] -translate-x-1/2 z-10 w-[30%] max-w-[160px]">
                <TitleInput
                  value={board.titles[1] ?? ''}
                  onChange={(val) => onUpdateTitle(1, val)}
                  ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                  className="w-full"
                />
              </div>
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 w-[32%] max-w-[170px]">
                <TitleInput
                  value={board.titles[2] ?? ''}
                  onChange={(val) => onUpdateTitle(2, val)}
                  ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                  className="w-full"
                />
              </div>
            </>
          )}

          {showLabels && template === 'tchart' && (
            <>
              <div className="absolute top-3 left-[25%] -translate-x-1/2 z-10 w-[40%] max-w-[240px]">
                <TitleInput
                  value={board.titles[0] ?? ''}
                  onChange={(val) => onUpdateTitle(0, val)}
                  ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                  className="w-full"
                />
              </div>
              <div className="absolute top-3 left-[75%] -translate-x-1/2 z-10 w-[40%] max-w-[240px]">
                <TitleInput
                  value={board.titles[1] ?? ''}
                  onChange={(val) => onUpdateTitle(1, val)}
                  ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                  className="w-full"
                />
              </div>
            </>
          )}

          {showLabels && template === 'kwl' && (
            <>
              {[16.66, 50, 83.33].map((leftPct, idx) => (
                <div
                  key={idx}
                  style={{ left: `${leftPct}%` }}
                  className="absolute top-3 -translate-x-1/2 z-10 w-[28%] max-w-[190px]"
                >
                  <TitleInput
                    value={board.titles[idx] ?? ''}
                    onChange={(val) => onUpdateTitle(idx, val)}
                    ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                    className="w-full"
                  />
                </div>
              ))}
            </>
          )}

          {showLabels && template === 'mindmap' && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-44 sm:w-52">
              <TitleInput
                value={board.titles[0] ?? ''}
                onChange={(val) => onUpdateTitle(0, val)}
                ariaLabel={intl.formatMessage({ id: 'graphicorganizer.zone.label', defaultMessage: 'Group label' })}
                className="w-full py-2.5 border-primary rounded-2xl text-sm sm:text-base"
              />
            </div>
          )}

          {/* Empty State Hint */}
          {board.notes.length === 0 && (
            <div className="absolute inset-x-0 bottom-4 flex justify-center pointer-events-none px-4">
              <span className="px-3 py-1.5 rounded-full bg-surface/90 border border-border text-xs font-bold text-text/60">
                <FormattedMessage
                  id="graphicorganizer.empty_hint"
                  defaultMessage="Add a card above, then drag it into place."
                />
              </span>
            </div>
          )}

          {/* Draggable Sticky Notes */}
          {board.notes.map((note) => {
            const isEditing = editingNoteId === note.id;
            const isDragging = dragState?.noteId === note.id;

            return (
              <div
                key={note.id}
                data-testid={`sticky-note-${note.id}`}
                onPointerDown={(e) => handleNotePointerDown(e, note)}
                onPointerMove={(e) => handleNotePointerMove(e, note.id)}
                onPointerUp={(e) => handleNotePointerEnd(e, note.id)}
                onPointerCancel={(e) => handleNotePointerEnd(e, note.id)}
                style={{
                  left: `${note.x}%`,
                  top: `${note.y}%`,
                  transform: 'translate(-50%, -50%)',
                  zIndex: isDragging ? 90 : note.zIndex + 10,
                  borderColor: note.color,
                }}
                className={`absolute min-w-[110px] max-w-[180px] rounded-xl border-2 bg-surface text-text touch-none select-none overflow-hidden ${
                  isDragging ? 'cursor-grabbing scale-[1.03]' : 'cursor-grab'
                }`}
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: note.color }} />
                <div className="px-2.5 py-2 flex items-start gap-1.5">
                  {isEditing ? (
                    <div className="flex items-center gap-1 w-full">
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(note.id);
                          if (e.key === 'Escape') setEditingNoteId(null);
                        }}
                        autoFocus
                        maxLength={60}
                        aria-label={intl.formatMessage({ id: 'graphicorganizer.note.edit', defaultMessage: 'Edit card' })}
                        className="w-full bg-surface-muted border border-border rounded-lg px-1.5 py-0.5 text-xs font-bold text-text outline-none focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={() => commitEdit(note.id)}
                        aria-label={intl.formatMessage({ id: 'graphicorganizer.note.save', defaultMessage: 'Save card' })}
                        className="p-1 rounded-lg bg-primary text-white shrink-0"
                      >
                        <Check size={12} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span
                        onDoubleClick={() => startEditing(note)}
                        className="flex-1 text-xs sm:text-sm font-bold leading-snug break-words"
                      >
                        {note.text}
                      </span>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditing(note);
                          }}
                          aria-label={intl.formatMessage({ id: 'graphicorganizer.note.edit', defaultMessage: 'Edit card' })}
                          className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-md text-text/45 hover:text-primary hover:bg-surface-muted transition-colors"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteNote(note.id);
                          }}
                          aria-label={intl.formatMessage({ id: 'graphicorganizer.note.delete', defaultMessage: 'Delete card' })}
                          className="p-2 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-md text-text/45 hover:text-rose-500 hover:bg-surface-muted transition-colors"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Zone Count Pills */}
      {showCounts && zoneCounts.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2 shrink-0 pt-1">
          {zoneCounts.map((zone) => (
            <div
              key={zone.id}
              className="px-3 py-1 rounded-full bg-surface-muted border border-border text-xs font-bold text-text/80 flex items-center gap-1.5"
            >
              <span>{zone.label}:</span>
              <span className="font-black text-primary tabular-nums">{zone.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
