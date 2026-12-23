import React, { useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Plus, Minus } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, downloadCSV } from '@utils';
import { useLocalStorage, useIsMobile, useWheelSpin } from '@hooks';
import { RICH_WHEEL_PALETTE } from '@data/palettes';
import { ToolPanel, HistoryPanel, HelpSteps, SpinWheel } from '@shared';

export const NumberSpinner = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const { controls, isSpinning, rotation, spin: spinWheel, resetRotation } = useWheelSpin();

  const [min, setMin] = useLocalStorage('number_spinner_min', 1);
  const [max, setMax] = useLocalStorage('number_spinner_max', 10);
  const [history, setHistory] = useLocalStorage<SpinnerHistoryEntry[]>('number_spinner_history', []);

  const numSegments = Math.max(1, max - min + 1);
  const numbers = useMemo(
    () => Array.from({ length: numSegments }, (_, i) => min + i),
    [min, numSegments]
  );

  const resetStats = useCallback(() => {
    setHistory([]);
    resetRotation();
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setHistory, resetRotation]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetStats,
  });

  const spin = useCallback(() => {
    if (isSpinning || min >= max || max - min > 100) return;

    void spinWheel({
      itemCount: numbers.length,
      durationSec: 4,
      soundTheme: settings.soundTheme,
      jitterScale: 1,
      onComplete: (winningIndex) => {
        const winningNumber = numbers[winningIndex];
        setHistory((prev) => [{ value: winningNumber, time: new Date().toISOString() }, ...prev]);
      },
    });
  }, [isSpinning, min, max, numbers, spinWheel, settings.soundTheme, setHistory]);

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
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 h-full w-full italic overflow-y-auto lg:overflow-hidden px-0 lg:px-0 py-4 lg:py-0 custom-scrollbar">
      <ToolPanel
        baseWidth={isMobile ? 420 : 1000}
        baseHeight={isMobile ? 760 : 800}
        fluid={true}
        wrapperClassName="min-h-[380px] lg:min-h-0"
        alignTop={isMobile}
      >
        <RangeStepper
          min={min}
          max={max}
          isSpinning={isSpinning}
          onMinChange={(val) => {
            setMin(val);
            resetStats();
          }}
          onMaxChange={(val) => {
            setMax(val);
            resetStats();
          }}
          className={
            isMobile
              ? 'relative w-full px-6 py-2 flex justify-start items-end z-20'
              : 'absolute bottom-10 left-10 z-20 flex justify-start items-end'
          }
        />

        {/* Main Spinner Stage */}
        <div className="flex-1 relative overflow-hidden flex flex-col items-center justify-center bg-surface border-4 border-border rounded-card m-4">
          <div className="tool-grid-bg opacity-30 pointer-events-none" />

          <div className="relative w-full max-w-[550px] lg:max-w-[700px] aspect-square flex items-center justify-center z-10 p-8">
            <SpinWheel
              items={numbers}
              colors={RICH_WHEEL_PALETTE}
              rotation={rotation}
              animateControls={controls}
              onClick={spin}
              sizeClassName="w-full h-full"
              centerHub={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    spin();
                  }}
                  disabled={isSpinning}
                  aria-label="Spin"
                  className="w-20 h-20 lg:w-32 lg:h-32 bg-surface rounded-full border-[10px] lg:border-[14px] border-border flex items-center justify-center active:scale-95 transition-transform touch-manipulation"
                >
                  <div className="w-9 h-9 lg:w-12 lg:h-12 bg-primary rounded-full border-4 border-white/30 flex items-center justify-center">
                    <div className="w-3.5 h-3.5 bg-surface/40 rounded-full animate-pulse" />
                  </div>
                </button>
              }
            />
          </div>
        </div>
      </ToolPanel>

      {/* Side Panel */}
      <div className="w-full lg:w-[400px] shrink-0 flex flex-col gap-4 pb-8 lg:pb-0 lg:h-full">
        {!isMobile && (
          <div className="bg-slate-50/80 backdrop-blur-xl rounded-card border-4 border-white flex flex-col overflow-hidden shrink-0 italic">
            <div className="bg-surface/80 backdrop-blur-sm px-8 py-3 flex justify-between items-center shrink-0 border-b-4 border-white">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-primary/70" size={14} />
                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-text mb-0 leading-none">
                  <FormattedMessage id="numberSpinner.analytics.title" defaultMessage="Statistics" />
                </h4>
              </div>
            </div>
            <div className="px-8 py-4">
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
              className="h-12 lg:h-12 rounded-xl bg-surface border-2 border-border flex items-center justify-center text-lg font-black text-primary hover:scale-105 transition-transform"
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
  className,
}) => (
  <div className={className}>
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-black text-neutral-400 uppercase tracking-widest ml-1">
        <FormattedMessage id="shared.config" defaultMessage="Config" />
      </label>
      <div className="flex gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-[8px] font-black text-slate-300 uppercase tracking-widest ml-1">Min</label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onMinChange(Math.max(0, min - 1))}
              className="w-11 h-11 rounded-xl border-2 border-border bg-surface-muted flex items-center justify-center text-text/70 hover:text-primary hover:border-primary/40 transition-all active:scale-90 touch-manipulation disabled:opacity-35"
              disabled={isSpinning || min <= 0}
              aria-label="Decrease minimum"
            >
              <Minus size={20} strokeWidth={4} />
            </button>
            <span className="text-2xl lg:text-3xl font-black text-text tabular-nums min-w-[2.5rem] text-center">{min}</span>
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
        <div className="flex flex-col gap-1">
          <label className="text-[8px] font-black text-slate-300 uppercase tracking-widest ml-1">Max</label>
          <div className="flex items-center gap-2">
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
            <span className="text-2xl lg:text-3xl font-black text-text tabular-nums min-w-[2.5rem] text-center">{max}</span>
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
      </div>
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
  className: string;
}
