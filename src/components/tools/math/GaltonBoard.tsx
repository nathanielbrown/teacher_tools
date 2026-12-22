import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import {
  ToolPanel,
  SettingsPanel,
  HelpSteps,
  RangeSlider,
  SettingsToggle,
  PlayPauseHeaderButton,
} from '@shared';
import { useLocalStorage, useIsMobile, useAnimationFrame, useCanvasResize } from '@hooks';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { TOOL_PALETTE } from '@data/palettes';
import {
  Bead,
  PegFlash,
  DistributionStats,
  createBead,
  stepGaltonSimulation,
  dropInstantBatch,
  calculateDistributionStats,
  drawGaltonBoard,
} from './GaltonBoard/simulation';

const MAX_ACTIVE_BEADS = 160;
const SOUND_THROTTLE_MS = 95;

const HELP_CONTENT = (
  <HelpSteps
    titleId="galtonboard.help.title"
    titleDefault="How to Use the Galton Board"
    steps={[
      {
        id: 'galtonboard.help.step1',
        defaultMessage: 'Press Play or tap +1, +10, or +100 to drop beads through the pegs.',
      },
      {
        id: 'galtonboard.help.step2',
        defaultMessage: 'Watch the bars grow and compare them with the Binomial Curve.',
      },
      {
        id: 'galtonboard.help.step3',
        defaultMessage: 'Open Settings to change rows, right chance, or Pascal numbers.',
      },
    ]}
  />
);

