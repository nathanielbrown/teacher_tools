import React, { useCallback, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import confetti from 'canvas-confetti';
import { RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import {
  HelpSteps,
  SettingsPanel,
  SettingsToggle,
  SpinWheel,
  ToolPanel, SettingsSection } from '@shared';
import { useIsMobile, useLocalStorage, useWheelSpin } from '@hooks';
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

const HELP_CONTENT = (
  <HelpSteps prefix="customspinner" stepCount={4} />
);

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
  const { controls, isSpinning, spin: spinWheel, resetRotation } = useWheelSpin();

  const [state, setState] = useLocalStorage<CustomSpinnerState>(
    'custom_spinner_state',
    createDefaultSpinnerState()
  );
  const [textDraft, setTextDraft] = useState(() => state.items.join('\n'));
  const [winner, setWinner] = useState<string | null>(null);

  const handleReset = useCallback(() => {
    const fresh = createDefaultSpinnerState();
    setState(fresh);
    setTextDraft(fresh.items.join('\n'));
    setWinner(null);
    resetRotation();
    audioEngine.playTick(settings.soundTheme);
  }, [setState, resetRotation, settings.soundTheme]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: null,
  });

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
    setWinner(null);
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

  const spin = useCallback(() => {
    if (isSpinning || state.items.length === 0) return;
    setWinner(null);

    void spinWheel({
      itemCount: state.items.length,
      durationSec: 3.6,
      soundTheme: settings.soundTheme,
      jitterScale: 2,
      computeTargetRotation: computeSpinTargetRotation,
      onComplete: (winningIndex) => {
        const winningItem = state.items[winningIndex];
        setWinner(winningItem);
        try {
          confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
        } catch {
          // Ignore confetti errors in headless environments
        }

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
    });
  }, [isSpinning, state.items, spinWheel, settings.soundTheme, setState]);

  const wheelItems = state.items.length > 0 ? state.items : ['Add choices'];

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'customspinner.settings.title', defaultMessage: 'Settings' })}
      >
        <div className="space-y-6">
          <SettingsSection
            label={<FormattedMessage id="customspinner.settings.presets" defaultMessage="Preset Wheels" />}
          >
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(PRESET_LABELS) as SpinnerPresetId[]).map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleLoadPreset(presetId)}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border-2 border-border bg-surface text-xs font-bold text-text hover:border-primary/40"
                >
                  <Sparkles size={14} className="text-primary shrink-0" />
                  <FormattedMessage {...PRESET_LABELS[presetId]} />
                </button>
              ))}
            </div>
          </SettingsSection>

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

          <div className="space-y-2">
            {state.removedItems.length > 0 && (
              <button
                type="button"
                onClick={handleRestoreRemoved}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text hover:border-primary/40"
              >
                <RotateCcw size={14} />
                <FormattedMessage
                  id="customspinner.action.restore_all"
                  defaultMessage="Restore Removed"
                />
              </button>
            )}

            {state.history.length > 0 && (
              <button
                type="button"
                onClick={() => setState((p) => ({ ...p, history: [] }))}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-border bg-surface text-xs font-black uppercase tracking-wider text-text/75 hover:border-rose-300 hover:text-rose-500"
              >
                <Trash2 size={14} />
                <FormattedMessage
                  id="customspinner.action.clear_history"
                  defaultMessage="Clear History"
                />
              </button>
            )}
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        alignTop
        fluid
        baseWidth={isMobile ? 480 : 1140}
        padding={isMobile ? 12 : 24}
      >
        <div className="w-full h-full flex-1 min-h-0 overflow-y-auto flex flex-col lg:flex-row gap-6 p-4 sm:p-6">
          {/* Wheel Stage */}
          <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-0">
            <div className="w-full max-w-[380px] sm:max-w-[440px] pt-4">
              <SpinWheel
                items={wheelItems}
                colors={RICH_WHEEL_PALETTE}
                animateControls={controls}
                onClick={() => void spin()}
                centerHub={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void spin();
                    }}
                    disabled={isSpinning || state.items.length === 0}
                    className="pointer-events-auto w-20 h-20 rounded-full bg-surface border-4 border-primary text-primary font-black text-xs uppercase tracking-widest flex items-center justify-center transition-transform active:scale-95 disabled:opacity-40"
                  >
                    <FormattedMessage id="customspinner.action.spin" defaultMessage="Spin" />
                  </button>
                }
              />
            </div>

            {winner && (
              <div
                data-testid="spinner-winner"
                className="px-6 py-3 rounded-2xl bg-primary/10 border-2 border-primary text-center max-w-full"
              >
                <span className="text-[10px] font-black uppercase tracking-widest text-primary block">
                  <FormattedMessage id="customspinner.winner.label" defaultMessage="Winner" />
                </span>
                <span className="text-xl sm:text-2xl font-black text-text break-words max-w-full block">
                  {winner}
                </span>
              </div>
            )}

            {state.removedItems.length > 0 && (
              <button
                type="button"
                onClick={handleRestoreRemoved}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border-2 border-border bg-surface-muted text-xs font-black text-text hover:border-primary/40"
              >
                <RotateCcw size={14} />
                <FormattedMessage
                  id="customspinner.action.restore_count"
                  defaultMessage="Restore {count}"
                  values={{ count: state.removedItems.length }}
                />
              </button>
            )}
          </div>

          {/* Choices Editor & Recent Spins */}
          <div className="w-full lg:w-80 shrink-0 flex flex-col gap-3 min-h-[220px]">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(PRESET_LABELS) as SpinnerPresetId[]).map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleLoadPreset(presetId)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-border bg-surface-muted text-xs font-black text-text/80 hover:border-primary/40 touch-manipulation"
                >
                  <FormattedMessage {...PRESET_LABELS[presetId]} />
                </button>
              ))}
            </div>

            <div className="flex-1 flex flex-col gap-1.5 min-h-[160px]">
              <div className="flex items-center justify-between text-xs font-black text-text/60">
                <span>
                  <FormattedMessage
                    id="customspinner.editor.label"
                    defaultMessage="Choices (one per line)"
                  />
                </span>
                <span data-testid="spinner-count" className="tabular-nums">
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
                className="flex-1 w-full p-3.5 rounded-2xl border-2 border-border bg-surface-muted focus:border-primary focus:bg-surface text-base sm:text-sm font-bold text-text resize-none outline-none custom-scrollbar"
              />
            </div>

            {state.history.length > 0 && (
              <div className="p-3 rounded-2xl bg-surface-muted border border-border space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-widest text-text/50 block">
                  <FormattedMessage id="customspinner.history.title" defaultMessage="Recent Spins" />
                </span>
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
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};
