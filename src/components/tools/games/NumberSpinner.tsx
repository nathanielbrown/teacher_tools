import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Plus, Minus, Play } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, downloadCSV } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';
import { RICH_WHEEL_PALETTE } from '@data/palettes';
import { SettingsPanel, HistoryPanel, HelpSteps, SpinnerStage } from '@shared';
import type { SpinnerMode } from '@shared';

export const NumberSpinner = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [min, setMin] = useLocalStorage('number_spinner_min', 1);
  const [max, setMax] = useLocalStorage('number_spinner_max', 10);
  const [mode, setMode] = useLocalStorage<SpinnerMode>('number_spinner_mode', 'wheel');
  const [history, setHistory] = useLocalStorage<SpinnerHistoryEntry[]>('number_spinner_history', []);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinTrigger, setSpinTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);

  const numSegments = Math.max(1, max - min + 1);
  const numbers = useMemo(
    () => Array.from({ length: numSegments }, (_, i) => min + i),
    [min, numSegments]
  );

  const resetStats = useCallback(() => {
    setHistory([]);
    setResetTrigger((prev) => prev + 1);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setHistory]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetStats,
    hasConfig: true,
  });

  useEffect(() => {
    setIsConfigOpen(false);
  }, [setIsConfigOpen]);

  const handleSpinComplete = useCallback(
    (winningNumber: number) => {
      setHistory((prev) => [{ value: winningNumber, time: new Date().toISOString() }, ...prev]);
    },
    [setHistory]
  );

  const handleRangeChange = (nextMin: number, nextMax: number) => {
    setMin(nextMin);
    setMax(nextMax);
    resetStats();
  };

  const handleDownload = () => {
    downloadCSV(history, 'spinner_results.csv');
  };

  const frequencies = useMemo(
    () =>
      history.reduce<Record<number, number>>((acc, curr) => {
        acc[curr.value] = (acc[curr.value] || 0) + 1;
        return acc;
      }, {}),
    [history]
  );

  const maxFrequency = useMemo(() => {
    const values = Object.values(frequencies);
    return values.length > 0 ? Math.max(...values) : 0;
  }, [frequencies]);

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full italic overflow-y-auto lg:overflow-hidden py-2 lg:py-0 custom-scrollbar">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'shared.config', defaultMessage: 'Config' })}
        side="left"
        compact
      >
        <RangeStepper
          min={min}
          max={max}
          isSpinning={isSpinning}
          onMinChange={(val) => handleRangeChange(val, max)}
          onMaxChange={(val) => handleRangeChange(min, val)}
        />
        {isMobile && (
          <button
            type="button"
            onClick={() => {
              setIsConfigOpen(false);
              setSpinTrigger((prev) => prev + 1);
            }}
            disabled={isSpinning}
            className="w-full py-4 bg-primary text-white rounded-2xl font-black text-lg uppercase tracking-[0.1em] active:scale-95 transition-all flex items-center justify-center gap-3 mt-4 italic border-4 border-white disabled:opacity-50 touch-manipulation"
          >
            <Play size={20} fill="currentColor" />
            <FormattedMessage id="namepicker.spin" defaultMessage="Spin" />
          </button>
        )}
      </SettingsPanel>

      <SpinnerStage
        items={numbers}
        colors={RICH_WHEEL_PALETTE}
        mode={mode}
        onModeChange={setMode}
        durationSec={4}
        jitterScale={1}
        canSpin={min < max && max - min <= 100}
        spinTrigger={spinTrigger}
        resetTrigger={resetTrigger}
        onSpinningChange={setIsSpinning}
        onSpinComplete={handleSpinComplete}
        wrapperClassName="min-h-[420px] lg:min-h-0"
        testIdPrefix="numberspinner"
      />

      {/* Side Panel */}
      <div className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4 pb-6 lg:pb-0 lg:h-full">
        {!isMobile && (
          <div className="glass-card rounded-main border-card border-white flex flex-col overflow-hidden shrink-0 italic">
            <div className="bg-slate-100/70 px-6 py-4 flex justify-between items-center shrink-0 border-b-card border-white">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-primary/70" size={14} />
                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-text mb-0 leading-none">
                  <FormattedMessage id="numberSpinner.analytics.title" defaultMessage="Statistics" />
                </h4>
              </div>
            </div>
            <div className="px-6 py-4">
              <div className="h-24 w-full flex items-end justify-between gap-1 relative">
                {numbers.map((num, i) => {
                  const freq = frequencies[num] || 0;
                  const height = maxFrequency > 0 ? (freq / maxFrequency) * 100 : 0;
                  return (
                    <div
                      key={num}
                      className="flex-1 flex flex-col items-center gap-1 group/bar h-full justify-end relative z-10"
                    >
                      <div className="w-full relative flex flex-col justify-end h-full">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${height}%` }}
                          className="w-full rounded-t-md relative group-hover/bar:brightness-110 transition-all"
                          style={{ backgroundColor: RICH_WHEEL_PALETTE[i % RICH_WHEEL_PALETTE.length] }}
                        >
                          {freq > 0 && (
                            <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[8px] font-black text-neutral-400 tabular-nums">
                              {freq}
                            </span>
                          )}
                        </motion.div>
                      </div>
                      <span className="text-[8px] font-black text-neutral-400 tabular-nums group-hover/bar:text-slate-900 transition-colors">
                        {num}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <HistoryPanel
          title={intl.formatMessage({ id: 'numberSpinner.history.title', defaultMessage: 'History' })}
          items={history}
          onClear={resetStats}
          onDownload={handleDownload}
          emptyMessage={intl.formatMessage({ id: 'numberSpinner.history.empty', defaultMessage: 'No spins yet' })}
          itemsPerPage={isMobile ? 4 : 8}
          listClassName="grid grid-cols-4 gap-4"
          className="flex-1 h-[240px] lg:h-auto shrink-0"
          reservePaginationSpace={isMobile}
          renderItem={(h, i) => (
            <motion.div
              key={`${h.time}-${i}`}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="h-12 rounded-xl bg-surface border-2 border-border flex items-center justify-center text-lg font-black text-primary hover:scale-105 transition-transform"
            >
              {h.value}
            </motion.div>
          )}
        />
      </div>
    </div>
  );
};

// Subcomponents
const RangeStepper: React.FC<RangeStepperProps> = ({
  min,
  max,
  isSpinning,
  onMinChange,
  onMaxChange,
}) => (
  <div className="flex flex-col gap-5">
    <div className="flex flex-col gap-2">
      <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">
        Min
      </label>
      <div className="flex items-center justify-between gap-3 bg-surface rounded-2xl border-2 border-border p-2">
        <button
          type="button"
          onClick={() => onMinChange(Math.max(0, min - 1))}
          className="w-11 h-11 rounded-xl border-2 border-border bg-surface-muted flex items-center justify-center text-text/70 hover:text-primary hover:border-primary/40 transition-all active:scale-90 touch-manipulation disabled:opacity-35"
          disabled={isSpinning || min <= 0}
          aria-label="Decrease minimum"
        >
          <Minus size={20} strokeWidth={4} />
        </button>
        <span
          data-testid="numberspinner-min-value"
          className="text-3xl font-black text-text tabular-nums min-w-[3rem] text-center"
        >
          {min}
        </span>
        <button
          type="button"
          onClick={() => {
            if (min < max - 1) onMinChange(min + 1);
          }}
          className="w-11 h-11 rounded-xl border-2 border-border bg-surface-muted flex items-center justify-center text-text/70 hover:text-primary hover:border-primary/40 transition-all active:scale-90 touch-manipulation disabled:opacity-35"
          disabled={isSpinning || min >= max - 1}
          aria-label="Increase minimum"
        >
          <Plus size={20} strokeWidth={4} />
        </button>
      </div>
    </div>

    <div className="flex flex-col gap-2">
      <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">
        Max
      </label>
      <div className="flex items-center justify-between gap-3 bg-surface rounded-2xl border-2 border-border p-2">
        <button
          type="button"
          onClick={() => {
            if (max > min + 1) onMaxChange(max - 1);
          }}
          className="w-11 h-11 rounded-xl border-2 border-border bg-surface-muted flex items-center justify-center text-text/70 hover:text-primary hover:border-primary/40 transition-all active:scale-90 touch-manipulation disabled:opacity-35"
          disabled={isSpinning || max <= min + 1}
          aria-label="Decrease maximum"
        >
          <Minus size={20} strokeWidth={4} />
        </button>
        <span
          data-testid="numberspinner-max-value"
          className="text-3xl font-black text-text tabular-nums min-w-[3rem] text-center"
        >
          {max}
        </span>
        <button
          type="button"
          onClick={() => {
            if (max < 100) onMaxChange(max + 1);
          }}
          className="w-11 h-11 rounded-xl border-2 border-border bg-surface-muted flex items-center justify-center text-text/70 hover:text-primary hover:border-primary/40 transition-all active:scale-90 touch-manipulation disabled:opacity-35"
          disabled={isSpinning || max >= 100}
          aria-label="Increase maximum"
        >
          <Plus size={20} strokeWidth={4} />
        </button>
      </div>
    </div>

    <div className="px-4 py-3 rounded-2xl bg-surface-muted border-2 border-border text-center">
      <span className="text-xs font-black uppercase tracking-widest text-neutral-400 tabular-nums">
        {min} – {max}
      </span>
    </div>
  </div>
);

// Static content
const HELP_CONTENT = (
  <HelpSteps prefix="numberSpinner" stepCount={4} title="" italic />
);

// Types
interface SpinnerHistoryEntry {
  value: number;
  time: string;
}

interface RangeStepperProps {
  min: number;
  max: number;
  isSpinning: boolean;
  onMinChange: (value: number) => void;
  onMaxChange: (value: number) => void;
}