export const GaltonBoard: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [rows, setRows] = useLocalStorage<number>('galton_rows', 8);
  const [probability, setProbability] = useLocalStorage<number>('galton_probability', 0.5);
  const [speed, setSpeed] = useLocalStorage<number>('galton_speed', 5);
  const [showCurve, setShowCurve] = useLocalStorage<boolean>('galton_show_curve', true);
  const [showPascal, setShowPascal] = useLocalStorage<boolean>('galton_show_pascal', false);
  const [soundEnabled, setSoundEnabled] = useLocalStorage<boolean>('galton_sound', true);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [stats, setStats] = useState<DistributionStats>({ total: 0, mean: 0, stdDev: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const beadsRef = useRef<Bead[]>([]);
  const binsRef = useRef<number[]>(Array.from({ length: rows + 1 }, () => 0));
  const flashesRef = useRef<PegFlash[]>([]);
  const spawnAccumRef = useRef<number>(0);
  const nextIdRef = useRef<number>(1);
  const lastSoundRef = useRef<number>(0);
  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 600, height: 420 });

  const configRef = useRef({
    rows,
    probability,
    speed,
    showCurve,
    showPascal,
    soundEnabled,
    isPlaying,
    soundTheme: settings.soundTheme,
    isDark: settings.theme === 'dark',
  });

  useEffect(() => {
    configRef.current = {
      rows,
      probability,
      speed,
      showCurve,
      showPascal,
      soundEnabled,
      isPlaying,
      soundTheme: settings.soundTheme,
      isDark: settings.theme === 'dark',
    };
  }, [
    rows,
    probability,
    speed,
    showCurve,
    showPascal,
    soundEnabled,
    isPlaying,
    settings.soundTheme,
    settings.theme,
  ]);

  const syncStats = useCallback(() => {
    setStats(calculateDistributionStats(binsRef.current));
  }, []);

  const resetBoard = useCallback(
    (targetRows: number) => {
      beadsRef.current = [];
      binsRef.current = Array.from({ length: targetRows + 1 }, () => 0);
      flashesRef.current = [];
      spawnAccumRef.current = 0;
      setIsPlaying(false);
      setStats({ total: 0, mean: 0, stdDev: 0 });
    },
    []
  );

  const handleReset = useCallback(() => {
    resetBoard(configRef.current.rows);
    audioEngine.playTick(configRef.current.soundTheme);
  }, [resetBoard]);

  const handleRowsChange = useCallback(
    (nextRows: number) => {
      setRows(nextRows);
      resetBoard(nextRows);
    },
    [setRows, resetBoard]
  );

  const spawnSingleBead = useCallback(() => {
    if (beadsRef.current.length >= MAX_ACTIVE_BEADS) return false;
    const id = nextIdRef.current;
    nextIdRef.current += 1;
    const color = TOOL_PALETTE[id % TOOL_PALETTE.length];
    beadsRef.current.push(createBead(id, configRef.current.probability, color));
    return true;
  }, []);

  const handleDropBatch = useCallback(
    (count: number) => {
      const animatedQuota = count <= 10 ? count : 24;
      let spawned = 0;
      for (let i = 0; i < animatedQuota; i += 1) {
        if (spawnSingleBead()) {
          spawned += 1;
        }
      }
      const instantCount = count - spawned;
      if (instantCount > 0) {
        dropInstantBatch(
          binsRef.current,
          instantCount,
          configRef.current.rows,
          configRef.current.probability
        );
        syncStats();
      }
      if (configRef.current.soundEnabled) {
        audioEngine.playTick(configRef.current.soundTheme);
      }
    },
    [spawnSingleBead, syncStats]
  );

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvasSizeRef.current;
    const cfg = configRef.current;
    drawGaltonBoard(ctx, width, height, beadsRef.current, binsRef.current, flashesRef.current, {
      rows: cfg.rows,
      probability: cfg.probability,
      speed: cfg.speed,
      showCurve: cfg.showCurve,
      showPascal: cfg.showPascal,
      isDark: cfg.isDark,
    });
  }, []);

  const handleResize = useCallback(
    (width: number, height: number) => {
      canvasSizeRef.current = { width, height };
      renderCanvas();
    },
    [renderCanvas]
  );

  useCanvasResize(canvasRef, containerRef, handleResize);

  const tick = useCallback(
    (deltaMs: number, timestamp: number) => {
      const cfg = configRef.current;
      const dtSec = deltaMs / 1000;

      if (cfg.isPlaying) {
        const spawnInterval = Math.max(0.06, 0.52 - cfg.speed * 0.044);
        spawnAccumRef.current += dtSec;
        while (spawnAccumRef.current >= spawnInterval) {
          spawnAccumRef.current -= spawnInterval;
          if (!spawnSingleBead()) break;
        }
      }

      if (beadsRef.current.length > 0 || flashesRef.current.length > 0) {
        const { landedCount, bounced } = stepGaltonSimulation(
          beadsRef.current,
          binsRef.current,
          flashesRef.current,
          dtSec,
          cfg.rows,
          cfg.probability,
          cfg.speed
        );

        if (landedCount > 0) {
          syncStats();
        }
        if (bounced && cfg.soundEnabled && timestamp - lastSoundRef.current >= SOUND_THROTTLE_MS) {
          lastSoundRef.current = timestamp;
          audioEngine.playTick(cfg.soundTheme);
        }
      }

      renderCanvas();
    },
    [spawnSingleBead, syncStats, renderCanvas]
  );

  useAnimationFrame(tick, true);

  // Redraw immediately when display toggles or curve parameters change while paused
  useEffect(() => {
    renderCanvas();
  }, [rows, probability, showCurve, showPascal, settings.theme, renderCanvas]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <PlayPauseHeaderButton
          isPaused={!isPlaying}
          onToggle={() => {
            setIsPlaying((prev) => !prev);
            audioEngine.playTick(configRef.current.soundTheme);
          }}
          pausedLabel={<FormattedMessage id="galtonboard.action.play" defaultMessage="Play" />}
          runningLabel={<FormattedMessage id="galtonboard.action.pause" defaultMessage="Pause" />}
        />
        <button
          onClick={() => handleDropBatch(10)}
          className="px-3 py-2 rounded-xl bg-surface border-2 border-border text-text font-black text-xs uppercase tracking-wider hover:border-primary/40 transition-all active:scale-95"
        >
          +10
        </button>
        <button
          onClick={() => handleDropBatch(100)}
          className="hidden sm:inline-flex px-3 py-2 rounded-xl bg-info-bg border-2 border-info-border text-info font-black text-xs uppercase tracking-wider transition-all active:scale-95"
        >
          +100
        </button>
      </div>
    ),
    [isPlaying, handleDropBatch]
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

  const expectedMean = rows * probability;

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'galtonboard.config.title',
          defaultMessage: 'Board Settings',
        })}
        compact
      >
        <div className="space-y-4">
          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={<FormattedMessage id="galtonboard.config.rows" defaultMessage="Peg Rows" />}
              value={rows}
              min={4}
              max={12}
              step={1}
              displayValue={rows}
              onChange={handleRowsChange}
            />
          </div>

          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={
                <FormattedMessage
                  id="galtonboard.config.probability"
                  defaultMessage="Right Chance"
                />
              }
              value={Math.round(probability * 100)}
              min={20}
              max={80}
              step={5}
              displayValue={`${Math.round(probability * 100)}%`}
              onChange={(val) => setProbability(val / 100)}
            />
          </div>

          <div className="p-4 bg-surface border-2 border-border rounded-2xl">
            <RangeSlider
              label={<FormattedMessage id="galtonboard.config.speed" defaultMessage="Drop Speed" />}
              value={speed}
              min={1}
              max={10}
              step={1}
              displayValue={`${speed}×`}
              onChange={setSpeed}
            />
          </div>

          <SettingsToggle
            label={
              <FormattedMessage
                id="galtonboard.config.show_curve"
                defaultMessage="Binomial Curve"
              />
            }
            isOn={showCurve}
            onToggle={() => setShowCurve((prev) => !prev)}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="galtonboard.config.show_pascal"
                defaultMessage="Pascal Numbers"
              />
            }
            isOn={showPascal}
            onToggle={() => setShowPascal((prev) => !prev)}
          />

          <SettingsToggle
            label={<FormattedMessage id="galtonboard.config.sound" defaultMessage="Sound" />}
            isOn={soundEnabled}
            onToggle={() => setSoundEnabled((prev) => !prev)}
          />
        </div>
      </SettingsPanel>

      <ToolPanel className="p-4 lg:p-6 bg-surface text-text border-border" alignTop>
        <div className="flex flex-col w-full h-full gap-3">
          {/* Stats & Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="px-3.5 py-2 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  <FormattedMessage id="galtonboard.stats.beads" defaultMessage="Beads" />
                </span>
                <span className="text-lg font-black text-text tabular-nums">{stats.total}</span>
              </div>

              <div className="px-3.5 py-2 rounded-2xl bg-info-bg border-2 border-info-border flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-info">
                  <FormattedMessage id="galtonboard.stats.mean" defaultMessage="Mean" />
                </span>
                <span className="text-lg font-black text-info tabular-nums">
                  {stats.total > 0 ? stats.mean.toFixed(2) : '0.00'}
                </span>
                <span className="text-xs font-bold text-info/70 tabular-nums">
                  ({expectedMean.toFixed(1)})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs font-black">
              <span className="flex items-center gap-1.5 text-slate-500">
                <span className="w-3 h-3 rounded-sm bg-sky-500 inline-block" aria-hidden="true" />
                <FormattedMessage id="galtonboard.legend.actual" defaultMessage="Beads" />
              </span>
              {showCurve && (
                <span className="flex items-center gap-1.5 text-warning">
                  <span
                    className="w-3 h-3 rounded-full bg-amber-500 inline-block"
                    aria-hidden="true"
                  />
                  <FormattedMessage id="galtonboard.legend.binomial" defaultMessage="Binomial" />
                </span>
              )}
            </div>
          </div>

          {/* Canvas Container */}
          <div
            ref={containerRef}
            className="flex-1 w-full min-h-[240px] relative rounded-3xl bg-surface-muted/40 border-2 border-border overflow-hidden"
          >
            <canvas ref={canvasRef} className="w-full h-full block" />
          </div>

          {/* Quick Drop Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleDropBatch(1)}
              className="px-5 py-2.5 rounded-2xl bg-primary text-white font-black text-sm uppercase tracking-wider active:scale-95 transition-transform min-h-[44px]"
            >
              <FormattedMessage id="galtonboard.drop.one" defaultMessage="Drop +1" />
            </button>
            <button
              type="button"
              onClick={() => handleDropBatch(10)}
              className="px-5 py-2.5 rounded-2xl bg-surface-muted border-2 border-border text-text font-black text-sm uppercase tracking-wider hover:border-primary/40 active:scale-95 transition-all min-h-[44px]"
            >
              <FormattedMessage id="galtonboard.drop.ten" defaultMessage="Drop +10" />
            </button>
            <button
              type="button"
              onClick={() => handleDropBatch(100)}
              className="px-5 py-2.5 rounded-2xl bg-info-bg border-2 border-info-border text-info font-black text-sm uppercase tracking-wider active:scale-95 transition-transform min-h-[44px]"
            >
              <FormattedMessage id="galtonboard.drop.hundred" defaultMessage="Drop +100" />
            </button>
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};
