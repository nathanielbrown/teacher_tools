import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { LineChart } from 'chartist';
import 'chartist/dist/index.css';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { SettingsPanel, ToolPanel, HelpSteps, RangeSlider, PlayPauseHeaderButton } from '@shared';
import { useIsMobile, useAnimationFrame, getCanvasPoint } from '@hooks';
import {
  WIDTH,
  HEIGHT,
  INITIAL_RABBITS,
  INITIAL_WOLVES,
  INITIAL_GRASS,
  SIM_CONFIG,
  EntityType,
  Point,
  PopulationSnapshot,
  SimulationState,
  createAnimal,
  createInitialSimulation,
  stepEcosystem,
  drawSim,
} from './EcosystemSimulation/simulation';

export const EcosystemSimulation: React.FC = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [isPlaying, setIsPlaying] = useState(false);
  const [stats, setStats] = useState<PopulationSnapshot>({
    grass: INITIAL_GRASS,
    rabbits: INITIAL_RABBITS,
    wolves: INITIAL_WOLVES,
  });
  const [selectedType, setSelectedType] = useState<EntityType>('rabbit');
  const [speed, setSpeed] = useState(1);
  const [rabbitReproductionChance, setRabbitReproductionChance] = useState(50);
  const [wolfReproductionChance, setWolfReproductionChance] = useState(15);
  const [plantGrowthRate, setPlantGrowthRate] = useState(50);

  const simulationRef = useRef<SimulationState>({
    rabbits: [],
    wolves: [],
    grass: [],
    corpses: [],
    frameCount: 0,
  });
  const historyRef = useRef<PopulationSnapshot[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graphRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<LineChart | null>(null);
  const isDraggingRef = useRef(false);
  const lastAddPosRef = useRef<Point | null>(null);

  const updateChart = useCallback(() => {
    const hist = historyRef.current;
    if (!graphRef.current || hist.length < 1) return;
    const data = {
      labels: hist.map((_, i) => i),
      series: [
        hist.map((s) => s.grass),
        hist.map((s) => s.rabbits),
        hist.map((s) => s.wolves),
      ],
    };
    const options = {
      showPoint: hist.length === 1,
      lineSmooth: true,
      axisX: { showGrid: true, showLabel: false },
      axisY: { offset: 30 },
      fullWidth: true,
      chartPadding: { right: 10, left: 10, top: 10, bottom: 2 },
    };
    if (!chartInstanceRef.current) {
      chartInstanceRef.current = new LineChart(graphRef.current, data, options);
    } else {
      chartInstanceRef.current.update(data, options);
    }
  }, []);

  const initSimulation = useCallback(() => {
    simulationRef.current = createInitialSimulation();
    historyRef.current = [
      { grass: INITIAL_GRASS, rabbits: INITIAL_RABBITS, wolves: INITIAL_WOLVES },
    ];
    setStats({ grass: INITIAL_GRASS, rabbits: INITIAL_RABBITS, wolves: INITIAL_WOLVES });

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawSim(ctx, simulationRef.current);

    updateChart();
  }, [updateChart]);

  const helpContent = useMemo(
    () => <HelpSteps title="How the World Works" steps={HELP_STEPS} />,
    []
  );

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-4 italic">
        <PlayPauseHeaderButton
          isPaused={!isPlaying}
          onToggle={() => {
            setIsPlaying((prev) => !prev);
            audioEngine.playTick(settings.soundTheme);
          }}
          pausedLabel="Live"
          runningLabel="Freeze"
        />
      </div>
    ),
    [isPlaying, settings.soundTheme]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: helpContent,
    onReset: initSimulation,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      updateChart();
    }, 300);
    return () => clearTimeout(timer);
  }, [isConfigOpen, updateChart]);

  useEffect(() => {
    initSimulation();
  }, [initSimulation]);

  const stepSimulation = useCallback(() => {
    const sim = simulationRef.current;
    stepEcosystem(sim, {
      speed,
      plantGrowthRate,
      rabbitReproductionChance,
      wolfReproductionChance,
    });

    if (sim.frameCount % 20 === 0) {
      const newStats: PopulationSnapshot = {
        grass: sim.grass.length,
        rabbits: sim.rabbits.length,
        wolves: sim.wolves.length,
      };
      setStats(newStats);
      historyRef.current = [...historyRef.current, newStats].slice(-100);
      updateChart();
    }

    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) drawSim(ctx, sim);
  }, [
    speed,
    updateChart,
    rabbitReproductionChance,
    wolfReproductionChance,
    plantGrowthRate,
  ]);

  useAnimationFrame(stepSimulation, isPlaying);

  const addEntity = useCallback(
    (x: number, y: number) => {
      const sim = simulationRef.current;

      if (selectedType === 'grass') {
        sim.grass.push({ x, y });
      } else if (selectedType === 'rabbit') {
        sim.rabbits.push(createAnimal(SIM_CONFIG.rabbit.initialHealth, x, y));
      } else {
        sim.wolves.push(createAnimal(SIM_CONFIG.wolf.initialHealth, x, y));
      }

      setStats({
        grass: sim.grass.length,
        rabbits: sim.rabbits.length,
        wolves: sim.wolves.length,
      });
      audioEngine.playTick(settings.soundTheme);

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) drawSim(ctx, sim);
    },
    [selectedType, settings.soundTheme]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    const coords = getCanvasPoint(e.clientX, e.clientY, canvas, WIDTH, HEIGHT);
    addEntity(coords.x, coords.y);
    lastAddPosRef.current = coords;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current || !canvasRef.current) return;
    const coords = getCanvasPoint(e.clientX, e.clientY, canvasRef.current, WIDTH, HEIGHT);
    const lastPos = lastAddPosRef.current;
    if (!lastPos || Math.hypot(coords.x - lastPos.x, coords.y - lastPos.y) >= 35) {
      addEntity(coords.x, coords.y);
      lastAddPosRef.current = coords;
    }
  };

  const handlePointerEnd = () => {
    isDraggingRef.current = false;
    lastAddPosRef.current = null;
  };

  const sliderConfigs = [
    {
      id: 'speed',
      label: 'Speed',
      value: speed,
      min: 0.5,
      max: 3.0,
      step: 0.1,
      displayValue: `${speed.toFixed(1)}x`,
      onChange: (val: number) => {
        setSpeed(val);
        audioEngine.playTick(settings.soundTheme);
      },
    },
    {
      id: 'plantGrowth',
      label: 'Plant Growth',
      value: plantGrowthRate,
      min: 0,
      max: 100,
      step: 1,
      displayValue: `${plantGrowthRate}%`,
      onChange: (val: number) => {
        setPlantGrowthRate(val);
        audioEngine.playTick(settings.soundTheme);
      },
    },
    {
      id: 'rabbitRepro',
      label: 'Rabbit Babies',
      value: rabbitReproductionChance,
      min: 0,
      max: 100,
      step: 1,
      displayValue: `${rabbitReproductionChance}%`,
      onChange: (val: number) => {
        setRabbitReproductionChance(val);
        audioEngine.playTick(settings.soundTheme);
      },
    },
    {
      id: 'wolfRepro',
      label: 'Wolf Babies',
      value: wolfReproductionChance,
      min: 0,
      max: 100,
      step: 1,
      displayValue: `${wolfReproductionChance}%`,
      onChange: (val: number) => {
        setWolfReproductionChance(val);
        audioEngine.playTick(settings.soundTheme);
      },
    },
  ];

  const entityButtons: Array<{
    id: EntityType;
    emoji: string;
    label: string;
    count: number;
    border: string;
    activeBg: string;
    dotClass: string;
  }> = [
    {
      id: 'grass',
      emoji: '🌱',
      label: 'Plants',
      count: stats.grass,
      border: 'border-success/30 hover:border-success',
      activeBg: 'bg-success text-white border-success',
      dotClass: 'bg-success',
    },
    {
      id: 'rabbit',
      emoji: '🐇',
      label: 'Rabbits',
      count: stats.rabbits,
      border: 'border-primary/30 hover:border-primary',
      activeBg: 'bg-primary text-white border-primary',
      dotClass: 'bg-primary',
    },
    {
      id: 'wolf',
      emoji: '🐺',
      label: 'Wolves',
      count: stats.wolves,
      border: 'border-caution/30 hover:border-caution',
      activeBg: 'bg-caution text-white border-caution',
      dotClass: 'bg-caution',
    },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full font-['Outfit'] select-none overflow-hidden relative">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title="Settings"
        compact
      >
        <div className="space-y-6">
          <h4 className="text-xs font-black text-primary uppercase tracking-widest leading-none">
            Controls
          </h4>

          <div className="space-y-4">
            {sliderConfigs.map((slider) => (
              <RangeSlider
                key={slider.id}
                label={slider.label}
                value={slider.value}
                min={slider.min}
                max={slider.max}
                step={slider.step}
                displayValue={slider.displayValue}
                onChange={slider.onChange}
              />
            ))}
          </div>

          <div className="border-t border-border pt-6">
            <h4 className="text-xs font-black text-primary uppercase tracking-widest leading-none mb-3">
              Reset
            </h4>
            <button
              onClick={() => {
                initSimulation();
                setIsConfigOpen(false);
                audioEngine.playTick(settings.soundTheme);
              }}
              className="w-full py-4 bg-surface border-4 border-border text-neutral-400 rounded-3xl font-bold text-xs uppercase tracking-widest hover:border-caution-border hover:text-caution transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw size={14} strokeWidth={3} /> Reset World
            </button>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel
        className="flex-1 font-['Outfit'] select-none italic"
        baseWidth={isMobile ? 600 : 1200}
        baseHeight={isMobile ? 950 : 900}
        fluid={isMobile}
      >
        <div className="w-full h-full flex flex-col gap-6 p-4 lg:p-12">
          {/* Primary Simulation Observation Deck */}
          <div className="flex-[2] bg-border/30 rounded-[4rem] border-4 border-surface flex flex-col relative overflow-hidden group">
            <canvas
              ref={canvasRef}
              width={WIDTH}
              height={HEIGHT}
              className="absolute inset-0 w-full h-full z-10 cursor-crosshair touch-none select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerLeave={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
            />
          </div>

          {/* Analytics Matrix Section at Bottom */}
          <section className="flex-1 flex flex-col gap-8 relative z-20 italic min-h-[300px]">
            <div className="w-full bg-border/30 px-6 pt-6 pb-4 rounded-[4rem] border-4 border-surface flex flex-col gap-3">
              <div className="flex justify-between items-center px-4">
                <h3 className="text-sm font-black text-primary uppercase tracking-widest leading-none">
                  Population Over Time
                </h3>
              </div>

              <div className="flex-1 bg-surface rounded-[3rem] pt-6 px-6 pb-2 border-4 border-background relative flex flex-col justify-between overflow-hidden">
                <div className="absolute left-2 top-1/2 -translate-y-1/2 -rotate-90 origin-left text-[9px] font-black text-text/50 uppercase tracking-widest z-20 pointer-events-none">
                  Population
                </div>

                <div className="flex-1 min-h-0 w-full relative pl-4 pb-1">
                  <div
                    ref={graphRef}
                    className="ct-chart h-full w-full [&_.ct-line]:[stroke-width:4px] [&_.ct-line]:[stroke-linecap:round] [&_.ct-point]:[stroke-width:8px] [&_.ct-series-a_.ct-line]:!stroke-[var(--color-success-text)] [&_.ct-series-b_.ct-line]:!stroke-[var(--color-primary)] [&_.ct-series-c_.ct-line]:!stroke-[var(--color-caution-text)] [&_.ct-series-a_.ct-point]:!stroke-[var(--color-success-text)] [&_.ct-series-b_.ct-point]:!stroke-[var(--color-primary)] [&_.ct-series-c_.ct-point]:!stroke-[var(--color-caution-text)] [&_.ct-label]:!text-[var(--color-neutral-400)] [&_.ct-label]:!text-[10px] [&_.ct-label]:!font-black [&_.ct-label]:!italic [&_.ct-label]:!uppercase [&_.ct-grid]:!stroke-[var(--color-border)] [&_.ct-grid]:![stroke-dasharray:0] [&_.ct-grid.ct-vertical]:!stroke-transparent"
                  />
                </div>

                <div className="text-center text-[9px] font-black text-text/50 uppercase tracking-widest mt-0 z-20 pointer-events-none">
                  Time
                </div>
              </div>

              {/* Legend / Paint brush selectors */}
              <div className="flex flex-wrap justify-center items-center gap-4 text-xs font-black uppercase tracking-wider px-2">
                {entityButtons.map((type) => (
                  <button
                    key={type.id}
                    onClick={() => {
                      setSelectedType(type.id);
                      audioEngine.playTick(settings.soundTheme);
                    }}
                    className={`flex items-center gap-3 px-6 py-3 rounded-2xl border-2 transition-all active:scale-95 ${
                      selectedType === type.id
                        ? `${type.activeBg} scale-105`
                        : `bg-surface/60 text-text/70 ${type.border}`
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${type.dotClass}`} />
                    <span className="text-base leading-none">{type.emoji}</span>
                    <span>
                      {type.label} ({type.count})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      </ToolPanel>
    </div>
  );
};

const HELP_STEPS = [
  {
    content: (
      <>
        <b>Rabbits</b> eat grass. <b>Wolves</b> hunt rabbits.
      </>
    ),
    badgeClassName: 'bg-success-bg text-success',
  },
  {
    content: 'Tap the map to add more grass, rabbits, or wolves.',
    badgeClassName: 'bg-info-bg text-info',
  },
  {
    content: 'Watch the numbers change at the bottom. Keep the balance!',
    badgeClassName: 'bg-caution-bg text-caution',
  },
];
