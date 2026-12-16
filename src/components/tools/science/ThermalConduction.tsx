import React, { useState, useRef, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { HelpSteps } from '@shared';
import { useAnimationFrame, useCanvasResize, getCanvasPoint } from '@hooks';

export const ThermalConduction: React.FC = () => {
  const { settings } = useSettings();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [blocks, setBlocks] = useState<ThermalBlock[]>(createInitialBlocks);

  const blocksRef = useRef<ThermalBlock[]>(blocks);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const draggedBlockIdRef = useRef<number | null>(null);
  const frameCounterRef = useRef(0);

  const resetExperiment = useCallback(() => {
    const initial = createInitialBlocks();
    blocksRef.current = initial;
    setBlocks(initial);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const helpContent = useMemo(
    () => <HelpSteps title="How Heat Moves" steps={HELP_STEPS} />,
    []
  );

  useToolHeader({
    help: helpContent,
    onReset: resetExperiment,
  });

  useCanvasResize(canvasRef, stageRef);

  const animateFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const currentBlocks = blocksRef.current;
    const kSpring = 0.2;
    const damp = 0.85;
    let didTransferHeat = false;

    // Heat Transfer Logic
    for (let i = 0; i < currentBlocks.length; i++) {
      for (let j = i + 1; j < currentBlocks.length; j++) {
        const b1 = currentBlocks[i];
        const b2 = currentBlocks[j];

        const b1w = b1.cols * PARTICLE_SPACING;
        const b1h = b1.rows * PARTICLE_SPACING;
        const b2w = b2.cols * PARTICLE_SPACING;
        const b2h = b2.rows * PARTICLE_SPACING;

        if (
          Math.abs(b1.x + b1w / 2 - (b2.x + b2w / 2)) < (b1w + b2w) / 2 + 5 &&
          Math.abs(b1.y + b1h / 2 - (b2.y + b2h / 2)) < (b1h + b2h) / 2 + 5
        ) {
          b1.particles.forEach((p1) => {
            const p1x = b1.x + p1.c * PARTICLE_SPACING;
            const p1y = b1.y + p1.r * PARTICLE_SPACING;
            b2.particles.forEach((p2) => {
              const p2x = b2.x + p2.c * PARTICLE_SPACING;
              const p2y = b2.y + p2.r * PARTICLE_SPACING;
              const dx = p1x - p2x;
              const dy = p1y - p2y;
              if (dx * dx + dy * dy < PARTICLE_SPACING * PARTICLE_SPACING * 2) {
                const transfer = (p1.energy - p2.energy) * 0.008;
                p1.energy -= transfer;
                p2.energy += transfer;
                if (Math.abs(transfer) > 0.001) {
                  didTransferHeat = true;
                }
              }
            });
          });
        }
      }
    }

    // Render & Physics Update
    currentBlocks.forEach((block) => {
      const { x, y, label, particles } = block;
      particles.forEach((p) => {
        const energy = p.energy;
        const color = getColor(energy);

        const ax = -kSpring * p.x;
        const ay = -kSpring * p.y;

        const wiggleIntensity = (energy / 100) * 3;
        p.vx = (p.vx + ax + (Math.random() - 0.5) * wiggleIntensity) * damp;
        p.vy = (p.vy + ay + (Math.random() - 0.5) * wiggleIntensity) * damp;
        p.x += p.vx;
        p.y += p.vy;

        const px = x + p.c * PARTICLE_SPACING + PARTICLE_SPACING / 2 + p.x;
        const py = y + p.r * PARTICLE_SPACING + PARTICLE_SPACING / 2 + p.y;

        ctx.beginPath();
        ctx.arc(px, py, 8, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        // Highlight
        ctx.beginPath();
        ctx.arc(px - 2, py - 2, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fill();
      });

      ctx.font = '900 18px Outfit';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillText(
        label,
        x + (block.cols * PARTICLE_SPACING) / 2,
        y + (block.rows * PARTICLE_SPACING) / 2 + 6
      );
    });

    frameCounterRef.current++;
    if (didTransferHeat && frameCounterRef.current % 12 === 0) {
      setBlocks([...currentBlocks]);
    }
  }, []);

  useAnimationFrame(animateFrame, true);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x: mx, y: my } = getCanvasPoint(e.clientX, e.clientY, canvas);

    const hit = [...blocksRef.current].reverse().find((b) => {
      const w = b.cols * PARTICLE_SPACING;
      const h = b.rows * PARTICLE_SPACING;
      return mx >= b.x && mx <= b.x + w && my >= b.y && my <= b.y + h;
    });

    if (hit) {
      canvas.setPointerCapture(e.pointerId);
      draggedBlockIdRef.current = hit.id;
      dragOffsetRef.current = { x: mx - hit.x, y: my - hit.y };
      audioEngine.playTick(settings.soundTheme);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (draggedBlockIdRef.current === null || !canvas) return;
    const { x: mx, y: my } = getCanvasPoint(e.clientX, e.clientY, canvas);

    blocksRef.current = blocksRef.current.map((b) =>
      b.id === draggedBlockIdRef.current
        ? { ...b, x: mx - dragOffsetRef.current.x, y: my - dragOffsetRef.current.y }
        : b
    );
    setBlocks([...blocksRef.current]);
  };

  const handlePointerEnd = () => {
    draggedBlockIdRef.current = null;
  };

  return (
    <div className="tool-container flex flex-col lg:flex-row gap-8 h-full font-['Outfit'] select-none relative bg-surface rounded-[4rem] p-4 lg:p-12 italic overflow-hidden">
      <div
        ref={stageRef}
        className="flex-1 bg-dark-bg rounded-[4rem] border-[8px] border-dark-border flex flex-col items-center justify-center relative overflow-hidden group cursor-grab active:cursor-grabbing"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.05)_0%,transparent_70%)] pointer-events-none" />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full z-10 touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
        />
      </div>

      <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-6 relative z-20 italic">
        <div className="bg-dark-bg p-10 rounded-[3rem] flex flex-col items-center gap-6 border-4 border-dark-border">
          <span className="text-[10px] font-black text-primary/70 uppercase tracking-[0.4em]">
            Heat Monitor
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-6xl font-black text-white italic tabular-nums">
              {Math.round(blocks.reduce((acc, b) => acc + getAvgEnergy(b), 0) / blocks.length)}
            </span>
            <span className="text-xl font-black text-text/80">°C</span>
          </div>
        </div>

        <div className="flex-1 bg-background p-6 rounded-[3rem] border-4 border-white flex flex-col gap-4 overflow-y-auto no-scrollbar">
          {blocks.map((block) => {
            const avg = getAvgEnergy(block);
            return (
              <div
                key={block.id}
                className="p-6 bg-surface rounded-[2rem] border-2 border-border space-y-4"
              >
                <div className="flex justify-between items-center px-2">
                  <span className="text-[9px] font-black text-neutral-400 uppercase tracking-widest">
                    {block.label} Block
                  </span>
                  <span className="text-2xl font-black text-text italic">
                    {Math.round(avg)}°C
                  </span>
                </div>
                <div className="h-3 bg-surface-muted rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    animate={{ width: `${avg}%`, backgroundColor: getColor(avg) }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
};

// Helpers
const createParticles = (energy: number, rows: number, cols: number): ThermalParticle[] => {
  const particles: ThermalParticle[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      particles.push({ r, c, energy, x: 0, y: 0, vx: 0, vy: 0 });
    }
  }
  return particles;
};

const createInitialBlocks = (): ThermalBlock[] => [
  {
    id: 1,
    label: 'Hot',
    rows: 7,
    cols: 7,
    x: 100,
    y: 150,
    particles: createParticles(100, 7, 7),
    color: '#ef4444',
  },
  {
    id: 2,
    label: 'Cold',
    rows: 7,
    cols: 7,
    x: 450,
    y: 150,
    particles: createParticles(5, 7, 7),
    color: '#3b82f6',
  },
];

const getColor = (energy: number): string => {
  const r = Math.min(255, Math.floor((energy / 100) * 255));
  const b = Math.min(255, Math.floor((1 - energy / 100) * 255));
  const g = 80;
  return `rgb(${r}, ${g}, ${b})`;
};

const getAvgEnergy = (block: ThermalBlock): number => {
  if (!block.particles.length) return 0;
  return block.particles.reduce((acc, p) => acc + p.energy, 0) / block.particles.length;
};

// Constants & Static Content
const PARTICLE_SPACING = 24;

const HELP_STEPS = [
  <>Drag the <b>Blue and Red blocks</b> to move them around.</>,
  <>Touch the blocks together to see <b>Heat Flow</b> from hot to cold.</>,
  <>Watch the particles <b>wiggle</b> faster when they are hot!</>,
];

// Types
interface ThermalParticle {
  r: number;
  c: number;
  energy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface ThermalBlock {
  id: number;
  label: string;
  rows: number;
  cols: number;
  x: number;
  y: number;
  particles: ThermalParticle[];
  color: string;
}


