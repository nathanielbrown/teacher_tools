import React, { useCallback, useEffect, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Play, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import {
  HelpSteps,
  SettingsPanel,
  SettingsSection,
  SettingsToggle,
  SpinnerStage,
} from '@shared';
import type { SpinnerMode } from '@shared';
import { useIsMobile, useLocalStorage } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { RICH_WHEEL_PALETTE } from '@data/palettes';
import { audioEngine } from '@utils';
import {
  SPINNER_PRESETS,
  computeSpinTargetRotation,
  createDefaultSpinnerState,
  parseSpinnerLines,
} from './CustomSpinner/presets';
import type { CustomSpinnerState, SpinnerPresetId } from './CustomSpinner/types';

const HELP_CONTENT = <HelpSteps prefix="customspinner" stepCount={4} />;

const PRESET_LABELS: Record<SpinnerPresetId, { id: string; defaultMessage: string }> = {
  brain_breaks: { id: 'customspinner.preset.brain_breaks', defaultMessage: 'Brain Breaks' },
  writing_genres: { id: 'customspinner.preset.writing_genres', defaultMessage: 'Writing Topics' },
  class_rewards: { id: 'customspinner.preset.class_rewards', defaultMessage: 'Class Rewards' },
  discussion: { id: 'customspinner.preset.discussion', defaultMessage: 'Talk Prompts' },
};

export const CustomSpinner: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile(1024);

  const [state, setState] = useLocalStorage<CustomSpinnerState>(
    'custom_spinner_state',
    createDefaultSpinnerState()
  );
  const [mode, setMode] = useLocalStorage<SpinnerMode>('custom_spinner_mode', 'wheel');
  const [textDraft, setTextDraft] = useState(() => state.items.join('\n'));
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinTrigger, setSpinTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);

  const handleReset = useCallback(() => {
    const fresh = createDefaultSpinnerState();
    setState(fresh);
    setTextDraft(fresh.items.join('\n'));
    setResetTrigger((prev) => prev + 1);
    audioEngine.playTick(settings.soundTheme);
  }, [setState, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const handleTextChange = (raw: string) => {
    setTextDraft(raw);
    const parsed = parseSpinnerLines(raw);
    setState((prev) => ({
      ...prev,
      items: parsed,
    }));
  };

  const handleLoadPreset = (presetId: SpinnerPresetId) => {
    const items = [...SPINNER_PRESETS[presetId]];
    setState((prev) => ({
      ...prev,
      items,
      removedItems: [],
    }));
    setTextDraft(items.join('\n'));
    setResetTrigger((prev) => prev + 1);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRestoreRemoved = () => {
    if (state.removedItems.length === 0) return;
    const merged = [...state.items, ...state.removedItems];
    setState((prev) => ({
      ...prev,
      items: merged,
      removedItems: [],
    }));
    setTextDraft(merged.join('\n'));
    audioEngine.playTick(settings.soundTheme);
  };

  const handleRemoveByIndex = useCallback(
    (index: number) => {
      setState((prev) => {
        if (index < 0 || index >= prev.items.length) return prev;
        const removed = prev.items[index];
        const nextItems = prev.items.filter((_, idx) => idx !== index);
        setTextDraft(nextItems.join('\n'));
        return {
          ...prev,
          items: nextItems,
          removedItems: [...prev.removedItems, removed],
        };
      });
    },
    [setState]
  );

  const handleSpinComplete = useCallback(
    (winningItem: string, winningIndex: number) => {
      setState((prev) => {
        const nextHistory = [winningItem, ...prev.history].slice(0, 15);
        if (!prev.removeAfterSpin) {
          return { ...prev, history: nextHistory };
        }
        const nextItems = prev.items.filter((_, idx) => idx !== winningIndex);
        setTextDraft(nextItems.join('\n'));
        return {
          ...prev,
          items: nextItems,
          removedItems: [...prev.removedItems, winningItem],
          history: nextHistory,
        };
      });
    },
    [setState]
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full min-h-0 overflow-hidden italic">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'customspinner.settings.title', defaultMessage: 'Settings' })}
        side="left"
        compact
      >
        <div className="space-y-5">
          {/* Choices Editor */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-text/60 px-1">
              <span>
                <FormattedMessage
                  id="customspinner.editor.label"
                  defaultMessage="Choices (one per line)"
                />
              </span>
              <span data-testid="spinner-count" className="tabular-nums text-primary">
                {state.items.length}
              </span>
            </div>
            <textarea
              value={textDraft}
              onChange={(e) => handleTextChange(e.target.value)}
              aria-label={intl.formatMessage({
                id: 'customspinner.editor.label',
                defaultMessage: 'Choices (one per line)',
              })}
              placeholder={intl.formatMessage({
                id: 'customspinner.editor.placeholder',
                defaultMessage: 'Type one option per line...',
              })}
              className="w-full min-h-[150px] p-3.5 rounded-2xl border-2 border-border bg-surface focus:border-primary text-base sm:text-sm font-bold text-text resize-y outline-none custom-scrollbar"
            />
          </div>

          {/* Preset Wheels */}
          <SettingsSection
            label={<FormattedMessage id="customspinner.settings.presets" defaultMessage="Preset Wheels" />}
          >
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PRESET_LABELS) as SpinnerPresetId[]).map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleLoadPreset(presetId)}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border-2 border-border bg-surface text-xs font-bold text-text hover:border-primary/40 active:scale-95 transition-all text-left touch-manipulation"
                >
                  <Sparkles size={13} className="text-primary shrink-0" />
                  <span className="truncate">
                    <FormattedMessage {...PRESET_LABELS[presetId]} />
                  </span>
                </button>
              ))}
            </div>
          </SettingsSection>

          {/* Remove Winner Toggle */}
          <SettingsToggle
            label={
              <FormattedMessage
                id="customspinner.settings.remove_after"
                defaultMessage="Remove Winner"
              />
            }
            isOn={state.removeAfterSpin}
            onToggle={() =>
              setState((p) => ({ ...p, removeAfterSpin: !p.removeAfterSpin }))
            }
          />

          {state.removedItems.length > 0 && (
            <button
              type="button"
              onClick={handleRestoreRemoved}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40 touch-manipulation"
            >
              <RotateCcw size={14} />
              <FormattedMessage
                id="customspinner.action.restore_all"
                defaultMessage="Restore Removed"
              />
            </button>
          )}

          {/* Recent Spins */}
          {state.history.length > 0 && (
            <div className="p-3 rounded-2xl bg-surface-muted border border-border space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-text/50">
                  <FormattedMessage id="customspinner.history.title" defaultMessage="Recent Spins" />
                </span>
                <button
                  type="button"
                  onClick={() => setState((p) => ({ ...p, history: [] }))}
                  className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-text/60 hover:text-rose-500 transition-colors"
                >
                  <Trash2 size={12} />
                  <FormattedMessage
                    id="customspinner.action.clear_history"
                    defaultMessage="Clear History"
                  />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {state.history.slice(0, 6).map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-bold text-text/85"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={() => {
                setIsConfigOpen(false);
                setSpinTrigger((prev) => prev + 1);
              }}
              disabled={isSpinning || state.items.length === 0}
              className="w-full py-4 bg-primary text-white rounded-2xl font-black text-lg uppercase tracking-[0.1em] active:scale-95 transition-all flex items-center justify-center gap-3 italic border-4 border-white disabled:opacity-50 touch-manipulation"
            >
              <Play size={20} fill="currentColor" />
              <FormattedMessage id="customspinner.action.spin" defaultMessage="Spin" />
            </button>
          )}
        </div>
      </SettingsPanel>

      <SpinnerStage
        items={state.items}
        colors={RICH_WHEEL_PALETTE}
        mode={mode}
        onModeChange={setMode}
        durationSec={3.6}
        jitterScale={2}
        computeTargetRotation={computeSpinTargetRotation}
        celebrateWithConfetti
        spinTrigger={spinTrigger}
        resetTrigger={resetTrigger}
        onSpinningChange={setIsSpinning}
        onSpinComplete={handleSpinComplete}
        emptyMessage={
          <FormattedMessage
            id="customspinner.editor.placeholder"
            defaultMessage="Type one option per line..."
          />
        }
        winnerLabel={<FormattedMessage id="customspinner.winner.label" defaultMessage="Winner" />}
        spinLabel={<FormattedMessage id="customspinner.action.spin" defaultMessage="Spin" />}
        testIdPrefix="customspinner"
        renderWinnerActions={({ winningIndex, spinAgain, dismiss }) => (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                spinAgain();
              }}
              className="min-h-[44px] bg-primary text-white px-6 sm:px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-primary/90 transition-all active:scale-95 flex items-center gap-2 touch-manipulation"
            >
              <Play size={14} fill="currentColor" />
              <FormattedMessage id="customspinner.action.spin" defaultMessage="Spin" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismiss();
              }}
              className="min-h-[44px] bg-dark-bg text-white px-6 sm:px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-800 transition-all active:scale-95 touch-manipulation"
            >
              <FormattedMessage id="namepicker.reset" defaultMessage="Try Again" />
            </button>
            {!state.removeAfterSpin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveByIndex(winningIndex);
                  dismiss();
                }}
                className="min-h-[44px] bg-rose-500 text-white px-6 sm:px-8 py-3 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-rose-600 transition-all active:scale-95 flex items-center gap-2 touch-manipulation"
              >
                <RotateCcw size={14} className="rotate-45" />
                <FormattedMessage
                  id="customspinner.settings.remove_after"
                  defaultMessage="Remove Winner"
                />
              </button>
            )}
          </>
        )}
        stageFooter={
          state.removedItems.length > 0 ? (
            <button
              type="button"
              onClick={handleRestoreRemoved}
              className="min-h-[48px] flex items-center gap-1.5 px-4 py-2 rounded-2xl border-2 border-border bg-surface-muted text-xs font-black text-text hover:border-primary/40 touch-manipulation"
            >
              <RotateCcw size={14} />
              <FormattedMessage
                id="customspinner.action.restore_count"
                defaultMessage="Restore {count}"
                values={{ count: state.removedItems.length }}
              />
            </button>
          ) : null
        }
      />
    </div>
  );
};
