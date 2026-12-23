import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Thermometer, Palette } from 'lucide-react';
import { useIntl, FormattedMessage } from 'react-intl';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { ToolPanel, SettingsPanel, HelpSteps, RangeSlider, PlayPauseHeaderButton } from '@shared';
import { useLocalStorage, useIsMobile, useAnimationFrame } from '@hooks';

export const InkDiffusion: React.FC = () => {
  const { settings } = useSettings();
  const intl = useIntl();
  const isMobile = useIsMobile();

  const [tempA, setTempA] = useLocalStorage('inkdiffusion_temp_a', 10);
  const [tempB, setTempB] = useLocalStorage('inkdiffusion_temp_b', 90);
  const [selectedInkId, setSelectedInkId] = useLocalStorage(
    'inkdiffusion_selected_ink',
    INK_COLORS[0].id
  );
  const selectedInk = INK_COLORS.find((ink) => ink.id === selectedInkId) || INK_COLORS[0];

  const [isPlaying, setIsPlaying] = useState(true);
  const beakerARef = useRef<BeakerHandle>(null);
  const beakerBRef = useRef<BeakerHandle>(null);

  const handleDropInk = useCallback(
    (relX: number, relY: number) => {
      beakerARef.current?.addDrop(relX, relY, selectedInk.color);
      beakerBRef.current?.addDrop(relX, relY, selectedInk.color);
      audioEngine.playTick(settings.soundTheme);
    },
    [selectedInk.color, settings.soundTheme]
  );

  const resetLab = useCallback(() => {
    beakerARef.current?.reset();
    beakerBRef.current?.reset();
    setIsPlaying(true);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const helpContent = useMemo(
    () => (
      <HelpSteps
        titleId="inkdiffusion.help.title"
        titleDefault="How to Use the Ink Lab"
        steps={HELP_STEPS}
      />
    ),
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
          pausedLabel={<FormattedMessage id="inkdiffusion.action.live" defaultMessage="Live" />}
          runningLabel={
            <FormattedMessage id="inkdiffusion.action.freeze" defaultMessage="Freeze" />
          }
        />
      </div>
    ),
    [isPlaying, settings.soundTheme]
  );

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    help: helpContent,
    onReset: resetLab,
    hasConfig: true,
    actions: headerActions,
  });

  useEffect(() => {
    setIsConfigOpen(!isMobile);
  }, [isMobile, setIsConfigOpen]);

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-8 h-full w-full italic overflow-hidden">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        title={intl.formatMessage({
          id: 'inkdiffusion.config.title',
          defaultMessage: 'Lab Controls',
        })}
        compact
      >
        <div className="space-y-8">
          {/* Temperature Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 opacity-60">
              <Thermometer size={16} strokeWidth={3} className="text-primary" />
              <h4 className="text-[10px] font-black text-text uppercase tracking-widest">
                <FormattedMessage
                  id="inkdiffusion.config.temperature"
                  defaultMessage="Temperature"
                />
              </h4>
            </div>

            <div className="space-y-3">
              <div className="p-4 bg-surface border-2 border-border rounded-[1.5rem]">
                <RangeSlider
                  label={
                    <FormattedMessage
                      id="inkdiffusion.config.tempA"
                      defaultMessage="Cold Beaker"
                    />
                  }
                  value={tempA}
                  min={1}
                  max={99}
                  step={1}
                  displayValue={`${tempA}°C`}
                  onChange={(val) => setTempA(Math.round(val))}
                  accentColorClass="bg-indigo-600"
                />
              </div>

              <div className="p-4 bg-surface border-2 border-border rounded-[1.5rem]">
                <RangeSlider
                  label={
                    <FormattedMessage
                      id="inkdiffusion.config.tempB"
                      defaultMessage="Hot Beaker"
                    />
                  }
                  value={tempB}
                  min={1}
                  max={99}
                  step={1}
                  displayValue={`${tempB}°C`}
                  onChange={(val) => setTempB(Math.round(val))}
                  accentColorClass="bg-rose-600"
                />
              </div>
            </div>
          </div>

          {/* Ink Color Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 opacity-60">
              <Palette size={16} strokeWidth={3} className="text-primary" />
              <h4 className="text-[10px] font-black text-text uppercase tracking-widest">
                <FormattedMessage id="inkdiffusion.config.ink" defaultMessage="Ink Color" />
              </h4>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {INK_COLORS.map((ink) => (
                <button
                  key={ink.id}
                  onClick={() => {
                    setSelectedInkId(ink.id);
                    audioEngine.playTick(settings.soundTheme);
                  }}
                  className={`p-3 rounded-[1.5rem] border-2 transition-all flex flex-col items-center gap-2 ${
                    selectedInk.id === ink.id
                      ? 'border-indigo-500 bg-surface'
                      : 'border-border bg-slate-50/50 hover:border-primary/20'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-full border-4 border-white"
                    style={{ backgroundColor: ink.color }}
                  />
                  <span className="text-[9px] font-black uppercase tracking-widest text-text/80 text-center leading-tight">
                    {ink.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel scalable={false}>
        <div
          data-testid="inkdiffusion-stage"
          className="flex flex-col gap-2 sm:gap-4 lg:gap-6 h-full w-full flex-1 min-h-0 font-['Outfit'] select-none relative italic overflow-hidden p-2.5 sm:p-4 lg:p-6"
        >
          {/* Quick Inline Temp Controls on Mobile/Tablet */}
          {isMobile && (
            <div className="grid grid-cols-2 gap-2 sm:gap-3 w-full shrink-0">
              <div className="p-2.5 sm:p-3 bg-surface rounded-2xl border-2 border-border">
                <RangeSlider
                  label={<FormattedMessage id="inkdiffusion.config.tempA" defaultMessage="Cold Beaker" />}
                  value={tempA}
                  min={1}
                  max={99}
                  step={1}
                  displayValue={`${tempA}°C`}
                  onChange={(val) => setTempA(Math.round(val))}
                  accentColorClass="bg-indigo-600"
                />
              </div>
              <div className="p-2.5 sm:p-3 bg-surface rounded-2xl border-2 border-border">
                <RangeSlider
                  label={<FormattedMessage id="inkdiffusion.config.tempB" defaultMessage="Hot Beaker" />}
                  value={tempB}
                  min={1}
                  max={99}
                  step={1}
                  displayValue={`${tempB}°C`}
                  onChange={(val) => setTempB(Math.round(val))}
                  accentColorClass="bg-rose-600"
                />
              </div>
            </div>
          )}

          <div
            data-testid="inkdiffusion-beakers"
            className="flex-1 min-h-0 w-full relative flex flex-row items-center justify-center gap-2.5 sm:gap-5 lg:gap-8 z-10"
          >
            <Beaker
              ref={beakerARef}
              temperature={tempA}
              isPlaying={isPlaying}
              label="Cold"
              onDropInk={handleDropInk}
            />
            <Beaker
              ref={beakerBRef}
              temperature={tempB}
              isPlaying={isPlaying}
              label="Hot"
              onDropInk={handleDropInk}
            />
          </div>
        </div>
      </ToolPanel>
    </div>
  );
};

