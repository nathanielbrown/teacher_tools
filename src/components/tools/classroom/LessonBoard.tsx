import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  CheckSquare,
  Clock,
  Eye,
  PenTool,
  Plus,
  Square,
  X,
} from 'lucide-react';
import { HelpSteps, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import {
  BOARD_ACCENTS,
  BOARD_TEMPLATE_ORDER,
  createDefaultLessonBoardState,
  createTemplateContent,
  getBoardScaleClasses,
} from './LessonBoard/templates';
import type {
  BoardFontScale,
  BoardTemplateId,
  ChecklistItem,
  LessonBoardContent,
  LessonBoardState,
} from './LessonBoard/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="lessonboard.help.title"
    titleDefault="How to Use Lesson Board"
    steps={[
      {
        id: 'lessonboard.help.step1',
        defaultMessage: 'Pick a layout like <b>WALT / WILF</b>, <b>Morning</b>, <b>Must Do</b>, or <b>Now & Next</b>.',
      },
      {
        id: 'lessonboard.help.step2',
        defaultMessage: 'Click any heading, message, or checklist step to type your own instructions.',
      },
      {
        id: 'lessonboard.help.step3',
        defaultMessage: 'Tap checkboxes to tick off steps live with your class.',
      },
      {
        id: 'lessonboard.help.step4',
        defaultMessage: 'Click <b>Present</b> in the top bar for a clean display mode.',
      },
    ]}
  />
);

const TEMPLATE_LABELS: Record<BoardTemplateId, { id: string; defaultMessage: string }> = {
  walt: { id: 'lessonboard.template.walt', defaultMessage: 'WALT / WILF' },
  morning: { id: 'lessonboard.template.morning', defaultMessage: 'Morning' },
  checklist: { id: 'lessonboard.template.checklist', defaultMessage: 'Must Do' },
  banner: { id: 'lessonboard.template.banner', defaultMessage: 'Big Message' },
  now_next: { id: 'lessonboard.template.now_next', defaultMessage: 'Now & Next' },
};

const SCALE_LABELS: Record<BoardFontScale, { id: string; defaultMessage: string }> = {
  normal: { id: 'lessonboard.scale.normal', defaultMessage: 'Normal' },
  large: { id: 'lessonboard.scale.large', defaultMessage: 'Large' },
  huge: { id: 'lessonboard.scale.huge', defaultMessage: 'Huge' },
};

const formatClockTime = (): string => {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
};

