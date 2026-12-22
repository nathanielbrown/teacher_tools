import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { SettingsPanel, HelpSteps, RangeSlider, PlayPauseHeaderButton } from '@shared';
import { useIsMobile, useAnimationFrame, useCanvasResize, getCanvasPoint } from '@hooks';
import {
  INITIAL_GRASS,
  INITIAL_RABBITS,
  INITIAL_WOLVES,
  SIM_CONFIG,
  EntityType,
  EcosystemPreset,
  Point,
  PopulationSnapshot,
  SimulationState,
  createAnimal,
  createInitialSimulation,
  clampSimulationToBounds,
  stepEcosystem,
  drawSim,
} from './EcosystemSimulation/simulation';
import { PopulationChart } from './EcosystemSimulation/PopulationChart';

const HELP_CONTENT = (
  <HelpSteps
    titleId="ecosystem.help.title"
    titleDefault="How to Use Ecosystem"
    steps={[
      {
        id: 'ecosystem.help.step1',
        defaultMessage: '<b>Rabbits</b> eat grass. <b>Wolves</b> hunt rabbits.',
      },
      {
        id: 'ecosystem.help.step2',
        defaultMessage: 'Tap the meadow to add more plants, rabbits, or wolves.',
      },
      {
        id: 'ecosystem.help.step3',
        defaultMessage: 'Watch the population chart and change settings to keep nature in balance!',
      },
    ]}
  />
);