// Subcomponents
const Beaker = React.forwardRef<BeakerHandle, BeakerProps>(
  ({ temperature, isPlaying, label, onDropInk }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const particlesRef = useRef<InkParticle[]>([]);

    React.useImperativeHandle(ref, () => ({
      addDrop: (x: number, y: number, color: string) => {
        const newParticles: InkParticle[] = Array.from({ length: 150 }, () => ({
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 0.2,
          vy: Math.random() * 0.4 + 0.2,
          size: Math.random() * 3 + 1,
          opacity: Math.random() * 0.5 + 0.3,
          color,
        }));
        particlesRef.current = [...particlesRef.current, ...newParticles].slice(-2500);
      },
      reset: () => {
        particlesRef.current = [];
      },
    }));

    const animateBeaker = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (isPlaying && particlesRef.current.length > 0) {
        const tempFactor = (temperature + 20) / 100;
        const diffusionRate = 1.2 * tempFactor;
        const randomForce = 0.8 * tempFactor;

        particlesRef.current.forEach((p) => {
          p.vx += (Math.random() - 0.5) * randomForce;
          p.vy += (Math.random() - 0.5) * randomForce + 0.01;
          p.vx *= 0.97;
          p.vy *= 0.97;
          p.x += p.vx * diffusionRate;
          p.y += p.vy * diffusionRate;

          const margin = 10;
          if (p.x < margin) {
            p.x = margin;
            p.vx *= -0.5;
          }
          if (p.x > BEAKER_WIDTH - margin) {
            p.x = BEAKER_WIDTH - margin;
            p.vx *= -0.5;
          }
          if (p.y < 80) {
            p.y = 80;
            p.vy *= -0.5;
          }
          if (p.y > BEAKER_HEIGHT - margin) {
            p.y = BEAKER_HEIGHT - margin;
            p.vy *= -0.5;
          }
        });
      }

      ctx.clearRect(0, 0, BEAKER_WIDTH, BEAKER_HEIGHT);

      const tintOpacity = Math.min(0.05, temperature / 1000);
      ctx.fillStyle =
        temperature > 40
          ? `rgba(239, 68, 68, ${tintOpacity})`
          : `rgba(59, 130, 246, ${Math.min(0.05, (40 - temperature) / 1000)})`;
      ctx.fillRect(0, 80, BEAKER_WIDTH, BEAKER_HEIGHT - 80);

      particlesRef.current.forEach((p) => {
        ctx.beginPath();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.opacity;
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;
    }, [temperature, isPlaying]);

    useAnimationFrame(animateBeaker, true);

    const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const relX = (e.clientX - rect.left) * (BEAKER_WIDTH / rect.width);
      const relY = Math.max(90, (e.clientY - rect.top) * (BEAKER_HEIGHT / rect.height));
      if (relY < BEAKER_HEIGHT) {
        onDropInk(relX, relY);
      }
    };

    return (
      <div className="relative flex-1 min-w-0 h-full min-h-0 max-w-[400px] flex flex-col items-center justify-center">
        <h4 className="mb-1.5 sm:mb-2 lg:mb-4 text-sm sm:text-xl lg:text-2xl font-black text-text tracking-tighter uppercase italic leading-none shrink-0">
          {label}
        </h4>

        <div
          data-testid="inkdiffusion-beaker-stage"
          style={{ containerType: 'size' }}
          className="flex-1 min-h-0 w-full flex items-center justify-center"
        >
          <div
            onPointerDown={handleContainerPointerDown}
            style={{
              width: 'min(100cqw, calc(100cqh * 400 / 450), 400px)',
              height: 'min(100cqh, calc(100cqw * 450 / 400), 450px)',
            }}
            className="relative bg-surface/20 backdrop-blur-xl rounded-b-[2rem] sm:rounded-b-[3.5rem] lg:rounded-b-[5rem] border-x-4 border-b-4 sm:border-x-8 sm:border-b-8 border-white overflow-hidden group cursor-crosshair touch-none select-none"
          >
            <div className="absolute top-0 left-0 right-0 h-5 sm:h-9 lg:h-12 bg-surface/40 border-b-2 sm:border-b-4 border-white/20 z-20 pointer-events-none" />
            <canvas
              ref={canvasRef}
              width={BEAKER_WIDTH}
              height={BEAKER_HEIGHT}
              className="relative z-10 w-full h-full pointer-events-none"
            />
            <div className="absolute left-3 sm:left-6 lg:left-8 top-[22%] bottom-[10%] w-8 sm:w-10 flex flex-col justify-between items-start opacity-10 pointer-events-none">
              {[400, 300, 200, 100].map((m) => (
                <div key={m} className="flex items-center gap-1.5 sm:gap-3">
                  <div className="w-4 sm:w-6 lg:w-8 h-0.5 sm:h-1 bg-dark-bg rounded-full" />
                  <span className="text-[8px] sm:text-[10px] font-black">{m}</span>
                </div>
              ))}
            </div>
            <div className="absolute inset-0 bg-gradient-to-tr from-white/10 via-transparent to-white/5 pointer-events-none z-30" />
          </div>
        </div>
      </div>
    );
  }
);
Beaker.displayName = 'Beaker';

// Constants & Static Content
const BEAKER_WIDTH = 400;
const BEAKER_HEIGHT = 450;

const INK_COLORS = [
  { id: 'blue', name: 'Royal Blue', color: '#3b82f6' },
  { id: 'red', name: 'Ruby Red', color: '#ef4444' },
  { id: 'purple', name: 'Deep Purple', color: '#a855f7' },
  { id: 'green', name: 'Emerald Green', color: '#10b981' },
];

const HELP_STEPS = [
  {
    id: 'inkdiffusion.help.step1',
    defaultMessage: 'Adjust the Temperature sliders to change the water speed.',
  },
  {
    id: 'inkdiffusion.help.step2',
    defaultMessage: 'Click or tap inside the beakers to add a drop of ink.',
  },
  {
    id: 'inkdiffusion.help.step3',
    defaultMessage: 'Notice how the ink spreads faster in hot water!',
  },
];

// Types
interface InkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  color: string;
}

interface BeakerHandle {
  addDrop: (x: number, y: number, color: string) => void;
  reset: () => void;
}

interface BeakerProps {
  temperature: number;
  isPlaying: boolean;
  label: string;
  onDropInk: (relX: number, relY: number) => void;
}


