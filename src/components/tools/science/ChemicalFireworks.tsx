import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Sparkles, Beaker } from 'lucide-react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { formatFormula, audioEngine } from '@utils';
import { useLocalStorage, useIsMobile, useAnimationFrame, useCanvasResize, getCanvasPoint } from '@hooks';
import { HelpSteps, SettingsPanel, SettingsToggle } from '@shared';
import { CHEMICALS, ChemicalSpec, wavelengthToRgb } from './ChemicalFireworks/chemicalData';
import {
  FireworkPellet,
  FireworkSpark,
  createPellet,
  stepFireworks,
  drawFireworksScene,
} from './ChemicalFireworks/simulation';

export const ChemicalFireworks: React.FC = () => {
  const intl = useIntl();
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [selectedChemId, setSelectedChemId] = useLocalStorage<string>(
    'chemical_fireworks_selected_id',
    CHEMICALS[0].id
  );
  const [showSpectrum, setShowSpectrum] = useLocalStorage<boolean>(
    'chemical_fireworks_spectrum',
    true
  );
  const [slowMotion, setSlowMotion] = useLocalStorage<boolean>(
    'chemical_fireworks_slow_mo',
    false
  );
  const [autoLaunch, setAutoLaunch] = useState<boolean>(false);

  const pelletsRef = useRef<FireworkPellet[]>([]);
  const sparksRef = useRef<FireworkSpark[]>([]);
  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 800, height: 500 });
  const timeSecRef = useRef<number>(0);
  const flameBoostRef = useRef<number>(0);
  const autoTimerRef = useRef<number>(0);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const currentChem: ChemicalSpec = useMemo(
    () => CHEMICALS.find((c) => c.id === selectedChemId) ?? CHEMICALS[0],
    [selectedChemId]
  );

  const configRef = useRef({
    currentChem,
    slowMotion,
    autoLaunch,
  });

  useEffect(() => {
    configRef.current = { currentChem, slowMotion, autoLaunch };
  }, [currentChem, slowMotion, autoLaunch]);

  const dropChemical = useCallback((chem: ChemicalSpec, dropX?: number, dropY?: number) => {
    const { width } = canvasSizeRef.current;
    const x = dropX ?? width / 2;
    const y = dropY ?? 72;
    pelletsRef.current.push(createPellet(x, y, chem.color, chem.secondary, chem.id));
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const resetTool = useCallback(() => {
    pelletsRef.current = [];
    sparksRef.current = [];
    flameBoostRef.current = 0;
    autoTimerRef.current = 0;
    setAutoLaunch(false);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: HELP_CONTENT,
    onReset: resetTool,
    hasConfig: true,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  const handleResize = useCallback((width: number, height: number) => {
    if (width < 40 || height < 40) return;
    canvasSizeRef.current = { width, height };
  }, []);

  useCanvasResize(canvasRef, containerRef, handleResize);

  const tick = useCallback((deltaMs: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvasSizeRef.current;
    const { currentChem: chem, slowMotion: isSlow, autoLaunch: isAuto } = configRef.current;
    const dtSec = Math.min(deltaMs, 50) / 1000;
    timeSecRef.current += isSlow ? dtSec * 0.45 : dtSec;
    flameBoostRef.current = Math.max(0, flameBoostRef.current - dtSec * 2.2);

    if (isAuto) {
      autoTimerRef.current += dtSec;
      if (autoTimerRef.current >= 1.35) {
        autoTimerRef.current = 0;
        pelletsRef.current.push(
          createPellet(width / 2 + (Math.random() - 0.5) * 32, 72, chem.color, chem.secondary, chem.id)
        );
      }
    }

    const step = stepFireworks(
      pelletsRef.current,
      sparksRef.current,
      width,
      height,
      deltaMs,
      isSlow
    );
    pelletsRef.current = step.pellets;
    sparksRef.current = step.sparks;

    if (step.bursts.length > 0) {
      flameBoostRef.current = 1;
      audioEngine.playReady(soundThemeRef.current);
    }

    drawFireworksScene(
      ctx,
      width,
      height,
      pelletsRef.current,
      sparksRef.current,
      chem.color,
      chem.secondary,
      timeSecRef.current,
      flameBoostRef.current
    );
  }, []);

  useAnimationFrame(tick, true);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pt = getCanvasPoint(e.clientX, e.clientY, canvas);
    dropChemical(currentChem, pt.x, Math.min(pt.y, canvasSizeRef.current.height * 0.55));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDropOnStage = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const chemId = e.dataTransfer.getData('text/plain');
    const draggedChem = CHEMICALS.find((c) => c.id === chemId) ?? currentChem;
    setSelectedChemId(draggedChem.id);
    const canvas = canvasRef.current;
    if (canvas) {
      const pt = getCanvasPoint(e.clientX, e.clientY, canvas);
      dropChemical(draggedChem, pt.x, Math.min(pt.y, canvasSizeRef.current.height * 0.55));
    } else {
      dropChemical(draggedChem);
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 h-full w-full min-h-0 overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'chemicalfireworks.config.title',
          defaultMessage: 'Lab Settings',
        })}
        compact
      >
        <div className="space-y-4">
          <SettingsToggle
            label={
              <FormattedMessage
                id="chemicalfireworks.config.spectrum"
                defaultMessage="Spectrum Bar"
              />
            }
            isOn={showSpectrum}
            onToggle={() => setShowSpectrum((prev) => !prev)}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="chemicalfireworks.config.slow_motion"
                defaultMessage="Slow Motion"
              />
            }
            isOn={slowMotion}
            onToggle={() => setSlowMotion((prev) => !prev)}
          />

          <SettingsToggle
            label={
              <FormattedMessage
                id="chemicalfireworks.config.auto_launch"
                defaultMessage="Auto Fireworks"
              />
            }
            isOn={autoLaunch}
            onToggle={() => {
              autoTimerRef.current = 1.2;
              setAutoLaunch((prev) => !prev);
            }}
          />

          <div className="p-4 rounded-2xl bg-info-bg border-2 border-info-border space-y-2.5">
            <div className="flex items-center gap-2 text-info font-black text-xs uppercase tracking-wider">
              <Sparkles size={14} aria-hidden="true" />
              <FormattedMessage
                id="chemicalfireworks.science.title"
                defaultMessage="Why the Color?"
              />
            </div>
            <p className="text-xs font-bold text-text/80 leading-snug">
              1.{' '}
              <FormattedMessage
                id="chemicalfireworks.science.step1"
                defaultMessage="Heat makes tiny electrons jump up."
              />
            </p>
            <p className="text-xs font-bold text-text/80 leading-snug">
              2.{' '}
              <FormattedMessage
                id="chemicalfireworks.science.step2"
                defaultMessage="As they drop back, they glow with a special color!"
              />
            </p>
          </div>
        </div>
      </SettingsPanel>

      {/* Main Lab Stage + Chemical Selector */}
      <div className="flex-1 min-w-0 min-h-0 glass-card rounded-[var(--radius-main)] border-4 border-white bg-surface p-3 sm:p-5 flex flex-col gap-3 overflow-hidden">
        {/* Selected Chemical Info + Drop Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border-2 border-border shrink-0"
              style={{ backgroundColor: currentChem.color }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm sm:text-base font-black text-text truncate">
                  {currentChem.name}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-surface-muted border border-border text-xs font-black text-primary">
                  {formatFormula(currentChem.formula)}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-500 truncate">
                {currentChem.flameLabel} • {currentChem.wavelengths.join(' nm, ')} nm
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dropChemical(currentChem)}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-primary text-white font-black text-xs uppercase tracking-wider flex items-center gap-2 active:scale-95 transition-transform shrink-0"
          >
            <Flame size={15} aria-hidden="true" />
            <FormattedMessage id="chemicalfireworks.action.drop" defaultMessage="Drop in Flame" />
          </button>
        </div>

        {/* Stage + Selector Split */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
          {/* Night Sky & Burner Canvas */}
          <div
            ref={containerRef}
            onPointerDown={handleStagePointerDown}
            onDragOver={handleDragOver}
            onDrop={handleDropOnStage}
            className="flex-1 min-h-[240px] bg-[#060918] relative overflow-hidden rounded-3xl border-4 border-border cursor-pointer touch-none select-none"
          >
            <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />

            {/* Spectroscopy Emission Bar */}
            <AnimatePresence>
              {showSpectrum && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="absolute top-3 left-3 right-3 sm:left-6 sm:right-6 pointer-events-none z-10"
                >
                  <div className="h-11 bg-[#0b1024]/90 rounded-2xl border-2 border-white/15 relative overflow-hidden px-3">
                    <div
                      className="absolute inset-0 opacity-20"
                      style={{
                        background:
                          'linear-gradient(90deg, #7c3aed 0%, #3b82f6 22%, #22c55e 45%, #eab308 62%, #f97316 76%, #ef4444 100%)',
                      }}
                    />
                    <div className="relative w-full h-full">
                      {currentChem.wavelengths.map((wl) => {
                        const pct = Math.max(2, Math.min(98, ((wl - 380) / 400) * 100));
                        const lineColor = wavelengthToRgb(wl);
                        return (
                          <motion.div
                            key={`${currentChem.id}-${wl}`}
                            initial={{ opacity: 0, scaleY: 0 }}
                            animate={{ opacity: 1, scaleY: 1 }}
                            exit={{ opacity: 0, scaleY: 0 }}
                            className="absolute top-0 bottom-0 flex flex-col items-center -translate-x-1/2"
                            style={{ left: `${pct}%` }}
                          >
                            <div
                              className="w-1.5 h-full rounded-full"
                              style={{ backgroundColor: lineColor }}
                            />
                            <span className="absolute bottom-0.5 text-[9px] font-black text-white bg-black/60 px-1 rounded tabular-nums">
                              {wl}
                            </span>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex justify-between px-2 mt-1 text-[9px] font-bold text-slate-400 tabular-nums">
                    <span>400 nm</span>
                    <span>500 nm</span>
                    <span>600 nm</span>
                    <span>700 nm</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 pointer-events-none text-[10px] font-black uppercase tracking-widest text-white/45 whitespace-nowrap">
              <FormattedMessage
                id="chemicalfireworks.hud.click_hint"
                defaultMessage="Tap flame or drag a chemical here"
              />
            </div>
          </div>

          {/* Chemical Selector List (horizontal on mobile, vertical sidebar on desktop) */}
          <aside className="lg:w-64 shrink-0 flex flex-col gap-2 min-h-0">
            <div className="hidden lg:flex items-center gap-2 px-1">
              <Beaker size={14} className="text-primary" aria-hidden="true" />
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <FormattedMessage id="chemicalfireworks.hud.chemicals" defaultMessage="Chemicals" />
              </span>
            </div>

            <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:overflow-x-hidden pb-1 lg:pb-0 lg:pr-1 custom-scrollbar">
              {CHEMICALS.map((chem) => {
                const isSelected = chem.id === currentChem.id;
                return (
                  <button
                    key={chem.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', chem.id);
                      setSelectedChemId(chem.id);
                    }}
                    onClick={() => {
                      setSelectedChemId(chem.id);
                      audioEngine.playTick(soundThemeRef.current);
                    }}
                    className={`shrink-0 lg:shrink flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border-2 text-left transition-all active:scale-95 min-h-[44px] ${
                      isSelected
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface-muted border-border text-text hover:border-primary/40'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-lg border border-white/40 shrink-0"
                      style={{ backgroundColor: chem.color }}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col leading-tight min-w-0">
                      <span className="text-xs font-black truncate">{chem.name}</span>
                      <span
                        className={`text-[11px] font-bold ${
                          isSelected ? 'text-white/85' : 'text-primary'
                        }`}
                      >
                        {formatFormula(chem.formula)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

const HELP_CONTENT = (
  <HelpSteps
    titleId="chemicalfireworks.help.title"
    titleDefault="How to Use Chemical Fireworks"
    steps={[
      {
        id: 'chemicalfireworks.help.step1',
        defaultMessage: 'Pick a chemical from the list.',
      },
      {
        id: 'chemicalfireworks.help.step2',
        defaultMessage: 'Tap the dark sky or drag the chemical into the flame!',
      },
      {
        id: 'chemicalfireworks.help.step3',
        defaultMessage: 'Watch the firework color and the bright lines on the spectrum bar.',
      },
    ]}
  />
);
