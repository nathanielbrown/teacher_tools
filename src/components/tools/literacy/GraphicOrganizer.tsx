import React, { useCallback, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Download, Plus, Sparkles, Trash2 } from 'lucide-react';
import { HelpSteps, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV } from '@utils';
import { OrganizerBoard } from './GraphicOrganizer/OrganizerBoard';
import {
  NOTE_COLORS,
  TEMPLATE_ORDER,
  buildExportRows,
  createDefaultBoard,
  createDefaultState,
  createPresetBoard,
  getNextNotePosition,
} from './GraphicOrganizer/templates';
import type { OrganizerState, OrganizerTemplateId } from './GraphicOrganizer/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="graphicorganizer.help.title"
    titleDefault="How to Use Graphic Organizer"
    steps={[
      {
        id: 'graphicorganizer.help.step1',
        defaultMessage: 'Pick a layout like <b>Venn</b>, <b>T-Chart</b>, <b>KWL</b>, or <b>Mind Map</b>.',
      },
      {
        id: 'graphicorganizer.help.step2',
        defaultMessage: 'Type an idea, pick a color, and click <b>Add</b>.',
      },
      {
        id: 'graphicorganizer.help.step3',
        defaultMessage: '<b>Drag</b> cards into any group and tap any heading to rename it.',
      },
      {
        id: 'graphicorganizer.help.step4',
        defaultMessage: 'Open <b>Settings</b> for starter examples or to export a CSV list.',
      },
    ]}
  />
);

const TEMPLATE_LABELS: Record<OrganizerTemplateId, { id: string; defaultMessage: string }> = {
  venn2: { id: 'graphicorganizer.template.venn2', defaultMessage: '2-Circle Venn' },
  venn3: { id: 'graphicorganizer.template.venn3', defaultMessage: '3-Circle Venn' },
  tchart: { id: 'graphicorganizer.template.tchart', defaultMessage: 'T-Chart' },
  kwl: { id: 'graphicorganizer.template.kwl', defaultMessage: 'KWL Chart' },
  mindmap: { id: 'graphicorganizer.template.mindmap', defaultMessage: 'Mind Map' },
};

