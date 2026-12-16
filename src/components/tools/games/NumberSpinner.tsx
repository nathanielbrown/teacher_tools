import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, useAnimation } from 'framer-motion';
import { BarChart3, Plus, Minus } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, downloadCSV } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';
import { RICH_WHEEL_PALETTE } from '@data/palettes';
import { ToolPanel, HistoryPanel, HelpSteps, SpinWheel } from '@shared';

export const NumberSpinner = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const controls = useAnimation();

  const [min, setMin] = useLocalStorage('number_spinner_min', 1);
  const [max, setMax] = useLocalStorage('number_spinner_max', 10);
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [history, setHistory] = useLocalStorage<SpinnerHistoryEntry[]>('number_spinner_history', []);

  const isMountedRef = useRef(true);
  const tickIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (tickIntervalRef.current) clearInterval(tickIntervalRef.current);
    };
  }, []);

  const numSegments = Math.max(1, max - min + 1);
  const numbers = useMemo(
    () => Array.from({ length: numSegments }, (_, i) => min + i),
    [min, numSegments]
  );
  const segmentAngle = 360 / numSegments;

  const resetStats = useCallback(() => {
    setHistory([]);
    setRotation(0);
    controls.set({ rotate: 0 });
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setHistory, controls]);

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetStats,
  });

  const spin = useCallback(async () => {
    if (isSpinning || min >= max || max - min > 100) return;

    setIsSpinning(true);

    const winningIndex = Math.floor(Math.random() * numbers.length);
    const winningNumber = numbers[winningIndex];

    const extraFullSpins = Math.floor(5 + Math.random() * 3) * 360;
    const segmentCenter = (winningIndex + 0.5) * segmentAngle;
    const randomOffset = (Math.random() - 0.5) * (segmentAngle * 0.7);

    const resetRotation = 360 - (rotation % 360);
    const targetFromZero = 360 - segmentCenter;

    const nextRotation = rotation + extraFullSpins + resetRotation + targetFromZero - randomOffset;
    setRotation(nextRotation);

    if (settings.soundTheme !== 'none') {
      let ticks = 0;
      tickIntervalRef.current = setInterval(() => {
        audioEngine.playTick(settings.soundTheme);
        ticks++;
        if (ticks > 25 && tickIntervalRef.current) {
          clearInterval(tickIntervalRef.current);
          tickIntervalRef.current = null;
        }
      }, 150);
    }

    await controls.start({
      rotate: nextRotation,
      transition: { duration: 4, ease: [0.15, 0.85, 0.15, 1] },
    });

    if (tickIntervalRef.current) {
      clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }

    if (!isMountedRef.current) return;

    setHistory((prev) => [{ value: winningNumber, time: new Date().toISOString() }, ...prev]);
    setIsSpinning(false);
    audioEngine.playSuccess(settings.soundTheme);
  }, [isSpinning, min, max, numbers, rotation, segmentAngle, settings.soundTheme, controls, setHistory]);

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
        baseWidth={isMobile ? 800 : 1000}
        baseHeight={isMobile ? 1000 : 800}
        fluid={true}
        className="p-0"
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
        <div className="flex-1 relative overflow-hidden flex flex-col items-center justify-center bg-surface border-4 border-border rounded-[4rem] m-4">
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
                <div className="w-24 h-24 lg:w-32 lg:h-32 bg-surface rounded-full border-[14px] border-border flex items-center justify-center">
                  <div className="w-10 h-10 lg:w-12 lg:h-12 bg-primary rounded-full border-4 border-white/30 flex items-center justify-center">
                    <div className="w-4 h-4 bg-surface/40 rounded-full animate-pulse" />
                  </div>
                </div>
              }
            />
          </div>
        </div>
      </ToolPanel>

      {/* Side Panel */}
      <div className="w-full lg:w-[400px] shrink-0 flex flex-col gap-4 pb-8 lg:pb-0 lg:h-full">
        {!isMobile && (
          <div className="bg-slate-50/80 backdrop-blur-xl rounded-[3rem] border-4 border-white flex flex-col overflow-hidden shrink-0 italic">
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
              onClick={() => onMinChange(Math.max(0, min - 1))}
              className="text-slate-300 hover:text-primary transition-all active:scale-90"
              disabled={isSpinning || min <= 0}
              aria-label="Decrease minimum"
            >
              <Minus size={20} strokeWidth={4} />
            </button>
            <span className="text-3xl font-black text-text tabular-nums min-w-[3rem] text-center">{min}</span>
            <button
              onClick={() => {
                if (min < max - 1) onMinChange(min + 1);
              }}
              className="text-slate-300 hover:text-primary transition-all active:scale-90"
              disabled={isSpinning || min >= max - 1}
              aria-label="Increase minimum"
            >
              <Plus size={20} strokeWidth={4} />
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[8px] font-black text-slate-300 uppercase tracking-widest ml-1">Max</label>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (max > min + 1) onMaxChange(max - 1);
              }}
              className="text-slate-300 hover:text-primary transition-all active:scale-90"
              disabled={isSpinning || max <= min + 1}
              aria-label="Decrease maximum"
            >
              <Minus size={20} strokeWidth={4} />
            </button>
            <span className="text-3xl font-black text-text tabular-nums min-w-[3rem] text-center">{max}</span>
            <button
              onClick={() => {
                if (max < 100) onMaxChange(max + 1);
              }}
              className="text-slate-300 hover:text-primary transition-all active:scale-90"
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
  <HelpSteps
    italic
    steps={[
      {
        id: 'numberSpinner.help.step1',
        defaultMessage: 'Set the minimum and maximum numbers in the sidebar.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'numberSpinner.help.step2',
        defaultMessage: 'Click the Spin button or the wheel itself to pick a number.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'numberSpinner.help.step3',
        defaultMessage: 'The results will be tracked in the history list.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'numberSpinner.help.step4',
        defaultMessage: 'You can download your results as a CSV file for math activities.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
    ]}
  />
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