export const LessonBoard: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const [state, setState] = useLocalStorage<LessonBoardState>(
    'lesson_board_state',
    createDefaultLessonBoardState()
  );
  const [clockText, setClockText] = useState(formatClockTime);
  const [newKeyword, setNewKeyword] = useState('');

  useEffect(() => {
    if (!state.showClock) return;
    setClockText(formatClockTime());
    const id = window.setInterval(() => setClockText(formatClockTime()), 15000);
    return () => window.clearInterval(id);
  }, [state.showClock]);

  const activeTemplate = state.template;
  const activeBoard =
    state.boards[activeTemplate] ?? createTemplateContent(activeTemplate);
  const scale = getBoardScaleClasses(state.fontScale);

  const updateBoard = useCallback(
    (updater: (board: LessonBoardContent) => LessonBoardContent) => {
      setState((prev) => {
        const current =
          prev.boards[prev.template] ?? createTemplateContent(prev.template);
        return {
          ...prev,
          boards: {
            ...prev.boards,
            [prev.template]: updater(current),
          },
        };
      });
    },
    [setState]
  );

  const handleReset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      presentMode: false,
      boards: {
        ...prev.boards,
        [prev.template]: createTemplateContent(prev.template),
      },
    }));
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const handleTogglePresent = useCallback(() => {
    setState((prev) => ({ ...prev, presentMode: !prev.presentMode }));
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const headerActions = useMemo(
    () => (
      <button
        type="button"
        onClick={handleTogglePresent}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest border-2 transition-all active:scale-95 ${
          state.presentMode
            ? 'bg-primary text-white border-primary'
            : 'bg-surface text-text/80 border-border hover:border-primary/40'
        }`}
      >
        {state.presentMode ? <PenTool size={14} /> : <Eye size={14} />}
        {state.presentMode ? (
          <FormattedMessage id="lessonboard.action.edit" defaultMessage="Edit" />
        ) : (
          <FormattedMessage id="lessonboard.action.present" defaultMessage="Present" />
        )}
      </button>
    ),
    [state.presentMode, handleTogglePresent]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  const toggleChecklistItem = (
    listKey: 'items' | 'secondaryItems',
    itemId: string
  ) => {
    updateBoard((board) => ({
      ...board,
      [listKey]: board[listKey].map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item
      ),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const updateChecklistText = (
    listKey: 'items' | 'secondaryItems',
    itemId: string,
    text: string
  ) => {
    updateBoard((board) => ({
      ...board,
      [listKey]: board[listKey].map((item) =>
        item.id === itemId ? { ...item, text } : item
      ),
    }));
  };

  const addChecklistItem = (listKey: 'items' | 'secondaryItems') => {
    const newItem: ChecklistItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text: 'New step',
      done: false,
    };
    updateBoard((board) => ({
      ...board,
      [listKey]: [...board[listKey], newItem],
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const deleteChecklistItem = (
    listKey: 'items' | 'secondaryItems',
    itemId: string
  ) => {
    updateBoard((board) => ({
      ...board,
      [listKey]: board[listKey].filter((item) => item.id !== itemId),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const renderChecklistSection = (
    listKey: 'items' | 'secondaryItems',
    items: ChecklistItem[]
  ) => (
    <div className="space-y-2.5">
      {items.map((item, idx) => (
        <div
          key={item.id}
          className={`flex items-center gap-3 p-3 rounded-2xl border-2 transition-colors ${
            item.done
              ? 'bg-success-bg/50 border-success-border'
              : 'bg-surface border-border'
          }`}
        >
          <button
            type="button"
            onClick={() => toggleChecklistItem(listKey, item.id)}
            aria-label={`Toggle ${item.text}`}
            className="shrink-0 text-primary"
          >
            {item.done ? <CheckSquare size={22} /> : <Square size={22} />}
          </button>

          {state.presentMode ? (
            <span
              className={`flex-1 font-bold text-text ${scale.item} ${
                item.done ? 'line-through opacity-55' : ''
              }`}
            >
              {idx + 1}. {item.text}
            </span>
          ) : (
            <input
              type="text"
              value={item.text}
              onChange={(e) => updateChecklistText(listKey, item.id, e.target.value)}
              className={`flex-1 bg-transparent font-bold text-text outline-none ${scale.item} ${
                item.done ? 'line-through opacity-55' : ''
              }`}
            />
          )}

          {!state.presentMode && (
            <button
              type="button"
              onClick={() => deleteChecklistItem(listKey, item.id)}
              aria-label={`Delete ${item.text}`}
              className="p-1 text-text/45 hover:text-rose-500 shrink-0"
            >
              <X size={16} />
            </button>
          )}
        </div>
      ))}

      {!state.presentMode && (
        <button
          type="button"
          onClick={() => addChecklistItem(listKey)}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border-2 border-dashed border-border text-xs font-black text-text/65 hover:border-primary/50 hover:text-primary"
        >
          <Plus size={14} />
          <FormattedMessage id="lessonboard.action.add_step" defaultMessage="Add Step" />
        </button>
      )}
    </div>
  );

  const handleAddKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newKeyword.trim();
    if (!trimmed) return;
    updateBoard((board) => ({
      ...board,
      keywords: [...board.keywords, trimmed],
    }));
    setNewKeyword('');
    audioEngine.playTick(settings.soundTheme);
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'lessonboard.settings.title', defaultMessage: 'Settings' })}
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="lessonboard.settings.template" defaultMessage="Template" />
            </span>
            <div className="grid grid-cols-1 gap-2">
              {BOARD_TEMPLATE_ORDER.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => setState((p) => ({ ...p, template: tpl }))}
                  className={`px-3.5 py-2.5 rounded-xl border-2 text-left text-xs font-black transition-all ${
                    activeTemplate === tpl
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/80 border-border hover:border-primary/40'
                  }`}
                >
                  <FormattedMessage {...TEMPLATE_LABELS[tpl]} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="lessonboard.settings.text_size" defaultMessage="Text Size" />
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['normal', 'large', 'huge'] as BoardFontScale[]).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setState((p) => ({ ...p, fontScale: sc }))}
                  className={`py-2 rounded-xl border-2 text-xs font-black ${
                    state.fontScale === sc
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text/80 border-border'
                  }`}
                >
                  <FormattedMessage {...SCALE_LABELS[sc]} />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="lessonboard.settings.accent" defaultMessage="Accent Color" />
            </span>
            <div className="flex items-center gap-2">
              {BOARD_ACCENTS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setState((p) => ({ ...p, accentColor: color }))}
                  aria-label={`Accent ${color}`}
                  style={{ backgroundColor: color }}
                  className={`w-8 h-8 rounded-full border-2 ${
                    state.accentColor === color ? 'border-text scale-110' : 'border-transparent opacity-80'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <SettingsToggle
              label={<FormattedMessage id="lessonboard.settings.clock" defaultMessage="Show Clock" />}
              isOn={state.showClock}
              onToggle={() => setState((p) => ({ ...p, showClock: !p.showClock }))}
            />
            <SettingsToggle
              label={<FormattedMessage id="lessonboard.settings.present" defaultMessage="Present Mode" />}
              isOn={state.presentMode}
              onToggle={() => setState((p) => ({ ...p, presentMode: !p.presentMode }))}
            />
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 540 : 1140}
        padding={isMobile ? 12 : 24}
        className="p-4 sm:p-6 bg-surface text-text border-border"
      >
        <div className="w-full h-full flex flex-col gap-4 min-h-0">
          {/* Template Switcher & Live Clock */}
          {(!state.presentMode || state.showClock) && (
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              {!state.presentMode ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {BOARD_TEMPLATE_ORDER.map((tpl) => {
                    const active = activeTemplate === tpl;
                    return (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setState((p) => ({ ...p, template: tpl }))}
                        className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black transition-all ${
                          active
                            ? 'bg-primary text-white border-primary'
                            : 'bg-surface-muted text-text/80 border-border hover:border-primary/40'
                        }`}
                      >
                        <FormattedMessage {...TEMPLATE_LABELS[tpl]} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div />
              )}

              {state.showClock && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-sm font-black text-text tabular-nums">
                  <Clock size={15} style={{ color: state.accentColor }} />
                  {clockText}
                </span>
              )}
            </div>
          )}

          {/* Active Board Display */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            {activeTemplate === 'banner' && (
              <div
                data-testid="lessonboard-banner"
                style={{ borderColor: state.accentColor }}
                className="h-full min-h-[280px] rounded-3xl border-4 bg-surface-muted p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-5"
              >
                {state.presentMode ? (
                  <>
                    {activeBoard.subheading && (
                      <span
                        style={{ backgroundColor: state.accentColor }}
                        className="px-4 py-1.5 rounded-full text-white text-sm sm:text-base font-black uppercase tracking-wider"
                      >
                        {activeBoard.subheading}
                      </span>
                    )}
                    <h2 className={`font-black text-text leading-tight ${scale.heading}`}>
                      {activeBoard.heading}
                    </h2>
                    <p className={`font-bold text-text/80 max-w-3xl ${scale.body}`}>
                      {activeBoard.primaryBody}
                    </p>
                  </>
                ) : (
                  <>
                    <input
                      type="text"
                      value={activeBoard.subheading}
                      onChange={(e) =>
                        updateBoard((b) => ({ ...b, subheading: e.target.value }))
                      }
                      aria-label="Banner tag"
                      className="px-4 py-1.5 rounded-full bg-surface border-2 border-border text-center text-sm font-black text-text outline-none focus:border-primary"
                    />
                    <input
                      type="text"
                      value={activeBoard.heading}
                      onChange={(e) =>
                        updateBoard((b) => ({ ...b, heading: e.target.value }))
                      }
                      aria-label="Banner headline"
                      className={`w-full max-w-3xl bg-transparent border-b-2 border-border focus:border-primary text-center font-black text-text outline-none pb-2 ${scale.heading}`}
                    />
                    <textarea
                      value={activeBoard.primaryBody}
                      onChange={(e) =>
                        updateBoard((b) => ({ ...b, primaryBody: e.target.value }))
                      }
                      rows={3}
                      aria-label="Banner message"
                      className={`w-full max-w-3xl p-4 rounded-2xl bg-surface border-2 border-border focus:border-primary text-center font-bold text-text resize-none outline-none ${scale.body}`}
                    />
                  </>
                )}
              </div>
            )}

            {activeTemplate === 'now_next' && (
              <div
                data-testid="lessonboard-now-next"
                className="h-full min-h-[280px] grid grid-cols-1 lg:grid-cols-2 gap-4"
              >
                <div
                  style={{ borderColor: state.accentColor }}
                  className="rounded-3xl border-4 bg-surface-muted p-6 flex flex-col gap-4"
                >
                  {state.presentMode ? (
                    <>
                      <span
                        style={{ backgroundColor: state.accentColor }}
                        className="self-start px-3.5 py-1 rounded-xl text-white text-xs font-black uppercase tracking-widest"
                      >
                        {activeBoard.heading}
                      </span>
                      <h2 className={`font-black text-text ${scale.heading}`}>
                        {activeBoard.subheading}
                      </h2>
                      <p className={`font-bold text-text/80 ${scale.body}`}>
                        {activeBoard.primaryBody}
                      </p>
                    </>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={activeBoard.heading}
                        onChange={(e) =>
                          updateBoard((b) => ({ ...b, heading: e.target.value }))
                        }
                        className="self-start px-3 py-1 rounded-xl bg-surface border-2 border-border text-xs font-black uppercase tracking-widest text-text outline-none"
                      />
                      <input
                        type="text"
                        value={activeBoard.subheading}
                        onChange={(e) =>
                          updateBoard((b) => ({ ...b, subheading: e.target.value }))
                        }
                        className={`w-full bg-transparent border-b-2 border-border focus:border-primary font-black text-text outline-none pb-1 ${scale.heading}`}
                      />
                      <textarea
                        value={activeBoard.primaryBody}
                        onChange={(e) =>
                          updateBoard((b) => ({ ...b, primaryBody: e.target.value }))
                        }
                        rows={4}
                        className={`flex-1 w-full p-3 rounded-2xl bg-surface border-2 border-border focus:border-primary font-bold text-text resize-none outline-none ${scale.body}`}
                      />
                    </>
                  )}
                </div>

                <div className="rounded-3xl border-2 border-border bg-surface-muted p-6 flex flex-col gap-4">
                  {state.presentMode ? (
                    <>
                      <span className="self-start px-3.5 py-1 rounded-xl bg-surface border border-border text-text/70 text-xs font-black uppercase tracking-widest">
                        {activeBoard.secondaryHeading}
                      </span>
                      <p className={`font-black text-text/85 ${scale.body}`}>
                        {activeBoard.secondaryBody}
                      </p>
                    </>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={activeBoard.secondaryHeading}
                        onChange={(e) =>
                          updateBoard((b) => ({ ...b, secondaryHeading: e.target.value }))
                        }
                        className="self-start px-3 py-1 rounded-xl bg-surface border-2 border-border text-xs font-black uppercase tracking-widest text-text/75 outline-none"
                      />
                      <textarea
                        value={activeBoard.secondaryBody}
                        onChange={(e) =>
                          updateBoard((b) => ({ ...b, secondaryBody: e.target.value }))
                        }
                        rows={5}
                        className={`flex-1 w-full p-3 rounded-2xl bg-surface border-2 border-border focus:border-primary font-bold text-text resize-none outline-none ${scale.body}`}
                      />
                    </>
                  )}
                </div>
              </div>
            )}

            {activeTemplate === 'checklist' && (
              <div
                data-testid="lessonboard-checklist"
                className="grid grid-cols-1 lg:grid-cols-2 gap-4"
              >
                <div
                  style={{ borderColor: state.accentColor }}
                  className="rounded-3xl border-4 bg-surface-muted p-5 sm:p-6 space-y-4"
                >
                  {state.presentMode ? (
                    <h2 className={`font-black text-text ${scale.heading}`}>
                      {activeBoard.heading}
                    </h2>
                  ) : (
                    <input
                      type="text"
                      value={activeBoard.heading}
                      onChange={(e) =>
                        updateBoard((b) => ({ ...b, heading: e.target.value }))
                      }
                      className={`w-full bg-transparent border-b-2 border-border focus:border-primary font-black text-text outline-none pb-1 ${scale.heading}`}
                    />
                  )}
                  {renderChecklistSection('items', activeBoard.items)}
                </div>

                <div className="rounded-3xl border-2 border-border bg-surface-muted p-5 sm:p-6 space-y-4">
                  {state.presentMode ? (
                    <h2 className={`font-black text-text ${scale.heading}`}>
                      {activeBoard.secondaryHeading}
                    </h2>
                  ) : (
                    <input
                      type="text"
                      value={activeBoard.secondaryHeading}
                      onChange={(e) =>
                        updateBoard((b) => ({ ...b, secondaryHeading: e.target.value }))
                      }
                      className={`w-full bg-transparent border-b-2 border-border focus:border-primary font-black text-text outline-none pb-1 ${scale.heading}`}
                    />
                  )}
                  {renderChecklistSection('secondaryItems', activeBoard.secondaryItems)}
                </div>
              </div>
            )}

            {(activeTemplate === 'walt' || activeTemplate === 'morning') && (
              <div
                data-testid={`lessonboard-${activeTemplate}`}
                className="space-y-4"
              >
                <div
                  style={{ borderColor: state.accentColor }}
                  className="rounded-3xl border-4 bg-surface-muted p-5 sm:p-6 space-y-3"
                >
                  {state.presentMode ? (
                    <>
                      <span
                        style={{ backgroundColor: state.accentColor }}
                        className="inline-block px-3 py-1 rounded-xl text-white text-xs font-black uppercase tracking-widest"
                      >
                        {activeBoard.subheading}
                      </span>
                      <h2 className={`font-black text-text ${scale.heading}`}>
                        {activeBoard.heading}
                      </h2>
                      <p className={`font-bold text-text/85 ${scale.body}`}>
                        {activeBoard.primaryBody}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={activeBoard.subheading}
                          onChange={(e) =>
                            updateBoard((b) => ({ ...b, subheading: e.target.value }))
                          }
                          className="px-3 py-1 rounded-xl bg-surface border border-border text-xs font-black uppercase tracking-widest text-primary outline-none"
                        />
                        <input
                          type="text"
                          value={activeBoard.heading}
                          onChange={(e) =>
                            updateBoard((b) => ({ ...b, heading: e.target.value }))
                          }
                          className={`flex-1 min-w-[200px] bg-transparent border-b-2 border-border focus:border-primary font-black text-text outline-none ${scale.heading}`}
                        />
                      </div>
                      <textarea
                        value={activeBoard.primaryBody}
                        onChange={(e) =>
                          updateBoard((b) => ({ ...b, primaryBody: e.target.value }))
                        }
                        rows={2}
                        className={`w-full p-3 rounded-2xl bg-surface border-2 border-border focus:border-primary font-bold text-text resize-none outline-none ${scale.body}`}
                      />
                    </>
                  )}
                </div>

                <div className="rounded-3xl border-2 border-border bg-surface-muted p-5 sm:p-6 space-y-4">
                  {state.presentMode ? (
                    <h3 className="text-lg sm:text-xl font-black text-text">
                      {activeBoard.secondaryHeading}
                    </h3>
                  ) : (
                    <input
                      type="text"
                      value={activeBoard.secondaryHeading}
                      onChange={(e) =>
                        updateBoard((b) => ({ ...b, secondaryHeading: e.target.value }))
                      }
                      className="w-full bg-transparent border-b-2 border-border focus:border-primary text-lg sm:text-xl font-black text-text outline-none pb-1"
                    />
                  )}
                  {renderChecklistSection('items', activeBoard.items)}

                  {activeTemplate === 'walt' && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-text/55">
                        <FormattedMessage
                          id="lessonboard.walt.keywords"
                          defaultMessage="Key Words:"
                        />
                      </span>
                      {activeBoard.keywords.map((kw, idx) => (
                        <span
                          key={`${kw}-${idx}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-border text-xs font-black text-text"
                        >
                          {kw}
                          {!state.presentMode && (
                            <button
                              type="button"
                              onClick={() =>
                                updateBoard((b) => ({
                                  ...b,
                                  keywords: b.keywords.filter((_, kIdx) => kIdx !== idx),
                                }))
                              }
                              aria-label={`Remove ${kw}`}
                              className="text-text/45 hover:text-rose-500"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </span>
                      ))}
                      {!state.presentMode && (
                        <form onSubmit={handleAddKeyword} className="inline-flex gap-1">
                          <input
                            type="text"
                            value={newKeyword}
                            onChange={(e) => setNewKeyword(e.target.value)}
                            maxLength={20}
                            placeholder={intl.formatMessage({
                              id: 'lessonboard.walt.add_keyword',
                              defaultMessage: 'Add word...',
                            })}
                            className="w-28 px-2.5 py-1 rounded-full bg-surface border border-border text-xs font-bold text-text outline-none focus:border-primary"
                          />
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};