export const GraphicOrganizer: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const [state, setState] = useLocalStorage<OrganizerState>(
    'graphic_organizer_state',
    createDefaultState()
  );
  const [noteInput, setNoteInput] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(NOTE_COLORS[0]);

  const activeTemplate = state.template;
  const activeBoard = state.boards[activeTemplate] ?? createDefaultBoard(activeTemplate);

  const handleTemplateChange = useCallback(
    (template: OrganizerTemplateId) => {
      setState((prev) => ({ ...prev, template }));
      audioEngine.playTick(settings.soundTheme);
    },
    [setState, settings.soundTheme]
  );

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;

    setState((prev) => {
      const board = prev.boards[prev.template] ?? createDefaultBoard(prev.template);
      const pos = getNextNotePosition(board.notes, prev.template);
      const maxZ = board.notes.reduce((m, n) => Math.max(m, n.zIndex), 0);
      const newNote = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: trimmed,
        color: selectedColor,
        x: pos.x,
        y: pos.y,
        zIndex: maxZ + 1,
      };
      return {
        ...prev,
        boards: {
          ...prev.boards,
          [prev.template]: {
            ...board,
            notes: [...board.notes, newNote],
          },
        },
      };
    });

    setNoteInput('');
    audioEngine.playTick(settings.soundTheme);
  };

  const handleUpdateTitle = useCallback(
    (index: number, title: string) => {
      setState((prev) => {
        const board = prev.boards[prev.template] ?? createDefaultBoard(prev.template);
        const nextTitles = [...board.titles];
        nextTitles[index] = title;
        return {
          ...prev,
          boards: {
            ...prev.boards,
            [prev.template]: { ...board, titles: nextTitles },
          },
        };
      });
    },
    [setState]
  );

  const handleMoveNote = useCallback(
    (noteId: string, x: number, y: number, bringToFront = false) => {
      setState((prev) => {
        const board = prev.boards[prev.template] ?? createDefaultBoard(prev.template);
        const maxZ = bringToFront
          ? board.notes.reduce((m, n) => Math.max(m, n.zIndex), 0)
          : 0;
        return {
          ...prev,
          boards: {
            ...prev.boards,
            [prev.template]: {
              ...board,
              notes: board.notes.map((n) =>
                n.id === noteId
                  ? { ...n, x, y, zIndex: bringToFront ? maxZ + 1 : n.zIndex }
                  : n
              ),
            },
          },
        };
      });
    },
    [setState]
  );

  const handleEditNote = useCallback(
    (noteId: string, text: string) => {
      setState((prev) => {
        const board = prev.boards[prev.template] ?? createDefaultBoard(prev.template);
        return {
          ...prev,
          boards: {
            ...prev.boards,
            [prev.template]: {
              ...board,
              notes: board.notes.map((n) => (n.id === noteId ? { ...n, text } : n)),
            },
          },
        };
      });
    },
    [setState]
  );

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      setState((prev) => {
        const board = prev.boards[prev.template] ?? createDefaultBoard(prev.template);
        return {
          ...prev,
          boards: {
            ...prev.boards,
            [prev.template]: {
              ...board,
              notes: board.notes.filter((n) => n.id !== noteId),
            },
          },
        };
      });
      audioEngine.playTick(settings.soundTheme);
    },
    [setState, settings.soundTheme]
  );

  const handleClearNotes = useCallback(() => {
    setState((prev) => {
      const board = prev.boards[prev.template] ?? createDefaultBoard(prev.template);
      return {
        ...prev,
        boards: {
          ...prev.boards,
          [prev.template]: { ...board, notes: [] },
        },
      };
    });
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const handleReset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      boards: {
        ...prev.boards,
        [prev.template]: createDefaultBoard(prev.template),
      },
    }));
    setNoteInput('');
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const handleLoadPreset = (preset: 'animals_venn' | 'space_kwl') => {
    const loaded = createPresetBoard(preset);
    setState((prev) => ({
      ...prev,
      template: loaded.template,
      boards: {
        ...prev.boards,
        [loaded.template]: loaded.board,
      },
    }));
    audioEngine.playSuccess(settings.soundTheme);
  };

  const handleExportCsv = () => {
    const rows = buildExportRows(activeTemplate, activeBoard);
    downloadCSV(rows, `graphic-organizer-${activeTemplate}.csv`);
  };

  const hasNotes = activeBoard.notes.length > 0;

  const headerActions = useMemo(
    () =>
      hasNotes ? (
        <button
          type="button"
          onClick={handleClearNotes}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 border-border bg-surface text-text/80 hover:border-rose-300 hover:text-rose-500 transition-all active:scale-95"
        >
          <Trash2 size={14} />
          <FormattedMessage id="graphicorganizer.action.clear" defaultMessage="Clear Cards" />
        </button>
      ) : null,
    [hasNotes, handleClearNotes]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'graphicorganizer.settings.title', defaultMessage: 'Settings' })}
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="graphicorganizer.settings.layout" defaultMessage="Layout" />
            </span>
            <div className="grid grid-cols-1 gap-2">
              {TEMPLATE_ORDER.map((tpl) => {
                const active = activeTemplate === tpl;
                return (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => handleTemplateChange(tpl)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-left text-xs font-black uppercase tracking-wider transition-all ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text/80 border-border hover:border-primary/40'
                    }`}
                  >
                    <FormattedMessage {...TEMPLATE_LABELS[tpl]} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <SettingsToggle
              label={
                <FormattedMessage
                  id="graphicorganizer.settings.show_labels"
                  defaultMessage="Group Labels"
                />
              }
              isOn={state.showLabels}
              onToggle={() =>
                setState((prev) => ({ ...prev, showLabels: !prev.showLabels }))
              }
            />
            <SettingsToggle
              label={
                <FormattedMessage
                  id="graphicorganizer.settings.show_counts"
                  defaultMessage="Card Counts"
                />
              }
              isOn={state.showCounts}
              onToggle={() =>
                setState((prev) => ({ ...prev, showCounts: !prev.showCounts }))
              }
            />
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage
                id="graphicorganizer.settings.examples"
                defaultMessage="Starter Examples"
              />
            </span>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleLoadPreset('animals_venn')}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-border bg-surface text-xs font-bold text-text hover:border-primary/40 transition-all"
              >
                <Sparkles size={14} className="text-primary shrink-0" />
                <FormattedMessage
                  id="graphicorganizer.preset.animals"
                  defaultMessage="Animals Venn"
                />
              </button>
              <button
                type="button"
                onClick={() => handleLoadPreset('space_kwl')}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-border bg-surface text-xs font-bold text-text hover:border-primary/40 transition-all"
              >
                <Sparkles size={14} className="text-primary shrink-0" />
                <FormattedMessage
                  id="graphicorganizer.preset.space"
                  defaultMessage="Space KWL"
                />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!hasNotes}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 disabled:opacity-40 transition-all"
          >
            <Download size={15} />
            <FormattedMessage id="graphicorganizer.action.export" defaultMessage="Export CSV" />
          </button>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1140}
        padding={isMobile ? 12 : 24}
        className="p-3 sm:p-5 bg-surface text-text border-border"
      >
        <div className="w-full h-full flex flex-col gap-3 min-h-0">
          {/* Top Bar: Template Tabs + Add Idea Form */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {TEMPLATE_ORDER.map((tpl) => {
                const active = activeTemplate === tpl;
                return (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => handleTemplateChange(tpl)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all border-2 ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text/75 border-border hover:border-primary/40'
                    }`}
                  >
                    <FormattedMessage {...TEMPLATE_LABELS[tpl]} />
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleAddNote} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                maxLength={60}
                placeholder={intl.formatMessage({
                  id: 'graphicorganizer.input.placeholder',
                  defaultMessage: 'Add idea...',
                })}
                aria-label={intl.formatMessage({
                  id: 'graphicorganizer.input.placeholder',
                  defaultMessage: 'Add idea...',
                })}
                className="flex-1 min-w-[140px] sm:w-52 px-3 py-2 rounded-xl bg-surface-muted border-2 border-border focus:border-primary text-sm font-bold text-text outline-none"
              />
              <div className="flex items-center gap-1">
                {NOTE_COLORS.map((color) => {
                  const isSelected = selectedColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      aria-label={`Color ${color}`}
                      style={{ backgroundColor: color }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        isSelected ? 'border-text scale-110' : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
              <button
                type="submit"
                disabled={!noteInput.trim()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-black uppercase tracking-wider disabled:opacity-40 transition-all active:scale-95"
              >
                <Plus size={15} />
                <FormattedMessage id="graphicorganizer.action.add" defaultMessage="Add" />
              </button>
            </form>
          </div>

          <OrganizerBoard
            template={activeTemplate}
            board={activeBoard}
            showLabels={state.showLabels}
            showCounts={state.showCounts}
            isMobile={isMobile}
            onUpdateTitle={handleUpdateTitle}
            onMoveNote={handleMoveNote}
            onEditNote={handleEditNote}
            onDeleteNote={handleDeleteNote}
          />
        </div>
      </ToolPanel>
    </div>
  );
};
