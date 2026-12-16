import React, { useCallback, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  BarChart3,
  Download,
  Eye,
  EyeOff,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { HelpSteps, SettingsPanel, SettingsToggle, ToolPanel } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, downloadCSV } from '@utils';
import {
  POLL_COLORS,
  PollPresetId,
  buildPollExportRows,
  createDefaultPollState,
  createPollPreset,
  getOptionPercent,
  getTallyGroups,
  getTotalVotes,
} from './ClassPoll/poll';
import type { PollState, PollViewMode } from './ClassPoll/types';

const HELP_CONTENT = (
  <HelpSteps
    titleId="classpoll.help.title"
    titleDefault="How to Use Class Poll"
    steps={[
      {
        id: 'classpoll.help.step1',
        defaultMessage: 'Type a <b>question</b> at the top or pick a quick template in Settings.',
      },
      {
        id: 'classpoll.help.step2',
        defaultMessage: 'Click <b>+1</b> under any choice as students vote.',
      },
      {
        id: 'classpoll.help.step3',
        defaultMessage: 'Switch between <b>Bar Chart</b>, <b>Tally</b>, and <b>Pictograph</b> views.',
      },
      {
        id: 'classpoll.help.step4',
        defaultMessage: 'Use <b>Hide</b> to vote secretly, then reveal the chart together!',
      },
    ]}
  />
);

const VIEW_LABELS: Record<PollViewMode, { id: string; defaultMessage: string }> = {
  bar: { id: 'classpoll.view.bar', defaultMessage: 'Bar Chart' },
  tally: { id: 'classpoll.view.tally', defaultMessage: 'Tally' },
  pictograph: { id: 'classpoll.view.pictograph', defaultMessage: 'Pictograph' },
};

