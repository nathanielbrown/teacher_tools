import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Circle,
  LayoutGrid,
  Hourglass,
  TimerReset,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useIntl, FormattedMessage } from 'react-intl';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { audioEngine, SOUND_OPTIONS, getNumericQueryParam, getQueryParam } from '@utils';
import { useLocalStorage, useIsMobile } from '@hooks';
import { ToolPanel, SettingsPanel, HelpSteps, SoundThemePicker } from '@shared';

export const CountDown = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [initialMinutes, setInitialMinutes] = useLocalStorage<number>('countdown_initial_minutes', 5);
  const [initialSeconds, setInitialSeconds] = useLocalStorage<number>('countdown_initial_seconds', 0);
  const [timeLeft, setTimeLeft] = useLocalStorage<number>('countdown_time_left', 300);
  const [totalTime, setTotalTime] = useLocalStorage<number>('countdown_total_time', 300);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [visualMode, setVisualMode] = useLocalStorage<string>('countdown_visual_mode', 'circle');
  const [soundOverride, setSoundOverride] = useLocalStorage<string>('countdown_sound_override', 'default');

  const hasAppliedQueryRef = useRef(false);
  useEffect(() => {
    if (hasAppliedQueryRef.current) return;
    hasAppliedQueryRef.current = true;
    const mParam = getNumericQueryParam('m', 0, 180);
    const sParam = getNumericQueryParam('s', 0, 59);
    const modeParam = getQueryParam('mode');
    const autostartParam = getQueryParam('autostart');

    if (mParam !== null || sParam !== null) {
      const nextMins = mParam ?? 0;
      const nextSecs = sParam ?? 0;
      const nextTotal = nextMins * 60 + nextSecs;
      if (nextTotal > 0) {
        setInitialMinutes(nextMins);
        setInitialSeconds(nextSecs);
        setTimeLeft(nextTotal);
        setTotalTime(nextTotal);
        setIsFinished(false);
        if (autostartParam === '1') {
          setIsRunning(true);
        }
      }
    } else if (autostartParam === '1' && timeLeft > 0) {
      setIsRunning(true);
    }

    if (modeParam && ['circle', 'grid', 'sand', 'rainbow'].includes(modeParam)) {
      setVisualMode(modeParam);
    }
  }, [setInitialMinutes, setInitialSeconds, setTimeLeft, setTotalTime, setVisualMode, timeLeft]);

  const reset = useCallback(() => {
    setIsRunning(false);
    setIsFinished(false);
    const newTotal = initialMinutes * 60 + initialSeconds;
    setTimeLeft(newTotal);
    setTotalTime(newTotal);
    setVisualMode('circle');
    setSoundOverride('default');
    audioEngine.playTick(settings.soundTheme);
  }, [
    initialMinutes,
    initialSeconds,
    settings.soundTheme,
    setTimeLeft,
    setTotalTime,
    setVisualMode,
    setSoundOverride,
  ]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: reset,
    hasConfig: true,
  });

  const toggle = useCallback(() => {
    if (isFinished) {
      const newTotal = initialMinutes * 60 + initialSeconds;
      setIsFinished(false);
      setTimeLeft(newTotal);
      setTotalTime(newTotal);
      setIsRunning(newTotal > 0);
      audioEngine.playTick(settings.soundTheme);
      return;
    }
    if (timeLeft > 0) {
      setIsRunning((prev) => !prev);
      audioEngine.playTick(settings.soundTheme);
    }
  }, [timeLeft, isFinished, initialMinutes, initialSeconds, setTimeLeft, setTotalTime, settings.soundTheme]);

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopHold = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => stopHold, [stopHold]);

  const startHold = useCallback(
    (stepFn: () => void) => {
      stopHold();
      stepFn();
      holdTimerRef.current = setTimeout(() => {
        holdIntervalRef.current = setInterval(stepFn, 100);
      }, 380);
    },
    [stopHold]
  );

  const applyPreset = (mins: number) => {
    setIsRunning(false);
    setIsFinished(false);
    setInitialMinutes(mins);
    setInitialSeconds(0);
    setTimeLeft(mins * 60);
    setTotalTime(mins * 60);
    audioEngine.playTick(settings.soundTheme);
  };

  useEffect(() => {
    if (!isRunning) return;

    if (timeLeft <= 0) {
      setIsRunning(false);
      setIsFinished(true);
      const activeTheme = soundOverride === 'default' ? settings.soundTheme : soundOverride;
      audioEngine.playAlarm(activeTheme);
      return;
    }

    const timeoutId = setTimeout(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [isRunning, timeLeft, settings.soundTheme, soundOverride, setTimeLeft]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!isRunning && !isFinished) {
        const newTotal = initialMinutes * 60 + initialSeconds;
        setTimeLeft((prev) => (prev !== newTotal ? newTotal : prev));
        setTotalTime((prev) => (prev !== newTotal ? newTotal : prev));
      }
    }, 0);
    return () => clearTimeout(timeout);
  }, [initialMinutes, initialSeconds, isRunning, isFinished, setTimeLeft, setTotalTime]);

  const renderVisualization = () => {
    const progress = totalTime > 0 ? ((totalTime - timeLeft) / totalTime) * 100 : 100;
    const remainingProgress = 100 - progress;

    if (visualMode === 'grid') {
      return (
        <div className="grid grid-cols-10 gap-1.5 w-full max-w-[260px] aspect-square bg-slate-50/50 p-6 rounded-card border-4 border-white group-hover:scale-105 transition-transform">
          {Array.from({ length: 100 }).map((_, i) => (
            <motion.div
              key={i}
              initial={{ scale: 1, opacity: 1 }}
              animate={{
                scale: 100 - i <= remainingProgress ? 1 : 0.2,
                opacity: 100 - i <= remainingProgress ? 1 : 0.1,
              }}
              className="bg-primary rounded-lg"
            />
          ))}
        </div>
      );
    }

    if (visualMode === 'circle') {
      const radius = 60;
      const circumference = 2 * Math.PI * radius;
      const strokeDashoffset = (remainingProgress / 100) * circumference;

      return (
        <div className="relative flex items-center justify-center bg-slate-50/50 p-7 rounded-full border-4 border-white group-hover:scale-105 transition-transform">
          <svg viewBox="0 0 160 160" className="transform -rotate-90 w-56 h-56">
            <circle cx="80" cy="80" r="60" stroke="#e2e8f0" strokeWidth="12" fill="transparent" opacity="0.3" />
            <motion.circle
              cx="80"
              cy="80"
              r="60"
              stroke={isFinished ? '#f43f5e' : '#6366f1'}
              strokeWidth="12"
              fill="transparent"
              strokeDasharray={circumference}
              strokeLinecap="round"
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset }}
              transition={{ ease: 'linear', duration: 1 }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="w-16 h-16 bg-surface/80 rounded-full flex items-center justify-center backdrop-blur-md">
              {isRunning ? <Pause size={32} className="text-primary" /> : <Play size={32} className="text-success ml-1" />}
            </div>
          </div>
        </div>
      );
    }

    if (visualMode === 'sand') {
      return (
        <div className="relative w-28 h-48 border-8 border-white rounded-card flex flex-col items-center overflow-hidden bg-slate-50/50 group-hover:scale-105 transition-transform">
          <div className="w-full h-1/2 border-b-4 border-white relative overflow-hidden flex items-end">
            <motion.div
              className="w-full bg-amber-400"
              initial={{ height: '100%' }}
              animate={{ height: `${remainingProgress}%` }}
              transition={{ ease: 'linear', duration: 1 }}
            />
          </div>
          <div className="w-full h-1/2 relative overflow-hidden">
            <motion.div
              className="w-full bg-amber-600 absolute bottom-0"
              initial={{ height: '0%' }}
              animate={{ height: `${progress}%` }}
              transition={{ ease: 'linear', duration: 1 }}
            />
          </div>
        </div>
      );
    }

    if (visualMode === 'rainbow') {
      const radius = 45;
      const circumference = 2 * Math.PI * radius;
      const strokeDashoffset = (progress / 100) * circumference;
      const hue = (remainingProgress / 100) * 360;

      return (
        <div className="relative flex items-center justify-center bg-slate-50/50 p-7 rounded-full border-4 border-white group-hover:scale-105 transition-transform">
          <svg viewBox="0 0 160 160" className="transform -rotate-90 w-56 h-56">
            <circle cx="80" cy="80" r={radius} stroke="#e2e8f0" strokeWidth="30" fill="transparent" opacity="0.3" />
            <motion.circle
              cx="80"
              cy="80"
              r={radius}
              stroke="currentColor"
              strokeWidth="30"
              fill="transparent"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: 0 }}
              animate={{ strokeDashoffset }}
              transition={{ ease: 'linear', duration: 1 }}
              style={{
                color: isFinished ? '#f43f5e' : `hsl(${hue}, 80%, 55%)`,
              }}
            />
          </svg>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full font-['Outfit'] select-none overflow-hidden relative">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'header.tooltip.config', defaultMessage: 'Configuration' })}
        compact
      >
        <div className="space-y-8">
          <div className="space-y-4">
            <label className="text-xs font-black text-neutral-400 uppercase tracking-widest block mb-2">
              <FormattedMessage id="countdown.settings.visual_mode" defaultMessage="Visual Mode" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              {VISUAL_MODES.map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => {
                    setVisualMode(mode.id);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`p-4 rounded-2xl border-4 transition-all flex flex-col items-center gap-2 italic ${
                    visualMode === mode.id
                      ? 'bg-primary border-indigo-400 text-white'
                      : 'bg-surface border-border text-slate-300 hover:border-primary/20'
                  }`}
                >
                  <mode.icon size={24} />
                  <span className="text-[10px] font-black uppercase tracking-widest">
                    <FormattedMessage id={`countdown.visual_mode.${mode.id}`} />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <SoundThemePicker
            value={soundOverride}
            options={SOUND_OPTIONS}
            label={<FormattedMessage id="countdown.settings.alarm_sound" defaultMessage="Alarm Sound" />}
            onChange={(soundId) => {
              setSoundOverride(soundId);
              if (soundId !== 'none') {
                audioEngine.playAlarm(soundId === 'default' ? settings.soundTheme : soundId);
              }
            }}
            getOptionLabel={(soundId) => (
              <FormattedMessage id={`countdown.sound.${soundId}`} defaultMessage={soundId} />
            )}
          />
        </div>
      </SettingsPanel>

      <ToolPanel contentClassName="select-none" baseWidth={isMobile ? 460 : 800} baseHeight={800} fluid={true} alignTop={isMobile}>
        <div className="flex-1 flex flex-col items-center justify-center gap-4 sm:gap-6 w-full h-full min-h-0 overflow-y-auto custom-scrollbar italic relative z-10 p-3 sm:p-5">
          <div className="flex flex-col items-center gap-4 sm:gap-6 w-full my-auto">
            <div
              onClick={toggle}
              className="flex items-center justify-center gap-3 sm:gap-10 shrink-0 cursor-pointer"
            >
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startHold(() => {
                      setIsFinished(false);
                      setInitialMinutes((m) => Math.min(99, m + 1));
                    });
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className={`min-w-[48px] min-h-[48px] flex items-center justify-center p-1 text-text/45 hover:text-primary active:text-primary transition-all touch-none ${isRunning ? 'opacity-0 pointer-events-none' : ''}`}
                  aria-label="Increase minutes"
                >
                  <ChevronUp size={40} strokeWidth={4} className="sm:w-12 sm:h-12" />
                </button>
                <div className="w-[125px] sm:w-[210px] text-center text-7xl sm:text-[9rem] lg:text-[10.5rem] font-black tabular-nums tracking-tighter leading-none text-text">
                  {Math.floor(timeLeft / 60).toString().padStart(2, '0')}
                </div>
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startHold(() => {
                      setIsFinished(false);
                      setInitialMinutes((m) => Math.max(0, m - 1));
                    });
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className={`min-w-[48px] min-h-[48px] flex items-center justify-center p-1 text-text/45 hover:text-primary active:text-primary transition-all touch-none ${isRunning ? 'opacity-0 pointer-events-none' : ''}`}
                  aria-label="Decrease minutes"
                >
                  <ChevronDown size={40} strokeWidth={4} className="sm:w-12 sm:h-12" />
                </button>
              </div>

              <div className="text-6xl sm:text-8xl font-black text-text/30 leading-none pb-2 sm:pb-4 animate-pulse">:</div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startHold(() => {
                      setIsFinished(false);
                      setInitialSeconds((s) => (s + 1) % 60);
                    });
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className={`min-w-[48px] min-h-[48px] flex items-center justify-center p-1 text-text/45 hover:text-primary active:text-primary transition-all touch-none ${isRunning ? 'opacity-0 pointer-events-none' : ''}`}
                  aria-label="Increase seconds"
                >
                  <ChevronUp size={40} strokeWidth={4} className="sm:w-12 sm:h-12" />
                </button>
                <div className="w-[125px] sm:w-[210px] text-center text-7xl sm:text-[9rem] lg:text-[10.5rem] font-black tabular-nums tracking-tighter leading-none text-text">
                  {(timeLeft % 60).toString().padStart(2, '0')}
                </div>
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    startHold(() => {
                      setIsFinished(false);
                      setInitialSeconds((s) => (s - 1 + 60) % 60);
                    });
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  className={`min-w-[48px] min-h-[48px] flex items-center justify-center p-1 text-text/45 hover:text-primary active:text-primary transition-all touch-none ${isRunning ? 'opacity-0 pointer-events-none' : ''}`}
                  aria-label="Decrease seconds"
                >
                  <ChevronDown size={40} strokeWidth={4} className="sm:w-12 sm:h-12" />
                </button>
              </div>
            </div>

            <div
              onClick={toggle}
              className="flex items-center justify-center w-full shrink-0 cursor-pointer group active:scale-95 transition-all"
            >
              {renderVisualization()}
            </div>

            {/* Primary Touch Controls & Quick Presets */}
            <div className="flex flex-col items-center gap-3 w-full">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggle}
                  disabled={!isFinished && timeLeft === 0}
                  className={`min-w-[64px] min-h-[56px] px-8 rounded-2xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-40 ${
                    isRunning
                      ? 'bg-warning-bg text-warning border-2 border-warning-border'
                      : isFinished
                      ? 'bg-emerald-500 text-white border-2 border-emerald-400'
                      : 'bg-primary text-white border-2 border-primary'
                  }`}
                  aria-label={isRunning ? 'Pause countdown' : isFinished ? 'Restart countdown' : 'Start countdown'}
                >
                  {isRunning ? (
                    <Pause size={22} fill="currentColor" />
                  ) : isFinished ? (
                    <RotateCcw size={22} strokeWidth={2.5} />
                  ) : (
                    <Play size={22} fill="currentColor" />
                  )}
                </button>
              </div>

              {!isRunning && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {[1, 2, 5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => applyPreset(mins)}
                      className={`min-h-[40px] px-4 py-1.5 rounded-xl border-2 text-xs font-black tabular-nums transition-all active:scale-95 ${
                        initialMinutes === mins && initialSeconds === 0
                          ? 'bg-primary/10 border-primary text-primary'
                          : 'bg-surface border-border text-text/60 hover:border-primary/40 hover:text-primary'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              )}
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
const VISUAL_MODES = [
  { id: 'circle', icon: Circle },
  { id: 'grid', icon: LayoutGrid },
  { id: 'sand', icon: Hourglass },
  { id: 'rainbow', icon: TimerReset },
];

const HELP_CONTENT = (
  <HelpSteps prefix="countdown" stepCount={4} italic />
);
