import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Flag,
  History as HistoryIcon,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useIntl, FormattedMessage } from 'react-intl';
import { ToolPanel, SettingsPanel, HistoryPanel, HelpSteps, SettingsToggle, SoundThemePicker } from '@shared';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine, SOUND_THEMES, formatStopwatchTime, downloadCSV } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';

export const StopWatch = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [laps, setLaps] = useLocalStorage<LapEntry[]>('stopwatch_laps', []);
  const [isMuted, setIsMuted] = useLocalStorage('stopwatch_is_muted', false);
  const [tickSound, setTickSound] = useLocalStorage('stopwatch_sound', 'classic');
  const [isHistoryVisible, setIsHistoryVisible] = useLocalStorage('stopwatch_history_visible', true);

  const lastTickRef = useRef(0);

  const reset = useCallback(() => {
    setIsRunning(false);
    setTime(0);
    setLaps([]);
    setIsMuted(false);
    setTickSound('classic');
    lastTickRef.current = 0;
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme, setLaps, setIsMuted, setTickSound]);

  const addLap = useCallback(() => {
    if (time === 0) return;
    const newLap: LapEntry = {
      id: Date.now(),
      time,
      timestamp: new Date().toLocaleTimeString(),
      difference: laps.length > 0 ? time - laps[0].time : time,
    };
    setLaps((prev) => [newLap, ...prev]);
    audioEngine.playTick(tickSound);
  }, [time, laps, setLaps, tickSound]);

  const historyToggleAction = useMemo(
    () => (
      <button
        onClick={() => setIsHistoryVisible((prev) => !prev)}
        className={`p-2.5 rounded-[1rem] transition-all duration-300 ${
          isHistoryVisible
            ? 'bg-primary text-white'
            : 'text-primary bg-primary/5 hover:bg-primary/10'
        }`}
        title="Toggle History"
      >
        <HistoryIcon size={20} strokeWidth={2.5} />
      </button>
    ),
    [isHistoryVisible, setIsHistoryVisible]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: reset,
    hasConfig: true,
    actions: historyToggleAction,
  });

  useEffect(() => {
    if (!isRunning) return;

    const intervalId = setInterval(() => {
      setTime((prev) => {
        const newTime = prev + 10;
        if (Math.floor(newTime / 1000) > lastTickRef.current) {
          if (!isMuted) audioEngine.playTick(tickSound);
          lastTickRef.current = Math.floor(newTime / 1000);
        }
        return newTime;
      });
    }, 10);

    return () => clearInterval(intervalId);
  }, [isRunning, tickSound, isMuted]);

  const toggle = () => {
    setIsRunning((prev) => !prev);
    audioEngine.playTick(tickSound);
    if (!isRunning) {
      lastTickRef.current = Math.floor(time / 1000);
    }
  };

  const exportLaps = () => {
    const data = laps.map((lap, index) => ({
      Lap: laps.length - index,
      Time: formatStopwatchTime(lap.time),
      Split: formatStopwatchTime(lap.difference),
      Timestamp: lap.timestamp,
    }));
    downloadCSV(data, 'stopwatch_telemetry.csv');
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full italic overflow-hidden relative">
      <AnimatePresence>
        {(isHistoryVisible || isConfigOpen) && (
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-[100] p-4 bg-slate-100/60 backdrop-blur-xl lg:relative lg:inset-auto lg:z-auto lg:p-0 lg:bg-transparent lg:backdrop-blur-none lg:w-[320px] lg:h-full flex flex-col gap-8 italic overflow-hidden shrink-0"
          >
            <SettingsPanel
              isOpen={isConfigOpen}
              onClose={() => setIsConfigOpen(false)}
              className="shrink-0 lg:h-fit"
              compact
            >
              <div className="space-y-4">
                <SettingsToggle
                  label={<FormattedMessage id="stopwatch.settings.mute" defaultMessage="Mute" />}
                  isOn={isMuted}
                  onToggle={() => setIsMuted(!isMuted)}
                  icon={
                    <div className={`p-1.5 rounded-lg ${isMuted ? 'bg-caution-bg text-caution' : 'bg-primary/5 text-primary'}`}>
                      {isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    </div>
                  }
                />

                <SoundThemePicker
                  value={tickSound}
                  options={SOUND_THEMES}
                  label={<FormattedMessage id="stopwatch.settings.tick_sound" defaultMessage="Tick Sound" />}
                  onChange={(theme) => {
                    setTickSound(theme);
                    audioEngine.playTick(theme);
                  }}
                  getOptionLabel={(theme) => (
                    <FormattedMessage id={`stopwatch.sound.${theme}`} defaultMessage={theme} />
                  )}
                />
              </div>
            </SettingsPanel>

            {isHistoryVisible && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <HistoryPanel
                  title={intl.formatMessage({ id: 'stopwatch.history.title', defaultMessage: 'Laps' })}
                  icon={HistoryIcon}
                  items={laps}
                  onClear={() => setLaps([])}
                  onDownload={exportLaps}
                  onClose={isMobile ? () => setIsHistoryVisible(false) : undefined}
                  emptyMessage={intl.formatMessage({ id: 'stopwatch.history.empty', defaultMessage: 'No laps yet' })}
                  renderItem={(lap, index) => (
                    <motion.div
                      key={lap.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="p-4 bg-surface/80 backdrop-blur-sm border-2 border-white rounded-[2rem] flex items-center justify-between group hover:border-primary/20 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center text-xs font-black text-neutral-400 group-hover:bg-primary/5 group-hover:text-primary shrink-0">
                          {laps.length - index}
                        </div>
                        <div>
                          <div className="text-2xl font-black text-text tabular-nums tracking-tighter">
                            {formatStopwatchTime(lap.time)}
                          </div>
                          <div className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
                            +{formatStopwatchTime(lap.difference)}
                          </div>
                        </div>
                      </div>
                      <div className="text-[10px] font-black text-slate-300 uppercase tracking-tighter">
                        {lap.timestamp}
                      </div>
                    </motion.div>
                  )}
                />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <ToolPanel className="flex-1 font-['Outfit'] select-none" baseWidth={isMobile ? 800 : 1100} baseHeight={800} fluid={false}>
        <div className="flex flex-col items-center justify-center gap-8 w-full italic relative z-10">
          <div className="bg-surface rounded-[3rem] border-4 border-white flex items-center justify-center py-12 px-16 gap-10 relative overflow-hidden">
            <div className="flex items-center gap-6 relative z-10">
              <div className="flex flex-col items-center">
                <div className="text-[12rem] font-black tabular-nums tracking-tighter leading-none text-text italic">
                  {Math.floor(time / 60000).toString().padStart(2, '0')}
                </div>
              </div>

              <div className="text-8xl font-black text-primary animate-pulse">:</div>

              <div className="flex flex-col items-center">
                <div className="text-[12rem] font-black tabular-nums tracking-tighter leading-none text-primary italic">
                  {Math.floor((time % 60000) / 1000).toString().padStart(2, '0')}
                </div>
              </div>

              <div className="text-8xl font-black text-slate-300">:</div>

              <div className="flex flex-col items-center self-end pb-4">
                <div className="text-[8rem] font-black tabular-nums tracking-tighter leading-none text-caution italic">
                  {Math.floor((time % 1000) / 10).toString().padStart(2, '0')}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-8">
            <button
              onClick={toggle}
              className={`w-44 h-44 rounded-[2.5rem] flex items-center justify-center transition-all active:scale-95 border-[10px] ${
                isRunning
                  ? 'bg-rose-600 text-white border-rose-500/30 hover:bg-rose-700'
                  : 'bg-primary text-white border-indigo-500/30 hover:bg-primary/90 hover:border-indigo-600'
              }`}
              aria-label={isRunning ? 'Pause stopwatch' : 'Start stopwatch'}
            >
              {isRunning ? (
                <Pause size={64} fill="currentColor" strokeWidth={0} />
              ) : (
                <Play size={64} fill="currentColor" strokeWidth={0} className="ml-2" />
              )}
            </button>

            <div className="flex flex-col gap-4">
              <button
                onClick={addLap}
                disabled={time === 0}
                className="w-24 h-24 rounded-[1.5rem] bg-surface border-4 border-border flex items-center justify-center text-neutral-400 hover:text-blue-600 hover:border-blue-100 transition-all active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="Record lap"
              >
                <Flag size={32} strokeWidth={3} />
              </button>
              <button
                onClick={reset}
                className="w-24 h-24 rounded-[1.5rem] bg-surface border-4 border-border flex items-center justify-center text-neutral-400 hover:text-caution hover:border-caution-border transition-all active:scale-90"
                aria-label="Reset stopwatch"
              >
                <RotateCcw size={32} strokeWidth={3} />
              </button>
            </div>
          </div>
        </div>
      </ToolPanel>

      <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-caution-bg rounded-full blur-[150px] opacity-40 -z-10 pointer-events-none" />
    </div>
  );
};

// Static content
const HELP_CONTENT = (
  <HelpSteps
    titleId="stopwatch.help.title"
    titleDefault="Stopwatch"
    italic
    steps={[
      {
        id: 'stopwatch.help.step1',
        defaultMessage: 'Click the <b>Main Button</b> to start or pause the stopwatch.',
      },
      {
        id: 'stopwatch.help.step2',
        defaultMessage: 'Use the <b>Flag Icon</b> to record a lap point.',
      },
      {
        id: 'stopwatch.help.step3',
        defaultMessage: 'The <b>History</b> on the left shows your lap times.',
        badgeClassName: 'bg-caution-bg text-caution',
      },
    ]}
  />
);

// Types
interface LapEntry {
  id: number;
  time: number;
  timestamp: string;
  difference: number;
}