export const EcosystemSimulation: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [isPlaying, setIsPlaying] = useState(true);
  const [preset, setPreset] = useState<EcosystemPreset>('balanced');
  const [selectedType, setSelectedType] = useState<EntityType>('rabbit');
  const [speed, setSpeed] = useState(1);
  const [rabbitReproductionChance, setRabbitReproductionChance] = useState(50);
  const [wolfReproductionChance, setWolfReproductionChance] = useState(25);
  const [plantGrowthRate, setPlantGrowthRate] = useState(50);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const initialSnapshot: PopulationSnapshot = {
    grass: INITIAL_GRASS,
    rabbits: INITIAL_RABBITS,
    wolves: INITIAL_WOLVES,
  };
  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 800, height: 450 });
  const simulationRef = useRef<SimulationState>(createInitialSimulation(800, 450, 'balanced'));
  const historyRef = useRef<PopulationSnapshot[]>([initialSnapshot]);

  const [stats, setStats] = useState<PopulationSnapshot>(initialSnapshot);
  const [history, setHistory] = useState<PopulationSnapshot[]>([initialSnapshot]);

  const isDraggingRef = useRef(false);
  const lastAddPosRef = useRef<Point | null>(null);
  const soundThemeRef = useRef(settings.soundTheme);
  const isDarkRef = useRef(settings.theme === 'dark');

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  useEffect(() => {
    isDarkRef.current = settings.theme === 'dark';
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      const { width, height } = canvasSizeRef.current;
      drawSim(ctx, simulationRef.current, width, height, isDarkRef.current);
    }
  }, [settings.theme]);

  const paramsRef = useRef({
    speed,
    plantGrowthRate,
    rabbitReproductionChance,
    wolfReproductionChance,
  });

  useEffect(() => {
    paramsRef.current = {
      speed,
      plantGrowthRate,
      rabbitReproductionChance,
      wolfReproductionChance,
    };
  }, [speed, plantGrowthRate, rabbitReproductionChance, wolfReproductionChance]);

  const syncSnapshot = useCallback((recordHistory: boolean) => {
    const sim = simulationRef.current;
    const snap: PopulationSnapshot = {
      grass: sim.grass.length,
      rabbits: sim.rabbits.length,
      wolves: sim.wolves.length,
    };
    setStats(snap);
    if (recordHistory) {
      const nextHistory = [...historyRef.current, snap].slice(-80);
      historyRef.current = nextHistory;
      setHistory(nextHistory);
    }
  }, []);

  const loadPreset = useCallback(
    (nextPreset: EcosystemPreset) => {
      const { width, height } = canvasSizeRef.current;
      setPreset(nextPreset);
      const initial = createInitialSimulation(width, height, nextPreset);
      simulationRef.current = initial;
      const initialSnap: PopulationSnapshot = {
        grass: initial.grass.length,
        rabbits: initial.rabbits.length,
        wolves: initial.wolves.length,
      };
      historyRef.current = [initialSnap];
      setStats(initialSnap);
      setHistory([initialSnap]);

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawSim(ctx, initial, width, height, isDarkRef.current);
      audioEngine.playTick(soundThemeRef.current);
    },
    []
  );

  const initSimulation = useCallback(() => {
    loadPreset(preset);
  }, [loadPreset, preset]);

  const headerActions = useMemo(
    () => (
      <PlayPauseHeaderButton
        isPaused={!isPlaying}
        onToggle={() => {
          setIsPlaying((prev) => !prev);
          audioEngine.playTick(soundThemeRef.current);
        }}
        pausedLabel={<FormattedMessage id="ecosystem.action.play" defaultMessage="Play" />}
        runningLabel={<FormattedMessage id="ecosystem.action.pause" defaultMessage="Pause" />}
      />
    ),
    [isPlaying]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: initSimulation,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const handleResize = useCallback((width: number, height: number) => {
    if (width < 40 || height < 40) return;
    canvasSizeRef.current = { width, height };
    clampSimulationToBounds(simulationRef.current, width, height);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawSim(ctx, simulationRef.current, width, height, isDarkRef.current);
  }, []);

  useCanvasResize(canvasRef, stageRef, handleResize);

  const tick = useCallback(
    (deltaMs: number) => {
      const sim = simulationRef.current;
      const { width, height } = canvasSizeRef.current;
      stepEcosystem(sim, paramsRef.current, deltaMs, width, height);

      if (sim.frameCount % 20 === 0) {
        syncSnapshot(true);
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawSim(ctx, sim, width, height, isDarkRef.current);
    },
    [syncSnapshot]
  );

  useAnimationFrame(tick, isPlaying);

  const addEntityAt = useCallback(
    (x: number, y: number, typeOverride?: EntityType) => {
      const sim = simulationRef.current;
      const { width, height } = canvasSizeRef.current;
      const kind = typeOverride ?? selectedType;

      if (kind === 'grass') {
        sim.grass.push({ x, y });
      } else if (kind === 'rabbit') {
        sim.rabbits.push(createAnimal(SIM_CONFIG.rabbit.initialEnergy, width, height, x, y));
      } else {
        sim.wolves.push(createAnimal(SIM_CONFIG.wolf.initialEnergy, width, height, x, y));
      }

      syncSnapshot(false);
      audioEngine.playTick(soundThemeRef.current);

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawSim(ctx, sim, width, height, isDarkRef.current);
    },
    [selectedType, syncSnapshot]
  );

  const handleQuickAddFive = () => {
    const sim = simulationRef.current;
    const { width, height } = canvasSizeRef.current;
    for (let i = 0; i < 5; i++) {
      const rx = 32 + Math.random() * Math.max(40, width - 64);
      const ry = 32 + Math.random() * Math.max(40, height - 64);
      if (selectedType === 'grass') {
        sim.grass.push({ x: rx, y: ry });
      } else if (selectedType === 'rabbit') {
        sim.rabbits.push(createAnimal(SIM_CONFIG.rabbit.initialEnergy, width, height, rx, ry));
      } else {
        sim.wolves.push(createAnimal(SIM_CONFIG.wolf.initialEnergy, width, height, rx, ry));
      }
    }
    syncSnapshot(false);
    audioEngine.playTick(soundThemeRef.current);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawSim(ctx, sim, width, height, isDarkRef.current);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore in synthetic test environments
      }
    }
    isDraggingRef.current = true;
    const { width, height } = canvasSizeRef.current;
    const coords = getCanvasPoint(e.clientX, e.clientY, canvas, width, height);
    addEntityAt(coords.x, coords.y);
    lastAddPosRef.current = coords;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current || !canvasRef.current) return;
    const { width, height } = canvasSizeRef.current;
    const coords = getCanvasPoint(e.clientX, e.clientY, canvasRef.current, width, height);
    const lastPos = lastAddPosRef.current;
    if (!lastPos || Math.hypot(coords.x - lastPos.x, coords.y - lastPos.y) >= 30) {
      addEntityAt(coords.x, coords.y);
      lastAddPosRef.current = coords;
    }
  };

  const handlePointerEnd = () => {
    isDraggingRef.current = false;
    lastAddPosRef.current = null;
  };

  const entityButtons: Array<{
    id: EntityType;
    emoji: string;
    label: string;
    count: number;
    activeClass: string;
  }> = [
    {
      id: 'grass',
      emoji: '🌱',
      label: intl.formatMessage({ id: 'ecosystem.species.plants', defaultMessage: 'Plants' }),
      count: stats.grass,
      activeClass: 'bg-success text-white border-success',
    },
    {
      id: 'rabbit',
      emoji: '🐇',
      label: intl.formatMessage({ id: 'ecosystem.species.rabbits', defaultMessage: 'Rabbits' }),
      count: stats.rabbits,
      activeClass: 'bg-primary text-white border-primary',
    },
    {
      id: 'wolf',
      emoji: '🐺',
      label: intl.formatMessage({ id: 'ecosystem.species.wolves', defaultMessage: 'Wolves' }),
      count: stats.wolves,
      activeClass: 'bg-caution text-white border-caution',
    },
  ];

  const presets: Array<{ id: EcosystemPreset; label: string }> = [
    {
      id: 'balanced',
      label: intl.formatMessage({ id: 'ecosystem.preset.balanced', defaultMessage: 'Balanced' }),
    },
    {
      id: 'rabbitBoom',
      label: intl.formatMessage({ id: 'ecosystem.preset.rabbitBoom', defaultMessage: 'Rabbit Boom' }),
    },
    {
      id: 'wolfPack',
      label: intl.formatMessage({ id: 'ecosystem.preset.wolfPack', defaultMessage: 'Wolf Pack' }),
    },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 h-full w-full min-h-0 overflow-hidden select-none">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({ id: 'ecosystem.settings.title', defaultMessage: 'Ecosystem Controls' })}
        compact
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="text-[10px] font-black text-text/60 uppercase tracking-widest block">
              <FormattedMessage id="ecosystem.settings.presets" defaultMessage="Scenarios" />
            </span>
            <div className="grid grid-cols-1 gap-2">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => loadPreset(p.id)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black border-2 text-left transition-all ${
                    preset === p.id
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-text border-border hover:border-primary/40'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-border">
            <RangeSlider
              label={intl.formatMessage({ id: 'ecosystem.settings.speed', defaultMessage: 'Speed' })}
              value={speed}
              min={0.5}
              max={3.0}
              step={0.1}
              displayValue={`${speed.toFixed(1)}x`}
              onChange={(val) => {
                setSpeed(val);
                audioEngine.playTick(soundThemeRef.current);
              }}
            />

            <RangeSlider
              label={intl.formatMessage({
                id: 'ecosystem.settings.plantGrowth',
                defaultMessage: 'Plant Growth',
              })}
              value={plantGrowthRate}
              min={0}
              max={100}
              step={5}
              displayValue={`${plantGrowthRate}%`}
              onChange={(val) => {
                setPlantGrowthRate(val);
                audioEngine.playTick(soundThemeRef.current);
              }}
            />

            <RangeSlider
              label={intl.formatMessage({
                id: 'ecosystem.settings.rabbitBabies',
                defaultMessage: 'Rabbit Babies',
              })}
              value={rabbitReproductionChance}
              min={0}
              max={100}
              step={5}
              displayValue={`${rabbitReproductionChance}%`}
              onChange={(val) => {
                setRabbitReproductionChance(val);
                audioEngine.playTick(soundThemeRef.current);
              }}
            />

            <RangeSlider
              label={intl.formatMessage({
                id: 'ecosystem.settings.wolfBabies',
                defaultMessage: 'Wolf Babies',
              })}
              value={wolfReproductionChance}
              min={0}
              max={100}
              step={5}
              displayValue={`${wolfReproductionChance}%`}
              onChange={(val) => {
                setWolfReproductionChance(val);
                audioEngine.playTick(soundThemeRef.current);
              }}
            />
          </div>
        </div>
      </SettingsPanel>

      {/* Main Stage */}
      <main className="flex-1 flex flex-col gap-3 min-w-0 min-h-0 overflow-hidden bg-surface rounded-[var(--radius-card)] border-2 border-border p-3 lg:p-4">
        {/* Species Brush Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {entityButtons.map((item) => {
              const isSelected = selectedType === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedType(item.id);
                    audioEngine.playTick(soundThemeRef.current);
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border-2 text-xs font-black transition-all active:scale-95 ${
                    isSelected
                      ? item.activeClass
                      : 'bg-background text-text border-border hover:border-primary/40'
                  }`}
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  <span>{item.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-surface text-text'
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleQuickAddFive}
            className="flex items-center gap-1 px-3 py-1.5 sm:py-2 rounded-xl bg-background border-2 border-border text-text text-xs font-black hover:border-primary/40 hover:text-primary transition-all active:scale-95"
          >
            <Plus size={14} strokeWidth={3} />
            <span>5</span>
          </button>
        </div>

        {/* Meadow Simulation Canvas */}
        <div
          ref={stageRef}
          className="flex-1 min-h-[200px] w-full relative rounded-[var(--radius-inner)] border-2 border-border overflow-hidden"
        >
          <canvas
            ref={canvasRef}
            width={800}
            height={450}
            aria-label={intl.formatMessage({
              id: 'ecosystem.canvas.label',
              defaultMessage: 'Ecosystem meadow simulation',
            })}
            className="block w-full h-full cursor-crosshair touch-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerLeave={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
          />
        </div>

        {/* SVG Population Chart */}
        <PopulationChart
          history={history}
          labels={{
            title: intl.formatMessage({
              id: 'ecosystem.chart.title',
              defaultMessage: 'Population Over Time',
            }),
            plants: intl.formatMessage({ id: 'ecosystem.species.plants', defaultMessage: 'Plants' }),
            rabbits: intl.formatMessage({ id: 'ecosystem.species.rabbits', defaultMessage: 'Rabbits' }),
            wolves: intl.formatMessage({ id: 'ecosystem.species.wolves', defaultMessage: 'Wolves' }),
            time: intl.formatMessage({ id: 'ecosystem.chart.time', defaultMessage: 'Time' }),
          }}
        />
      </main>
    </div>
  );
};
