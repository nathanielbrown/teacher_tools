import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Snowflake } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import {
  HelpSteps,
  PlayPauseHeaderButton,
  RangeSlider,
  SettingsPanel,
  SettingsToggle,
} from '@shared';
import {
  getCanvasPoint,
  useAnimationFrame,
  useCanvasResize,
  useIsMobile,
  useLocalStorage,
} from '@hooks';
import {
  clampAppliancePosition,
  createSimulation,
  getRoomBounds,
  getTempColor,
  hitTestAppliance,
  PRESET_CONFIGS,
  resetRoomAir,
  sampleZoneTemperatures,
  stepConvectionSimulation,
} from './RoomConvection/physics';
import { drawConvectionCanvas } from './RoomConvection/renderer';
import type {
  ApplianceId,
  ConvectionPresetId,
  ConvectionSimulation,
  RenderLabels,
  ZoneTemperatures,
} from './RoomConvection/types';

export const RoomConvection: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [activePreset, setActivePreset] = useState<ConvectionPresetId>('ac_high');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [acOn, setAcOn] = useState<boolean>(PRESET_CONFIGS.ac_high.ac.isOn);
  const [acTemp, setAcTemp] = useState<number>(PRESET_CONFIGS.ac_high.ac.temp);
  const [stoveOn, setStoveOn] = useState<boolean>(PRESET_CONFIGS.ac_high.stove.isOn);
  const [stoveTemp, setStoveTemp] = useState<number>(PRESET_CONFIGS.ac_high.stove.temp);
  const [roomStartTemp, setRoomStartTemp] = useState<number>(
    PRESET_CONFIGS.ac_high.roomStartTemp
  );
  const [selectedAppliance, setSelectedAppliance] = useState<ApplianceId | null>('ac');

  const [showParticles, setShowParticles] = useLocalStorage<boolean>(
    'roomconvection_show_particles',
    true
  );
  const [showArrows, setShowArrows] = useLocalStorage<boolean>(
    'roomconvection_show_arrows',
    true
  );
  const [showHeatmap, setShowHeatmap] = useLocalStorage<boolean>(
    'roomconvection_show_heatmap',
    true
  );

  const simRef = useRef<ConvectionSimulation>(createSimulation('ac_high'));
  const [zones, setZones] = useState<ZoneTemperatures>(() => {
    const startTemp = PRESET_CONFIGS.ac_high.roomStartTemp;
    return { top: startTemp, middle: startTemp, bottom: startTemp, average: startTemp };
  });

  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 700, height: 420 });
  const draggingRef = useRef<ApplianceId | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const frameCounterRef = useRef<number>(0);
  const timeSecRef = useRef<number>(0);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const viewConfigRef = useRef({
    isPlaying,
    showHeatmap,
    showParticles,
    showArrows,
    selectedAppliance,
  });

  useEffect(() => {
    viewConfigRef.current = {
      isPlaying,
      showHeatmap,
      showParticles,
      showArrows,
      selectedAppliance,
    };
  }, [isPlaying, showHeatmap, showParticles, showArrows, selectedAppliance]);

  const syncZones = useCallback(() => {
    setZones(sampleZoneTemperatures(simRef.current.grid));
  }, []);

  const applyPreset = useCallback(
    (presetId: ConvectionPresetId) => {
      const nextSim = createSimulation(presetId);
      simRef.current = nextSim;
      setActivePreset(presetId);
      setAcOn(nextSim.appliances.ac.isOn);
      setAcTemp(nextSim.appliances.ac.temp);
      setStoveOn(nextSim.appliances.stove.isOn);
      setStoveTemp(nextSim.appliances.stove.temp);
      setRoomStartTemp(nextSim.roomStartTemp);
      setSelectedAppliance(nextSim.appliances.ac.isOn ? 'ac' : 'stove');
      draggingRef.current = null;
      syncZones();
      audioEngine.playTick(soundThemeRef.current);
    },
    [syncZones]
  );

  const handleReset = useCallback(() => {
    applyPreset(activePreset);
  }, [activePreset, applyPreset]);

  const handleToggleAc = useCallback(() => {
    setAcOn((prev) => {
      const next = !prev;
      simRef.current.appliances.ac.isOn = next;
      return next;
    });
    setSelectedAppliance('ac');
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleToggleStove = useCallback(() => {
    setStoveOn((prev) => {
      const next = !prev;
      simRef.current.appliances.stove.isOn = next;
      return next;
    });
    setSelectedAppliance('stove');
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleAcTempChange = useCallback((val: number) => {
    const rounded = Math.round(val);
    setAcTemp(rounded);
    simRef.current.appliances.ac.temp = rounded;
  }, []);

  const handleStoveTempChange = useCallback((val: number) => {
    const rounded = Math.round(val);
    setStoveTemp(rounded);
    simRef.current.appliances.stove.temp = rounded;
  }, []);

  const handleRoomStartTempChange = useCallback(
    (val: number) => {
      const rounded = Math.round(val);
      setRoomStartTemp(rounded);
      resetRoomAir(simRef.current, rounded);
      syncZones();
    },
    [syncZones]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const activeId = viewConfigRef.current.selectedAppliance;
      if (!activeId) return;

      const step = 0.03;
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowLeft') dx = -step;
      else if (e.key === 'ArrowRight') dx = step;
      else if (e.key === 'ArrowUp') dy = -step;
      else if (e.key === 'ArrowDown') dy = step;
      else return;

      e.preventDefault();
      const app = simRef.current.appliances[activeId];
      const clamped = clampAppliancePosition(activeId, app.x + dx, app.y + dy);
      app.x = clamped.x;
      app.y = clamped.y;
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-3">
        <PlayPauseHeaderButton
          isPaused={!isPlaying}
          onToggle={() => {
            setIsPlaying((prev) => !prev);
            audioEngine.playTick(soundThemeRef.current);
          }}
          pausedLabel={<FormattedMessage id="roomconvection.action.play" defaultMessage="Play" />}
          runningLabel={<FormattedMessage id="roomconvection.action.pause" defaultMessage="Pause" />}
        />
      </div>
    ),
    [isPlaying]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: handleReset,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const handleResize = useCallback((width: number, height: number) => {
    if (width < 40 || height < 40) return;
    canvasSizeRef.current = { width, height };
  }, []);

  useCanvasResize(canvasRef, stageRef, handleResize);

  const renderLabels: RenderLabels = useMemo(
    () => ({
      ac: intl.formatMessage({ id: 'roomconvection.appliance.ac', defaultMessage: 'AC' }),
      stove: intl.formatMessage({ id: 'roomconvection.appliance.stove', defaultMessage: 'Stove' }),
      top: intl.formatMessage({ id: 'roomconvection.zone.top', defaultMessage: 'Top' }),
      mid: intl.formatMessage({ id: 'roomconvection.zone.mid', defaultMessage: 'Mid' }),
      floor: intl.formatMessage({ id: 'roomconvection.zone.floor', defaultMessage: 'Floor' }),
      on: intl.formatMessage({ id: 'roomconvection.status.on', defaultMessage: 'On' }),
      off: intl.formatMessage({ id: 'roomconvection.status.off', defaultMessage: 'Off' }),
    }),
    [intl]
  );

  const tick = useCallback(
    (deltaMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { width, height } = canvasSizeRef.current;
      const {
        isPlaying: playing,
        showHeatmap: heatmap,
        showParticles: particles,
        showArrows: arrows,
        selectedAppliance: activeId,
      } = viewConfigRef.current;

      if (playing) {
        timeSecRef.current += Math.min(deltaMs, 40) / 1000;
      }

      stepConvectionSimulation(simRef.current, deltaMs, playing);

      drawConvectionCanvas(ctx, simRef.current, width, height, {
        showHeatmap: heatmap,
        showParticles: particles,
        showArrows: arrows,
        selectedAppliance: activeId,
        draggingAppliance: draggingRef.current,
        timeSec: timeSecRef.current,
        labels: renderLabels,
      });

      frameCounterRef.current += 1;
      if (frameCounterRef.current % 10 === 0) {
        syncZones();
      }
    },
    [renderLabels, syncZones]
  );

  useAnimationFrame(tick, true);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = canvasSizeRef.current;
    const bounds = getRoomBounds(width, height);
    const { x: mx, y: my } = getCanvasPoint(e.clientX, e.clientY, canvas);
    const hit = hitTestAppliance(simRef.current, mx, my, bounds);

    if (hit) {
      if (typeof canvas.setPointerCapture === 'function') {
        canvas.setPointerCapture(e.pointerId);
      }
      const app = simRef.current.appliances[hit];
      const cx = bounds.left + app.x * bounds.width;
      const cy = bounds.top + app.y * bounds.height;
      draggingRef.current = hit;
      dragOffsetRef.current = { x: mx - cx, y: my - cy };
      setSelectedAppliance(hit);
      audioEngine.playTick(soundThemeRef.current);
    } else {
      setSelectedAppliance(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const draggingId = draggingRef.current;
    if (!draggingId || !canvas) return;

    const { width, height } = canvasSizeRef.current;
    const bounds = getRoomBounds(width, height);
    const { x: mx, y: my } = getCanvasPoint(e.clientX, e.clientY, canvas);

    const nextCx = mx - dragOffsetRef.current.x;
    const nextCy = my - dragOffsetRef.current.y;
    const normX = (nextCx - bounds.left) / bounds.width;
    const normY = (nextCy - bounds.top) / bounds.height;

    const clamped = clampAppliancePosition(draggingId, normX, normY);
    simRef.current.appliances[draggingId].x = clamped.x;
    simRef.current.appliances[draggingId].y = clamped.y;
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
    draggingRef.current = null;
  };

  const onLabel = intl.formatMessage({ id: 'roomconvection.status.on', defaultMessage: 'On' });
  const offLabel = intl.formatMessage({ id: 'roomconvection.status.off', defaultMessage: 'Off' });

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'roomconvection.config.title',
          defaultMessage: 'Room Settings',
        })}
        compact
      >
        <div className="space-y-4">
          {/* Experiments Presets */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-2.5">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage id="roomconvection.config.presets" defaultMessage="Experiments" />
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_OPTIONS.map((opt) => {
                const isActive = activePreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyPreset(opt.id)}
                    className={`px-2.5 py-2 rounded-xl border-2 text-xs font-black transition-all active:scale-95 ${
                      opt.id === 'both' ? 'col-span-2' : ''
                    } ${
                      isActive
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted text-text border-border hover:border-primary/40'
                    }`}
                  >
                    <FormattedMessage id={opt.labelId} defaultMessage={opt.defaultLabel} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Air Conditioner Controls */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-3">
            <SettingsToggle
              label={
                <FormattedMessage
                  id="roomconvection.config.ac_section"
                  defaultMessage="Air Conditioner"
                />
              }
              isOn={acOn}
              onToggle={handleToggleAc}
            />
            <RangeSlider
              label={
                <FormattedMessage id="roomconvection.config.ac_temp" defaultMessage="Cool Air" />
              }
              value={acTemp}
              min={10}
              max={20}
              step={1}
              displayValue={`${acTemp}°C`}
              accentColorClass="bg-sky-500"
              onChange={handleAcTempChange}
            />
          </div>

          {/* Stove Controls */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-3">
            <SettingsToggle
              label={
                <FormattedMessage id="roomconvection.config.stove_section" defaultMessage="Stove" />
              }
              isOn={stoveOn}
              onToggle={handleToggleStove}
            />
            <RangeSlider
              label={
                <FormattedMessage
                  id="roomconvection.config.stove_temp"
                  defaultMessage="Heat Level"
                />
              }
              value={stoveTemp}
              min={35}
              max={60}
              step={1}
              displayValue={`${stoveTemp}°C`}
              accentColorClass="bg-orange-500"
              onChange={handleStoveTempChange}
            />
          </div>

          {/* Room Start Temperature */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-2">
            <RangeSlider
              label={
                <FormattedMessage
                  id="roomconvection.config.room_temp"
                  defaultMessage="Room Start Temp"
                />
              }
              value={roomStartTemp}
              min={10}
              max={35}
              step={1}
              displayValue={`${roomStartTemp}°C`}
              accentColorClass="bg-indigo-500"
              onChange={handleRoomStartTempChange}
            />
          </div>

          {/* View Toggles */}
          <div className="p-4 rounded-2xl bg-surface border-2 border-border space-y-2.5">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
              <FormattedMessage id="roomconvection.config.view" defaultMessage="View" />
            </span>
            <SettingsToggle
              label={
                <FormattedMessage id="roomconvection.config.particles" defaultMessage="Air Dots" />
              }
              isOn={showParticles}
              onToggle={() => setShowParticles((prev) => !prev)}
            />
            <SettingsToggle
              label={
                <FormattedMessage id="roomconvection.config.arrows" defaultMessage="Flow Arrows" />
              }
              isOn={showArrows}
              onToggle={() => setShowArrows((prev) => !prev)}
            />
            <SettingsToggle
              label={
                <FormattedMessage id="roomconvection.config.heatmap" defaultMessage="Heat Map" />
              }
              isOn={showHeatmap}
              onToggle={() => setShowHeatmap((prev) => !prev)}
            />
          </div>
        </div>
      </SettingsPanel>

      {/* Main Lab Stage */}
      <div className="flex-1 min-w-0 min-h-0 glass-card rounded-[var(--radius-main)] border-4 border-white bg-surface p-3 sm:p-5 flex flex-col gap-3 overflow-hidden">
        {/* Top HUD & Quick Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <ZoneBadge
              label={
                <FormattedMessage id="roomconvection.zone.top" defaultMessage="Top" />
              }
              temp={zones.top}
            />
            <ZoneBadge
              label={
                <FormattedMessage id="roomconvection.zone.mid" defaultMessage="Mid" />
              }
              temp={zones.middle}
            />
            <ZoneBadge
              label={
                <FormattedMessage id="roomconvection.zone.floor" defaultMessage="Floor" />
              }
              temp={zones.bottom}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleAc}
              className={`min-h-[40px] px-3 py-1.5 rounded-2xl border-2 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 ${
                acOn
                  ? 'bg-sky-500 border-sky-500 text-white'
                  : 'bg-surface-muted border-border text-text/75 hover:border-sky-400'
              }`}
            >
              <Snowflake size={14} aria-hidden="true" />
              <FormattedMessage id="roomconvection.appliance.ac" defaultMessage="AC" />:{' '}
              {acOn ? onLabel : offLabel}
            </button>

            <button
              type="button"
              onClick={handleToggleStove}
              className={`min-h-[40px] px-3 py-1.5 rounded-2xl border-2 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 ${
                stoveOn
                  ? 'bg-orange-500 border-orange-500 text-white'
                  : 'bg-surface-muted border-border text-text/75 hover:border-orange-400'
              }`}
            >
              <Flame size={14} aria-hidden="true" />
              <FormattedMessage id="roomconvection.appliance.stove" defaultMessage="Stove" />:{' '}
              {stoveOn ? onLabel : offLabel}
            </button>
          </div>
        </div>

        {/* Simulation Canvas */}
        <div
          ref={stageRef}
          className="flex-1 min-h-[240px] rounded-3xl border-4 border-border bg-[#0f172a] relative overflow-hidden cursor-grab active:cursor-grabbing"
        >
          <canvas
            ref={canvasRef}
            className="block w-full h-full touch-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
          />
        </div>

        <p className="text-center text-xs font-bold text-slate-400 shrink-0">
          <FormattedMessage
            id="roomconvection.status.drag_hint"
            defaultMessage="Drag the AC and Stove high or low to test how air moves"
          />
        </p>
      </div>
    </div>
  );
};

// Subcomponents
interface ZoneBadgeProps {
  label: React.ReactNode;
  temp: number;
}

const ZoneBadge: React.FC<ZoneBadgeProps> = ({ label, temp }) => (
  <div className="px-3 py-1.5 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-2">
    <span
      className="w-2.5 h-2.5 rounded-full shrink-0"
      style={{ backgroundColor: getTempColor(temp) }}
      aria-hidden="true"
    />
    <span className="text-[11px] font-black text-text/70 uppercase tracking-wider">{label}</span>
    <span className="text-sm font-black text-text tabular-nums">{Math.round(temp)}°C</span>
  </div>
);

// Static Content
interface PresetOption {
  id: ConvectionPresetId;
  labelId: string;
  defaultLabel: string;
}

const PRESET_OPTIONS: readonly PresetOption[] = [
  { id: 'ac_high', labelId: 'roomconvection.preset.ac_high', defaultLabel: 'AC High' },
  { id: 'ac_low', labelId: 'roomconvection.preset.ac_low', defaultLabel: 'AC Low' },
  { id: 'stove_low', labelId: 'roomconvection.preset.stove_low', defaultLabel: 'Stove Low' },
  { id: 'stove_high', labelId: 'roomconvection.preset.stove_high', defaultLabel: 'Stove High' },
  { id: 'both', labelId: 'roomconvection.preset.both', defaultLabel: 'Both On' },
];

const HELP_CONTENT = (
  <HelpSteps
    titleId="roomconvection.help.title"
    titleDefault="How Air Moves"
    steps={[
      {
        id: 'roomconvection.help.step1',
        defaultMessage: 'Drag the AC and Stove anywhere inside the room.',
      },
      {
        id: 'roomconvection.help.step2',
        defaultMessage: 'Tap AC or Stove to turn them on or off.',
      },
      {
        id: 'roomconvection.help.step3',
        defaultMessage: 'Watch warm air rise and cool air sink on the thermometers.',
      },
    ]}
  />
);
