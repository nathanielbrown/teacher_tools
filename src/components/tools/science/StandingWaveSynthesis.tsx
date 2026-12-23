import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { Activity, Waves, Zap, Sliders } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import {
  HelpSteps,
  SettingsPanel,
  SettingsToggle,
  RangeSlider,
  PlayPauseHeaderButton,
  ToolPanel,
} from '@shared';
import { useAnimationFrame, useCanvasResize, getCanvasPoint, useIsMobile } from '@hooks';
import {
  MIN_STRING_LENGTH,
  MAX_STRING_LENGTH,
  calculateStandingWaveMetrics,
  getHarmonicFrequency,
  getCanvasGeometry,
  pxToStringLength,
  drawStandingWaveCanvas,
} from './StandingWaveSynthesis/simulation';

const HARMONIC_PRESETS = [1, 2, 3, 4, 5] as const;

export const StandingWaveSynthesis: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [frequency, setFrequency] = useState(2.0);
  const [amplitude, setAmplitude] = useState(40);
  const [waveSpeed, setWaveSpeed] = useState(2.0);
  const [stringLengthMeters, setStringLengthMeters] = useState(1.0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showComponents, setShowComponents] = useState(true);
  const [showTrace, setShowTrace] = useState(true);
  const [slowMotion, setSlowMotion] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 900, height: 380 });
  const isDraggingRef = useRef(false);
  const timeRef = useRef(0);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const simRef = useRef({
    frequency,
    amplitude,
    waveSpeed,
    stringLengthMeters,
    isPlaying,
    showComponents,
    showTrace,
    slowMotion,
    isDark: settings.theme === 'dark',
  });

  useEffect(() => {
    simRef.current = {
      frequency,
      amplitude,
      waveSpeed,
      stringLengthMeters,
      isPlaying,
      showComponents,
      showTrace,
      slowMotion,
      isDark: settings.theme === 'dark',
    };
  }, [
    frequency,
    amplitude,
    waveSpeed,
    stringLengthMeters,
    isPlaying,
    showComponents,
    showTrace,
    slowMotion,
    settings.theme,
  ]);

  const metrics = useMemo(
    () =>
      calculateStandingWaveMetrics({
        frequency,
        waveSpeed,
        stringLengthMeters,
      }),
    [frequency, waveSpeed, stringLengthMeters]
  );

  const resetExperiment = useCallback(() => {
    setFrequency(2.0);
    setAmplitude(40);
    setWaveSpeed(2.0);
    setStringLengthMeters(1.0);
    setIsPlaying(true);
    setShowComponents(true);
    setShowTrace(true);
    setSlowMotion(false);
    timeRef.current = 0;
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const headerActions = useMemo(
    () => (
      <PlayPauseHeaderButton
        isPaused={!isPlaying}
        onToggle={() => {
          setIsPlaying((prev) => !prev);
          audioEngine.playTick(soundThemeRef.current);
        }}
        pausedLabel={<FormattedMessage id="standingwave.action.live" defaultMessage="Live" />}
        runningLabel={<FormattedMessage id="standingwave.action.freeze" defaultMessage="Freeze" />}
      />
    ),
    [isPlaying]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetExperiment,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvasSizeRef.current;
    const sim = simRef.current;
    drawStandingWaveCanvas(
      ctx,
      width,
      height,
      timeRef.current,
      {
        frequency: sim.frequency,
        amplitude: sim.amplitude,
        waveSpeed: sim.waveSpeed,
        stringLengthMeters: sim.stringLengthMeters,
      },
      {
        showComponents: sim.showComponents,
        showTrace: sim.showTrace,
        isDark: sim.isDark,
        isDraggingHandle: isDraggingRef.current,
      }
    );
  }, []);

  const handleResize = useCallback(
    (width: number, height: number) => {
      if (width < 40 || height < 40) return;
      canvasSizeRef.current = { width, height };
      renderCanvas();
    },
    [renderCanvas]
  );

  useCanvasResize(canvasRef, stageRef, handleResize);

  const tick = useCallback(
    (deltaMs: number) => {
      const sim = simRef.current;
      const dtSec = Math.min(deltaMs, 50) / 1000;
      if (sim.isPlaying) {
        timeRef.current += sim.slowMotion ? dtSec * 0.25 : dtSec;
      }
      renderCanvas();
    },
    [renderCanvas]
  );

  useAnimationFrame(tick, true);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = canvasSizeRef.current;
    const geo = getCanvasGeometry(width, height, simRef.current.stringLengthMeters);
    const pt = getCanvasPoint(e.clientX, e.clientY, canvas);

    if (Math.abs(pt.x - geo.endX) <= 36) {
      isDraggingRef.current = true;
      if (typeof canvas.setPointerCapture === 'function') {
        canvas.setPointerCapture(e.pointerId);
      }
      const nextLen = pxToStringLength(pt.x, width, height);
      setStringLengthMeters(nextLen);
      audioEngine.playTick(soundThemeRef.current);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = canvasSizeRef.current;
    const pt = getCanvasPoint(e.clientX, e.clientY, canvas);
    setStringLengthMeters(pxToStringLength(pt.x, width, height));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (
      canvas &&
      typeof canvas.hasPointerCapture === 'function' &&
      canvas.hasPointerCapture(e.pointerId)
    ) {
      canvas.releasePointerCapture(e.pointerId);
    }
    isDraggingRef.current = false;
  };

  const applyHarmonicPreset = (n: number) => {
    const targetFreq = getHarmonicFrequency(n, waveSpeed, stringLengthMeters);
    const clampedFreq = Math.max(0.5, Math.min(6.0, Number(targetFreq.toFixed(2))));
    setFrequency(clampedFreq);
    audioEngine.playReady(soundThemeRef.current);
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'standingwave.config.title',
          defaultMessage: 'Wave Settings',
        })}
        compact
      >
        <div className="space-y-4">
          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={
                <FormattedMessage
                  id="standingwave.config.frequency"
                  defaultMessage="Frequency"
                />
              }
              value={frequency}
              min={0.5}
              max={6.0}
              step={0.1}
              displayValue={`${frequency.toFixed(1)} Hz`}
              accentColorClass="bg-indigo-500"
              onChange={(val) => setFrequency(Number(val.toFixed(1)))}
            />
          </div>

          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={
                <FormattedMessage
                  id="standingwave.config.amplitude"
                  defaultMessage="Wave Height"
                />
              }
              value={amplitude}
              min={15}
              max={65}
              step={1}
              displayValue={`${amplitude}`}
              accentColorClass="bg-emerald-500"
              onChange={(val) => setAmplitude(Math.round(val))}
            />
          </div>

          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={
                <FormattedMessage
                  id="standingwave.config.speed"
                  defaultMessage="Wave Speed"
                />
              }
              value={waveSpeed}
              min={1.0}
              max={4.0}
              step={0.2}
              displayValue={`${waveSpeed.toFixed(1)} m/s`}
              accentColorClass="bg-rose-500"
              onChange={(val) => setWaveSpeed(Number(val.toFixed(1)))}
            />
          </div>

          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={
                <FormattedMessage
                  id="standingwave.config.length"
                  defaultMessage="String Length"
                />
              }
              value={stringLengthMeters}
              min={MIN_STRING_LENGTH}
              max={MAX_STRING_LENGTH}
              step={0.05}
              displayValue={`${stringLengthMeters.toFixed(2)} m`}
              accentColorClass="bg-sky-500"
              onChange={(val) => setStringLengthMeters(Number(val.toFixed(2)))}
            />
          </div>

          <SettingsToggle
            label={
              <FormattedMessage
                id="standingwave.config.show_waves"
                defaultMessage="Component Waves"
              />
            }
            isOn={showComponents}
            onToggle={() => setShowComponents((prev) => !prev)}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="standingwave.config.show_outline"
                defaultMessage="Nodes & Outline"
              />
            }
            isOn={showTrace}
            onToggle={() => setShowTrace((prev) => !prev)}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="standingwave.config.slow_motion"
                defaultMessage="Slow Motion"
              />
            }
            isOn={slowMotion}
            onToggle={() => setSlowMotion((prev) => !prev)}
          />
        </div>
      </SettingsPanel>

      {/* Main Wave Stage */}
      <ToolPanel scalable={false} contentClassName="p-3 sm:p-5 gap-3 overflow-y-auto lg:overflow-hidden">
        {/* Harmonic Presets & Resonance Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider mr-1">
              <FormattedMessage id="standingwave.hud.harmonics" defaultMessage="Harmonics" />
            </span>
            {HARMONIC_PRESETS.map((n) => {
              const targetFreq = getHarmonicFrequency(n, waveSpeed, stringLengthMeters);
              const disabled = targetFreq < 0.5 || targetFreq > 6.0;
              const isCurrent = metrics.isResonant && metrics.nearestHarmonic === n;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={disabled}
                  onClick={() => applyHarmonicPreset(n)}
                  className={`min-h-[36px] px-3 py-1 rounded-xl border-2 text-xs font-black tabular-nums transition-all active:scale-95 disabled:opacity-35 ${
                    isCurrent
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface-muted border-border text-text hover:border-primary/40'
                  }`}
                >
                  n={n}
                </button>
              );
            })}
          </div>

          {metrics.isResonant && (
            <span className="px-3 py-1 rounded-xl bg-success-bg border border-success-border text-success text-xs font-black uppercase tracking-wider">
              <FormattedMessage id="standingwave.hud.resonance" defaultMessage="Resonance!" />
            </span>
          )}
        </div>

        {/* Responsive Wave Canvas */}
        <div
          ref={stageRef}
          className="flex-1 min-h-[220px] rounded-3xl border-4 border-border bg-surface-muted/40 relative overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full touch-none cursor-ew-resize"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
          />
          <p className="absolute bottom-2 left-1/2 -translate-x-1/2 pointer-events-none text-[11px] font-bold text-slate-400 text-center px-2 max-w-full">
            <FormattedMessage
              id="standingwave.hud.drag_hint"
              defaultMessage="Drag the blue clamp to change string length"
            />
          </p>
        </div>

        {/* Mobile Inline Quick Frequency Slider */}
        <div className="lg:hidden shrink-0 px-3.5 py-2.5 rounded-2xl bg-surface-muted border-2 border-border">
          <RangeSlider
            label={
              <FormattedMessage
                id="standingwave.config.frequency"
                defaultMessage="Frequency"
              />
            }
            value={frequency}
            min={0.5}
            max={6.0}
            step={0.1}
            displayValue={`${frequency.toFixed(1)} Hz`}
            accentColorClass="bg-indigo-500"
            onChange={(val) => setFrequency(Number(val.toFixed(1)))}
          />
        </div>

        {/* Physics Readouts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 shrink-0">
          <div className="p-3 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-info-bg text-info flex items-center justify-center shrink-0">
              <Waves size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                <FormattedMessage
                  id="standingwave.config.frequency"
                  defaultMessage="Frequency"
                />
              </span>
              <span className="text-base font-black text-text tabular-nums">
                {frequency.toFixed(1)} Hz
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-success-bg text-success flex items-center justify-center shrink-0">
              <Activity size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                <FormattedMessage
                  id="standingwave.hud.wavelength"
                  defaultMessage="Wavelength"
                />
              </span>
              <span className="text-base font-black text-text tabular-nums">
                {metrics.wavelength.toFixed(2)} m
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-caution-bg text-caution flex items-center justify-center shrink-0">
              <Zap size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                <FormattedMessage id="standingwave.config.speed" defaultMessage="Wave Speed" />
              </span>
              <span className="text-base font-black text-text tabular-nums">
                {waveSpeed.toFixed(1)} m/s
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Sliders size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                <FormattedMessage id="standingwave.hud.harmonic" defaultMessage="Harmonic" />
              </span>
              <span className="text-base font-black text-primary tabular-nums">
                {metrics.harmonic.toFixed(2)} n
              </span>
            </div>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

const HELP_CONTENT = (
  <HelpSteps prefix="standingwave" stepCount={3} />
);
