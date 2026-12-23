import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  RefreshCcw,
  Volume2 as VolumeIcon,
} from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps } from '@shared';
import { useLocalStorage, useIsMobile, useAnimationFrame } from '@hooks';

export const SoundLevel: React.FC = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [volume, setVolume] = useState(0);
  const [avgVolume, setAvgVolume] = useState(0);
  const [threshold, setThreshold] = useState(60);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [alarmMode, setAlarmMode] = useLocalStorage<'mute' | 'alarm' | 'child'>(
    'soundlevel_alarm_mode',
    'alarm'
  );

  const gaugeSvgRef = useRef<SVGSVGElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef(true);
  const lastVolumeRef = useRef(0);
  const volumeBufferRef = useRef<number[]>([]);
  const lastAlarmTimeRef = useRef<number>(0);

  const releaseAudioResources = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioContextRef.current) {
      if (audioContextRef.current.state !== 'closed') {
        void audioContextRef.current.close();
      }
      audioContextRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  const stopMonitoring = useCallback(() => {
    releaseAudioResources();
    setIsMonitoring(false);
    setVolume(0);
    setAvgVolume(0);
    lastVolumeRef.current = 0;
    volumeBufferRef.current = [];
  }, [releaseAudioResources]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      releaseAudioResources();
    };
  }, [releaseAudioResources]);

  const updateVolume = useCallback(() => {
    if (!analyserRef.current) return;

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i];
    }
    const average = sum / dataArray.length;
    const currentFrameVolume = Math.min(100, Math.round((average / 128) * 100));

    const alpha = 0.15;
    const smoothedVolume = currentFrameVolume * alpha + lastVolumeRef.current * (1 - alpha);
    lastVolumeRef.current = smoothedVolume;

    volumeBufferRef.current.push(smoothedVolume);
    if (volumeBufferRef.current.length > 120) {
      volumeBufferRef.current.shift();
    }
    const currentRollingAvg =
      volumeBufferRef.current.reduce((a, b) => a + b, 0) / volumeBufferRef.current.length;

    const roundedSmoothed = Math.round(smoothedVolume);
    setVolume(roundedSmoothed);
    setAvgVolume(Math.round(currentRollingAvg));

    if (isMonitoring && alarmMode !== 'mute' && roundedSmoothed >= threshold) {
      const nowMs = Date.now();
      if (nowMs - lastAlarmTimeRef.current > 1500) {
        lastAlarmTimeRef.current = nowMs;
        if (alarmMode === 'alarm') {
          audioEngine.playAlarm(settings.soundTheme || 'classic');
        } else if (alarmMode === 'child') {
          audioEngine.playChildAlarm(settings.soundTheme || 'classic');
        }
      }
    }
  }, [isMonitoring, alarmMode, threshold, settings.soundTheme]);

  useAnimationFrame(updateVolume, isMonitoring);

  const startMonitoring = async () => {
    try {
      releaseAudioResources();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const context = new AudioCtx();
      audioContextRef.current = context;

      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      analyserRef.current = analyser;

      setIsMonitoring(true);
      setPermissionError(null);
      audioEngine.playTick(settings.soundTheme);
    } catch (err: unknown) {
      console.warn('Microphone access issue:', err);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setPermissionError('Microphone not found.');
      } else if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setPermissionError('Microphone access denied.');
      } else {
        setPermissionError('Could not start microphone.');
      }
    }
  };

  const helpContent = useMemo(
    () => <HelpSteps titleId="soundlevel.help.title" steps={HELP_STEPS} />,
    []
  );

  useToolHeader({
    help: helpContent,
    onReset: stopMonitoring,
    actions: null,
  });

  useEffect(() => {
    if (!isDragging) return;

    const handleGlobalPointerMove = (e: PointerEvent) => {
      const gauge = gaugeSvgRef.current;
      if (!gauge) return;
      const rect = gauge.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      let angle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI) + 90;
      angle = (angle + 360) % 360;
      const newThreshold = Math.max(5, Math.min(100, Math.round(angle / 3.6)));
      setThreshold(newThreshold);
    };

    const handleGlobalPointerEnd = () => {
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handleGlobalPointerMove);
    window.addEventListener('pointerup', handleGlobalPointerEnd);
    window.addEventListener('pointercancel', handleGlobalPointerEnd);

    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerEnd);
      window.removeEventListener('pointercancel', handleGlobalPointerEnd);
    };
  }, [isDragging]);

  const status: VolumeStatus =
    volume >= threshold ? 'danger' : avgVolume >= threshold * 0.8 ? 'warning' : 'ok';

  return (
    <div className="flex gap-8 h-full w-full italic">
      <ToolPanel baseWidth={isMobile ? 400 : 800} baseHeight={800} fluid={isMobile}>
        <div
          className={`w-full h-full flex flex-col items-center justify-center relative overflow-hidden ${
            isDragging ? 'cursor-grabbing' : ''
          }`}
        >
          <AnimatePresence>
            {status === 'danger' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-rose-600/5 backdrop-blur-[2px] animate-pulse pointer-events-none"
              />
            )}
          </AnimatePresence>

          <div className="relative w-full max-w-[320px] md:max-w-xl aspect-square flex items-center justify-center z-10">
            <svg
              ref={gaugeSvgRef}
              className="absolute w-[92%] h-[92%] left-[4%] top-[4%] overflow-visible touch-none"
              viewBox="0 0 100 100"
            >
              <circle cx="50" cy="50" r="45" fill="none" stroke="#f1f5f9" strokeWidth="8" />

              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="4"
                strokeDasharray="282.7"
                strokeDashoffset={282.7 - (282.7 * avgVolume) / 100}
                className="transition-all duration-300 -rotate-90 origin-center opacity-50"
              />

              <motion.circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke={
                  status === 'danger' ? '#f43f5e' : status === 'warning' ? '#f59e0b' : '#10b981'
                }
                strokeWidth="8"
                strokeDasharray="282.7"
                strokeDashoffset={282.7}
                animate={{ strokeDashoffset: 282.7 - (282.7 * volume) / 100 }}
                transition={{ type: 'spring', damping: 20, stiffness: 60 }}
                className="-rotate-90 origin-center"
              />

              <g
                className={`threshold-handle cursor-grab active:cursor-grabbing touch-none ${
                  isDragging ? '' : 'transition-transform duration-200'
                }`}
                transform={`rotate(${threshold * 3.6}, 50, 50)`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore in environments without pointer capture
                  }
                  setIsDragging(true);
                }}
              >
                <line
                  x1="50"
                  y1="2"
                  x2="50"
                  y2="10"
                  stroke="#6366f1"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx="50" cy="3" r="4" fill="#6366f1" />
                <circle cx="50" cy="3" r="15" fill="#6366f1" fillOpacity="0.1" />
              </g>
            </svg>

            <div className="relative z-10 flex flex-col items-center gap-2 sm:gap-8 bg-surface rounded-full w-[62%] h-[62%] border-8 border-white justify-center p-2 sm:p-6">
              <motion.div
                animate={{ scale: status === 'danger' ? [1, 1.1, 1] : 1 }}
                transition={{ repeat: Infinity, duration: 0.5 }}
                className={`p-3 sm:p-8 rounded-card ${
                  status === 'danger'
                    ? 'bg-caution-bg text-caution'
                    : status === 'warning'
                      ? 'bg-warning-bg text-warning'
                      : 'bg-success-bg text-success'
                }`}
              >
                {status === 'danger' ? (
                  <ShieldAlert size={isMobile ? 32 : 60} strokeWidth={1.5} />
                ) : status === 'warning' ? (
                  <AlertTriangle size={isMobile ? 32 : 60} strokeWidth={1.5} />
                ) : (
                  <ShieldCheck size={isMobile ? 32 : 60} strokeWidth={1.5} />
                )}
              </motion.div>

              <div className="text-center">
                <h3
                  className={`text-5xl sm:text-8xl font-black tabular-nums leading-none tracking-tighter italic ${
                    status === 'danger'
                      ? 'text-caution'
                      : status === 'warning'
                        ? 'text-warning'
                        : 'text-text'
                  }`}
                >
                  {volume}
                </h3>
                <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em] sm:tracking-[0.4em] mt-1 sm:mt-2">
                  <FormattedMessage id={`soundlevel.status.${status}`} />
                </p>
              </div>
            </div>
          </div>

          <AnimatePresence>
            {!isMonitoring && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-surface/60 backdrop-blur-2xl flex items-center justify-center z-[100] p-4"
              >
                <div className="text-center space-y-6 sm:space-y-8 p-6 sm:p-12 bg-surface rounded-card border-8 border-border max-w-sm w-full">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 bg-background rounded-card flex items-center justify-center mx-auto text-slate-300">
                    <VolumeIcon size={36} strokeWidth={1} />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-xl sm:text-2xl font-black text-text uppercase tracking-tighter italic leading-none">
                      <FormattedMessage id="soundlevel.status.inactive" />
                    </h2>
                  </div>
                  <button
                    onClick={startMonitoring}
                    className="flex items-center justify-center gap-3 w-full h-16 sm:h-20 bg-primary text-white rounded-card font-black uppercase tracking-[0.2em] text-xs hover:bg-dark-bg transition-all active:scale-95"
                  >
                    <Mic size={20} strokeWidth={3} />{' '}
                    <FormattedMessage id="soundlevel.status.initialize" />
                  </button>
                </div>
              </motion.div>
            )}

            {permissionError && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute inset-0 bg-surface/80 backdrop-blur-2xl flex items-center justify-center z-[110] p-4 sm:p-12"
              >
                <div className="text-center space-y-6 sm:space-y-8 p-6 sm:p-12 bg-surface rounded-card border-[8px] sm:border-[16px] border-rose-50 max-w-lg w-full">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 bg-caution-bg text-caution rounded-card flex items-center justify-center mx-auto">
                    <AlertTriangle size={40} strokeWidth={2} />
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-2xl sm:text-3xl font-black text-text uppercase tracking-tighter italic">
                      Error
                    </h3>
                    <p className="text-neutral-400 uppercase tracking-widest text-xs font-black leading-relaxed">
                      {permissionError}
                    </p>
                  </div>
                  <button
                    onClick={startMonitoring}
                    className="flex items-center justify-center gap-3 w-full h-16 sm:h-20 bg-dark-bg text-white rounded-card font-black uppercase tracking-[0.2em] text-xs hover:bg-rose-600 transition-all active:scale-95"
                  >
                    <RefreshCcw size={20} strokeWidth={3} />{' '}
                    <FormattedMessage id="soundlevel.status.initialize" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Quick Alarm Mode Selector (in normal flex flow so it never overlaps on short screens) */}
          <div className="mt-4 z-20 flex flex-wrap justify-center gap-1.5 sm:gap-2 p-1.5 bg-background border-2 border-white rounded-[2rem]">
            {ALARM_MODES.map((mode) => (
              <button
                key={mode.id}
                onClick={() => {
                  setAlarmMode(mode.id);
                  audioEngine.playTick(settings.soundTheme);
                  if (mode.id === 'child') {
                    audioEngine.playChildAlarm(settings.soundTheme || 'classic');
                  } else if (mode.id === 'alarm') {
                    audioEngine.playAlarm(settings.soundTheme);
                  }
                }}
                className={`min-h-[40px] py-2 px-4 rounded-[1.5rem] transition-all font-black text-xs sm:text-[10px] uppercase tracking-wider text-center truncate ${
                  alarmMode === mode.id
                    ? 'bg-primary text-white'
                    : 'text-neutral-400 hover:text-slate-600'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

// Static Content
const ALARM_MODES = [
  { id: 'mute', label: 'Mute' },
  { id: 'alarm', label: 'Alarm' },
  { id: 'child', label: 'Child Alarm' },
] as const;

const HELP_STEPS = [
  {
    id: 'soundlevel.help.step1',
    defaultMessage: 'Click <b>Start</b> to allow the microphone to listen.',
    badgeClassName: 'bg-primary/5 text-primary',
  },
  {
    id: 'soundlevel.help.step2',
    defaultMessage: 'Drag the <b>Purple Circle</b> to set the noise limit.',
    badgeClassName: 'bg-primary/5 text-primary',
  },
  {
    id: 'soundlevel.help.step3',
    defaultMessage: "If it's too loud, the circle will turn <b>Red</b>.",
    badgeClassName: 'bg-primary/5 text-primary',
  },
  {
    id: 'soundlevel.help.step4',
    defaultMessage: 'Try to keep the sound level in the <b>Green</b>!',
    badgeClassName: 'bg-primary/5 text-primary',
  },
];

// Types
type VolumeStatus = 'ok' | 'warning' | 'danger';