const TallyGate: React.FC<{ count: number; color: string }> = ({ count, color }) => {
  const safe = Math.max(0, Math.min(5, count));
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
      {[0, 1, 2, 3].slice(0, Math.min(4, safe)).map((idx) => (
        <line
          key={idx}
          x1={4 + idx * 6}
          y1={4}
          x2={4 + idx * 6}
          y2={24}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
      ))}
      {safe === 5 && (
        <line
          x1={2}
          y1={22}
          x2={26}
          y2={6}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};

export const ClassPoll: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const [state, setState] = useLocalStorage<PollState>(
    'class_poll_state',
    createDefaultPollState()
  );
  const [newOptionText, setNewOptionText] = useState('');

  const handleReset = useCallback(() => {
    setState(createDefaultPollState());
    setNewOptionText('');
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

  const totalVotes = getTotalVotes(state.options);
  const maxVotes = Math.max(1, ...state.options.map((o) => o.votes));

  const adjustVote = (optionId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      options: prev.options.map((opt) =>
        opt.id === optionId
          ? { ...opt, votes: Math.max(0, opt.votes + delta) }
          : opt
      ),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleClearVotes = () => {
    setState((prev) => ({
      ...prev,
      options: prev.options.map((opt) => ({ ...opt, votes: 0 })),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleApplyPreset = (presetId: PollPresetId) => {
    const preset = createPollPreset(presetId);
    setState((prev) => ({
      ...prev,
      question: preset.question,
      options: preset.options,
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newOptionText.trim();
    if (!trimmed || state.options.length >= 8) return;
    setState((prev) => ({
      ...prev,
      options: [
        ...prev.options,
        {
          id: `opt-${Date.now()}`,
          label: trimmed,
          votes: 0,
          color: POLL_COLORS[prev.options.length % POLL_COLORS.length],
        },
      ],
    }));
    setNewOptionText('');
    audioEngine.playTick(settings.soundTheme);
  };

  const handleDeleteOption = (id: string) => {
    if (state.options.length <= 2) return;
    setState((prev) => ({
      ...prev,
      options: prev.options.filter((o) => o.id !== id),
    }));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleExportCsv = () => {
    downloadCSV(buildPollExportRows(state.question, state.options), 'class-poll.csv');
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'classpoll.settings.title', defaultMessage: 'Settings' })}
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="classpoll.settings.presets" defaultMessage="Quick Polls" />
            </span>
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleApplyPreset('school_travel')}
                className="px-3.5 py-2.5 rounded-xl border-2 border-border bg-surface text-left text-xs font-bold text-text hover:border-primary/40"
              >
                <FormattedMessage id="classpoll.preset.travel" defaultMessage="Travel to School" />
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('exit_check')}
                className="px-3.5 py-2.5 rounded-xl border-2 border-border bg-surface text-left text-xs font-bold text-text hover:border-primary/40"
              >
                <FormattedMessage id="classpoll.preset.exit" defaultMessage="Exit Check" />
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('yes_no')}
                className="px-3.5 py-2.5 rounded-xl border-2 border-border bg-surface text-left text-xs font-bold text-text hover:border-primary/40"
              >
                <FormattedMessage id="classpoll.preset.yesno" defaultMessage="Yes / No" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
              <FormattedMessage id="classpoll.settings.choices" defaultMessage="Choices" />
            </span>
            <div className="space-y-2">
              {state.options.map((opt) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: opt.color }}
                  />
                  <input
                    type="text"
                    value={opt.label}
                    maxLength={24}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        options: prev.options.map((o) =>
                          o.id === opt.id ? { ...o, label: e.target.value } : o
                        ),
                      }))
                    }
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-surface border border-border text-xs font-bold text-text outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteOption(opt.id)}
                    disabled={state.options.length <= 2}
                    aria-label={`Delete ${opt.label}`}
                    className="p-1 text-text/45 hover:text-rose-500 disabled:opacity-25"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>

            {state.options.length < 8 && (
              <form onSubmit={handleAddOption} className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newOptionText}
                  maxLength={24}
                  onChange={(e) => setNewOptionText(e.target.value)}
                  placeholder={intl.formatMessage({
                    id: 'classpoll.settings.add_placeholder',
                    defaultMessage: 'Add choice...',
                  })}
                  className="flex-1 px-3 py-2 rounded-xl bg-surface border-2 border-border focus:border-primary text-xs font-bold text-text outline-none"
                />
                <button
                  type="submit"
                  disabled={!newOptionText.trim()}
                  aria-label={intl.formatMessage({ id: 'classpoll.action.add', defaultMessage: 'Add' })}
                  className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-black disabled:opacity-40"
                >
                  <Plus size={14} />
                </button>
              </form>
            )}
          </div>

          <div className="space-y-3">
            <SettingsToggle
              label={<FormattedMessage id="classpoll.settings.percent" defaultMessage="Show %" />}
              isOn={state.showPercent}
              onToggle={() => setState((p) => ({ ...p, showPercent: !p.showPercent }))}
            />
            <SettingsToggle
              label={<FormattedMessage id="classpoll.settings.hide" defaultMessage="Hide Results" />}
              isOn={state.hideResults}
              onToggle={() => setState((p) => ({ ...p, hideResults: !p.hideResults }))}
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40"
          >
            <Download size={15} />
            <FormattedMessage id="classpoll.action.export" defaultMessage="Export CSV" />
          </button>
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
          {/* Question & Toolbar */}
          <div className="flex flex-col gap-3 shrink-0">
            <input
              type="text"
              value={state.question}
              maxLength={80}
              onChange={(e) => setState((p) => ({ ...p, question: e.target.value }))}
              aria-label={intl.formatMessage({
                id: 'classpoll.question.label',
                defaultMessage: 'Poll question',
              })}
              className="w-full px-4 py-2.5 rounded-2xl bg-surface-muted border-2 border-border focus:border-primary text-center text-lg sm:text-2xl font-black text-text outline-none"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['bar', 'tally', 'pictograph'] as PollViewMode[]).map((mode) => {
                  const active = state.viewMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setState((p) => ({ ...p, viewMode: mode }))}
                      className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black transition-all ${
                        active
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface-muted text-text/80 border-border hover:border-primary/40'
                      }`}
                    >
                      <FormattedMessage {...VIEW_LABELS[mode]} />
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="poll-total-votes"
                  className="px-3 py-1.5 rounded-xl bg-surface-muted border border-border text-xs font-black text-text/75 tabular-nums flex items-center gap-1.5"
                >
                  <BarChart3 size={14} className="text-primary" />
                  <FormattedMessage
                    id="classpoll.total_votes"
                    defaultMessage="{count} votes"
                    values={{ count: totalVotes }}
                  />
                </span>

                <button
                  type="button"
                  onClick={() => setState((p) => ({ ...p, hideResults: !p.hideResults }))}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/80 hover:border-primary/40"
                >
                  {state.hideResults ? <Eye size={14} /> : <EyeOff size={14} />}
                  {state.hideResults ? (
                    <FormattedMessage id="classpoll.action.reveal" defaultMessage="Reveal" />
                  ) : (
                    <FormattedMessage id="classpoll.action.hide" defaultMessage="Hide" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleClearVotes}
                  disabled={totalVotes === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text/80 disabled:opacity-40 hover:border-rose-300 hover:text-rose-500"
                >
                  <RotateCcw size={14} />
                  <FormattedMessage id="classpoll.action.clear_votes" defaultMessage="Clear Votes" />
                </button>
              </div>
            </div>
          </div>

          {/* Chart / Tally / Pictograph Stage */}
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
            {state.viewMode === 'bar' ? (
              <div
                className="h-full min-h-[260px] grid gap-3 items-end p-4 rounded-2xl border-2 border-border bg-surface-muted/40"
                style={{
                  gridTemplateColumns: `repeat(${state.options.length}, minmax(0, 1fr))`,
                }}
              >
                {state.options.map((opt) => {
                  const pctHeight = state.hideResults
                    ? 0
                    : opt.votes === 0
                    ? 4
                    : Math.max(10, Math.round((opt.votes / maxVotes) * 100));
                  const pctTotal = getOptionPercent(opt.votes, totalVotes);

                  return (
                    <div
                      key={opt.id}
                      data-testid={`poll-option-${opt.id}`}
                      className="h-full flex flex-col items-center justify-end gap-2"
                    >
                      <div className="text-center">
                        <span
                          data-testid={`poll-count-${opt.id}`}
                          className="text-lg sm:text-xl font-black text-text tabular-nums block"
                        >
                          {state.hideResults ? '?' : opt.votes}
                        </span>
                        {state.showPercent && !state.hideResults && (
                          <span className="text-[11px] font-bold text-text/55 tabular-nums">
                            {pctTotal}%
                          </span>
                        )}
                      </div>

                      <div className="w-full max-w-[96px] flex-1 min-h-[120px] flex items-end justify-center rounded-2xl bg-surface border border-border p-1.5 overflow-hidden">
                        {state.hideResults ? (
                          <span className="self-center text-xs font-black text-text/35 uppercase">
                            <FormattedMessage id="classpoll.hidden_badge" defaultMessage="Hidden" />
                          </span>
                        ) : (
                          <div
                            className="w-full rounded-xl transition-all duration-200"
                            style={{
                              height: `${pctHeight}%`,
                              backgroundColor: opt.color,
                            }}
                          />
                        )}
                      </div>

                      <span className="text-xs sm:text-sm font-black text-text text-center line-clamp-2">
                        {opt.label}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustVote(opt.id, -1)}
                          disabled={opt.votes === 0}
                          aria-label={`Remove vote for ${opt.label}`}
                          className="p-2 rounded-xl border-2 border-border bg-surface text-text/70 disabled:opacity-35 hover:border-primary/40"
                        >
                          <Minus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustVote(opt.id, 1)}
                          aria-label={`Vote for ${opt.label}`}
                          style={{ backgroundColor: opt.color }}
                          className="px-3.5 py-2 rounded-xl text-white text-xs font-black transition-transform active:scale-95"
                        >
                          +1
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {state.options.map((opt) => {
                  const tally = getTallyGroups(opt.votes);
                  const pctTotal = getOptionPercent(opt.votes, totalVotes);
                  const visibleIcons = Math.min(20, opt.votes);
                  const overflowCount = Math.max(0, opt.votes - 20);

                  return (
                    <div
                      key={opt.id}
                      data-testid={`poll-option-${opt.id}`}
                      className="p-3.5 rounded-2xl border-2 border-border bg-surface-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-[140px]">
                        <span
                          className="w-4 h-4 rounded-full shrink-0"
                          style={{ backgroundColor: opt.color }}
                        />
                        <span className="text-sm sm:text-base font-black text-text">
                          {opt.label}
                        </span>
                      </div>

                      <div className="flex-1 flex flex-wrap items-center gap-2 min-h-[32px]">
                        {state.hideResults ? (
                          <span className="px-3 py-1 rounded-full bg-surface border border-border text-xs font-black text-text/45">
                            <FormattedMessage id="classpoll.hidden_badge" defaultMessage="Hidden" />
                          </span>
                        ) : state.viewMode === 'tally' ? (
                          <div className="flex flex-wrap items-center gap-2">
                            {Array.from({ length: tally.fullGroups }).map((_, idx) => (
                              <TallyGate key={`g-${idx}`} count={5} color={opt.color} />
                            ))}
                            {tally.remainder > 0 && (
                              <TallyGate count={tally.remainder} color={opt.color} />
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {Array.from({ length: visibleIcons }).map((_, idx) => (
                              <span
                                key={`dot-${idx}`}
                                className="w-5 h-5 rounded-full inline-block"
                                style={{ backgroundColor: opt.color }}
                              />
                            ))}
                            {overflowCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-xs font-black text-text">
                                +{overflowCount}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 justify-end">
                        <span
                          data-testid={`poll-count-${opt.id}`}
                          className="min-w-[44px] text-right text-base font-black text-text tabular-nums"
                        >
                          {state.hideResults ? '?' : opt.votes}
                          {state.showPercent && !state.hideResults && (
                            <span className="ml-1 text-xs font-bold text-text/55">
                              ({pctTotal}%)
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustVote(opt.id, -1)}
                          disabled={opt.votes === 0}
                          aria-label={`Remove vote for ${opt.label}`}
                          className="p-2 rounded-xl border-2 border-border bg-surface text-text/70 disabled:opacity-35"
                        >
                          <Minus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustVote(opt.id, 1)}
                          aria-label={`Vote for ${opt.label}`}
                          style={{ backgroundColor: opt.color }}
                          className="px-3.5 py-2 rounded-xl text-white text-xs font-black active:scale-95"
                        >
                          +1
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};
