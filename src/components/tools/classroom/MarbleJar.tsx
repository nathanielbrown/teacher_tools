import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Plus,
  Minus,
  RotateCcw,
  Sparkles,
  Trophy,
  MousePointer2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import Matter from 'matter-js';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { useToolHeader } from '@contexts/HeaderContext';
import { useLocalStorage, useIsMobile } from '@hooks';
import { TOOL_PALETTE } from '@data/palettes';
import { ToolPanel, SettingsPanel, HelpSteps } from '@shared';
import { FormattedMessage } from 'react-intl';

// 1. Types & Constants
interface JarStyle {
  id: string;
  nameId: string;
  width: number;
  height: number;
  wallAngle: number;
}

const getMarbleRadius = (isMobile: boolean) => (isMobile ? 12 : 20);
const getJarCenterY = (isMobile: boolean) => (isMobile ? 310 : 340);
const DEBUG_PHYSICS = false;

const getJarStyles = (isMobile: boolean): JarStyle[] => [
  { id: 'jar-small', nameId: 'marblejar.settings.style.jar-small', width: isMobile ? 145 : 220, height: isMobile ? 210 : 290, wallAngle: 0 },
  { id: 'jar-big', nameId: 'marblejar.settings.style.jar-big', width: isMobile ? 210 : 320, height: isMobile ? 265 : 370, wallAngle: 0 },
  { id: 'basin', nameId: 'marblejar.settings.style.basin', width: isMobile ? 240 : 460, height: isMobile ? 120 : 170, wallAngle: Math.PI / 8 },
];

const getJarGeometry = (jarStyle: JarStyle, panelWidth: number, isMobile: boolean) => {
  const { width: jarWidth, height: jarHeight, wallAngle } = jarStyle;
  const centerX = panelWidth / 2;
  const centerY = getJarCenterY(isMobile);
  const jarTop = centerY - jarHeight / 2;
  const jarBottom = centerY + jarHeight / 2;
  const topHalfWidth = jarWidth / 2 + jarHeight * Math.tan(wallAngle);
  const bottomHalfWidth = jarWidth / 2;

  return {
    centerX,
    centerY,
    jarWidth,
    jarHeight,
    wallAngle,
    jarTop,
    jarBottom,
    topHalfWidth,
    bottomHalfWidth,
    isJar: wallAngle === 0,
  };
};

const createJarWalls = (
  jarStyle: JarStyle,
  panelWidth: number,
  isMobile: boolean
): Matter.Body[] => {
  const wallOptions = { isStatic: true, friction: 0.1, restitution: 0.5 };
  const wallThickness = 40;
  const {
    centerX,
    centerY,
    jarWidth,
    jarHeight,
    wallAngle,
    jarBottom,
    topHalfWidth,
    bottomHalfWidth,
    isJar,
  } = getJarGeometry(jarStyle, panelWidth, isMobile);

  const ground = Matter.Bodies.rectangle(
    centerX,
    jarBottom + wallThickness / 2,
    jarWidth + wallThickness * 2,
    wallThickness,
    wallOptions
  );

  if (isJar) {
    const leftWall = Matter.Bodies.rectangle(
      centerX - bottomHalfWidth - wallThickness / 2,
      centerY,
      wallThickness,
      jarHeight,
      wallOptions
    );
    const rightWall = Matter.Bodies.rectangle(
      centerX + bottomHalfWidth + wallThickness / 2,
      centerY,
      wallThickness,
      jarHeight,
      wallOptions
    );
    return [ground, leftWall, rightWall];
  }

  const dx = topHalfWidth - bottomHalfWidth;
  const slopeLen = Math.hypot(dx, jarHeight);
  const midOffset = (topHalfWidth + bottomHalfWidth) / 2;
  const normalX = jarHeight / slopeLen;
  const normalY = dx / slopeLen;

  const leftWall = Matter.Bodies.rectangle(
    centerX - midOffset - normalX * (wallThickness / 2),
    centerY + normalY * (wallThickness / 2),
    wallThickness,
    slopeLen,
    { ...wallOptions, angle: -wallAngle }
  );

  const rightWall = Matter.Bodies.rectangle(
    centerX + midOffset + normalX * (wallThickness / 2),
    centerY + normalY * (wallThickness / 2),
    wallThickness,
    slopeLen,
    { ...wallOptions, angle: wallAngle }
  );

  return [ground, leftWall, rightWall];
};

// Help Content
const HELP_CONTENT = (
  <HelpSteps prefix="marblejar" stepCount={4} italic />
);

export const MarbleJar = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [marbleCount, setMarbleCount] = useLocalStorage<number>('marble_jar_count', 0);
  const [target, setTarget] = useLocalStorage<number>('marble_jar_target', 10);
  const [jarStyleId, setJarStyleId] = useLocalStorage<string>('marble_jar_style', 'jar-big');

  const currentPanelWidth = isMobile ? 400 : 1200;
  const currentPanelHeight = 800;

  const currentJarStyle = getJarStyles(isMobile).find(s => s.id === jarStyleId) || getJarStyles(isMobile)[1];
  const { width: JAR_WIDTH, height: JAR_HEIGHT } = currentJarStyle;
  const jarGeometry = getJarGeometry(currentJarStyle, currentPanelWidth, isMobile);

  const [isRewarding, setIsRewarding] = useState(false);
  const [hoverX, setHoverX] = useState<number | null>(null);

  const engineRef = useRef<Matter.Engine | null>(null);
  const runnerRef = useRef<Matter.Runner | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const marbleBodiesRef = useRef<Matter.Body[]>([]);

  const triggerReward = useCallback(() => {
    setIsRewarding(true);
    audioEngine.playAlarm(settings.soundTheme);

    const end = Date.now() + 4 * 1000;
    const colors = [...TOOL_PALETTE];
    (function frame() {
      confetti({ particleCount: 10, angle: 60, spread: 55, origin: { x: 0, y: 0.8 }, colors });
      confetti({ particleCount: 10, angle: 120, spread: 55, origin: { x: 1, y: 0.8 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    }());
  }, [settings.soundTheme]);

  const addMarble = useCallback((xPos = currentPanelWidth / 2) => {
    if (isRewarding) return;
    audioEngine.playTick(settings.soundTheme);

    const engine = engineRef.current;
    if (engine) {
      const color = TOOL_PALETTE[marbleCount % TOOL_PALETTE.length];
      const newMarble = Matter.Bodies.circle(
        xPos + (Math.random() * 10 - 5),
        -50,
        getMarbleRadius(isMobile),
        {
          restitution: 0.7,
          friction: 0.02,
          density: 0.05,
          render: { fillStyle: color }
        }
      );
      Matter.World.add(engine.world, newMarble);
      marbleBodiesRef.current.push(newMarble);
      setMarbleCount(prev => prev + 1);
    }
  }, [isRewarding, marbleCount, settings.soundTheme, currentPanelWidth, isMobile, setMarbleCount]);

  const removeLastMarble = useCallback(() => {
    if (isRewarding || marbleCount <= 0) return;
    const engine = engineRef.current;
    const lastBody = marbleBodiesRef.current.pop();
    if (engine && lastBody) {
      Matter.World.remove(engine.world, lastBody);
    }
    setMarbleCount((prev) => Math.max(0, prev - 1));
    audioEngine.playTick(settings.soundTheme);
  }, [isRewarding, marbleCount, settings.soundTheme, setMarbleCount]);

  const removeMarbleAtPoint = useCallback((x: number, y: number, isTouch = false) => {
    if (isRewarding) return;
    const engine = engineRef.current;
    if (!engine) return;

    const bodies = marbleBodiesRef.current;
    let clickedBodies = Matter.Query.point(bodies, { x, y });
    if (clickedBodies.length === 0 && isTouch) {
      const hitRadius = getMarbleRadius(isMobile) + 12;
      const nearby = bodies.find((b) => Math.hypot(b.position.x - x, b.position.y - y) <= hitRadius);
      if (nearby) clickedBodies = [nearby];
    }

    if (clickedBodies.length > 0 && marbleCount > 0) {
      const clickedBody = clickedBodies[0];
      Matter.World.remove(engine.world, clickedBody);
      marbleBodiesRef.current = marbleBodiesRef.current.filter(b => b !== clickedBody);
      setMarbleCount(prev => prev - 1);
      audioEngine.playTick(settings.soundTheme);
    } else {
      addMarble(x);
    }
  }, [isRewarding, marbleCount, addMarble, settings.soundTheme, setMarbleCount, isMobile]);

  const resetJarCore = useCallback(() => {
    setMarbleCount(0);
    setIsRewarding(false);
    audioEngine.playTick(settings.soundTheme);

    const engine = engineRef.current;
    if (engine) {
      Matter.World.clear(engine.world, false);
      marbleBodiesRef.current = [];
      const currentStyle = getJarStyles(isMobile).find(s => s.id === jarStyleId) || getJarStyles(isMobile)[1];
      Matter.World.add(engine.world, createJarWalls(currentStyle, currentPanelWidth, isMobile));
    }
  }, [settings.soundTheme, jarStyleId, currentPanelWidth, isMobile, setMarbleCount]);

  useEffect(() => {
    const engine = Matter.Engine.create();
    engineRef.current = engine;

    const currentStyle = getJarStyles(isMobile).find(s => s.id === jarStyleId) || getJarStyles(isMobile)[1];
    Matter.World.add(engine.world, createJarWalls(currentStyle, currentPanelWidth, isMobile));

    const runner = Matter.Runner.create();
    Matter.Runner.run(runner, engine);
    runnerRef.current = runner;

    let render: Matter.Render | null = null;
    if (DEBUG_PHYSICS) {
      render = Matter.Render.create({
        element: panelRef.current!,
        engine: engine,
        options: {
          width: currentPanelWidth,
          height: currentPanelHeight,
          wireframes: true,
          background: 'transparent'
        }
      });
      Matter.Render.run(render);
      (render.canvas as HTMLCanvasElement).className = "absolute inset-0 z-50 pointer-events-none opacity-50";
    }

    let animationFrameId: number;
    const renderLoop = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, currentPanelWidth, currentPanelHeight);

      // Destroy marbles that fall out
      const toRemove: Matter.Body[] = [];
      marbleBodiesRef.current.forEach(body => {
        if (body.position.y > currentPanelHeight + getMarbleRadius(isMobile) * 2) {
          toRemove.push(body);
        }
      });

      if (toRemove.length > 0) {
        toRemove.forEach(body => {
          Matter.World.remove(engine.world, body);
          marbleBodiesRef.current = marbleBodiesRef.current.filter(b => b !== body);
        });
        setMarbleCount(marbleBodiesRef.current.length);
      }

      marbleBodiesRef.current.forEach((body: Matter.Body) => {
        const { position } = body;
        const circleRadius = body.circleRadius ?? getMarbleRadius(isMobile);
        const color = typeof body.render.fillStyle === 'string' ? body.render.fillStyle : '#6366f1';

        ctx.save();
        ctx.translate(position.x, position.y);
        ctx.rotate(body.angle);

        const gradient = ctx.createRadialGradient(-circleRadius * 0.3, -circleRadius * 0.3, circleRadius * 0.1, 0, 0, circleRadius);
        gradient.addColorStop(0, color);
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.25)');

        ctx.beginPath();
        ctx.arc(0, 0, circleRadius, 0, 2 * Math.PI);
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-circleRadius * 0.38, -circleRadius * 0.38, circleRadius * 0.26, 0, 2 * Math.PI);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fill();

        ctx.restore();
      });

      animationFrameId = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    return () => {
      if (render) {
        Matter.Render.stop(render);
        render.canvas.remove();
      }
      Matter.Runner.stop(runner);
      Matter.Engine.clear(engine);
      cancelAnimationFrame(animationFrameId);
      marbleBodiesRef.current = [];
    };
  }, [JAR_WIDTH, JAR_HEIGHT, jarStyleId, currentPanelWidth, currentPanelHeight, isMobile, setMarbleCount]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const jarCenterY = getJarCenterY(isMobile);
    const spawnHalfSpread = Math.max(12, JAR_WIDTH * 0.25);

    while (marbleBodiesRef.current.length < marbleCount) {
      const color = TOOL_PALETTE[marbleBodiesRef.current.length % TOOL_PALETTE.length];
      const newMarble = Matter.Bodies.circle(
        currentPanelWidth / 2 + (Math.random() * spawnHalfSpread * 2 - spawnHalfSpread),
        jarCenterY - JAR_HEIGHT * 0.15 + (Math.random() * 30 - 15),
        getMarbleRadius(isMobile),
        {
          restitution: 0.7,
          friction: 0.02,
          density: 0.05,
          render: { fillStyle: color }
        }
      );
      Matter.World.add(engine.world, newMarble);
      marbleBodiesRef.current.push(newMarble);
    }

    if (marbleCount >= target && !isRewarding && marbleCount > 0) {
      triggerReward();
    }
  }, [marbleCount, target, jarStyleId, JAR_WIDTH, JAR_HEIGHT, triggerReward, isRewarding, currentPanelWidth, isMobile]);

  const { isConfigOpen, setIsConfigOpen } = useToolHeader({
    hasConfig: true,
    onReset: () => {
      resetJarCore();
      setIsConfigOpen(false);
    },
    help: HELP_CONTENT,
  });

  const resetJar = useCallback(() => {
    resetJarCore();
    setIsConfigOpen(false);
  }, [resetJarCore, setIsConfigOpen]);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (currentPanelWidth / rect.width);
    setHoverX(x);
  };

  const handlePointerLeave = () => {
    setHoverX(null);
  };

  const handlePanelPointerDown = (e: React.PointerEvent) => {
    if (!panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (currentPanelWidth / rect.width);
    const y = (e.clientY - rect.top) * (currentPanelHeight / rect.height);
    removeMarbleAtPoint(x, y, e.pointerType === 'touch');
  };

  // Precompute SVG paths aligned pixel-for-pixel with the Matter physics cavity
  const {
    centerX,
    jarTop,
    jarBottom,
    topHalfWidth,
    bottomHalfWidth,
    isJar,
    jarHeight,
  } = jarGeometry;

  const cornerRadius = isJar ? (isMobile ? 22 : 34) : 14;
  const topLeftX = centerX - topHalfWidth;
  const topRightX = centerX + topHalfWidth;
  const botLeftX = centerX - bottomHalfWidth;
  const botRightX = centerX + bottomHalfWidth;

  const jarOpenStrokePath = isJar
    ? `M ${topLeftX} ${jarTop} L ${botLeftX} ${jarBottom - cornerRadius} Q ${botLeftX} ${jarBottom} ${botLeftX + cornerRadius} ${jarBottom} L ${botRightX - cornerRadius} ${jarBottom} Q ${botRightX} ${jarBottom} ${botRightX} ${jarBottom - cornerRadius} L ${topRightX} ${jarTop}`
    : `M ${topLeftX} ${jarTop} L ${botLeftX} ${jarBottom - cornerRadius} Q ${botLeftX} ${jarBottom} ${botLeftX + cornerRadius} ${jarBottom} L ${botRightX - cornerRadius} ${jarBottom} Q ${botRightX} ${jarBottom} ${botRightX} ${jarBottom - cornerRadius} L ${topRightX} ${jarTop}`;

  const jarFillPath = `${jarOpenStrokePath} Z`;
  const tickCount = isJar ? 4 : 3;
  const goalLineY = jarTop + jarHeight * 0.14;
  const nextMarbleColor = TOOL_PALETTE[marbleCount % TOOL_PALETTE.length];

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full h-full font-['Outfit'] select-none overflow-hidden relative">
      <SettingsPanel
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        className="h-full"
        side="left"
      >
        <div className="space-y-10">
          {/* Goal Setting */}
          <div className="space-y-6">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.4em] block text-center">
              <FormattedMessage id="marblejar.settings.goal" defaultMessage="Reward Goal" />
            </label>
            <div className="flex items-center justify-center gap-8">
              <button
                onClick={() => { setTarget(t => Math.max(1, t - 5)); audioEngine.playTick(settings.soundTheme); }}
                className="p-4 bg-surface rounded-2xl border-4 border-border text-text/75 hover:text-primary hover:border-primary/40 active:scale-90 transition-all"
              >
                <Minus size={20} strokeWidth={4} />
              </button>
              <span className="text-5xl font-black text-text tabular-nums italic">{target}</span>
              <button
                onClick={() => { setTarget(t => Math.min(100, t + 5)); audioEngine.playTick(settings.soundTheme); }}
                className="p-4 bg-surface rounded-2xl border-4 border-border text-text/75 hover:text-primary hover:border-primary/40 active:scale-90 transition-all"
              >
                <Plus size={20} strokeWidth={4} />
              </button>
            </div>
          </div>

          {/* Style Setting */}
          <div className="space-y-6">
            <label className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.4em] block text-center">
              <FormattedMessage id="marblejar.settings.style" defaultMessage="Jar Style" />
            </label>
            <div className="grid grid-cols-1 gap-2">
              {getJarStyles(isMobile).map(style => (
                <button
                  key={style.id}
                  onClick={() => { setJarStyleId(style.id); audioEngine.playTick(settings.soundTheme); }}
                  className={`px-6 py-4 rounded-[1.5rem] border-4 transition-all flex items-center justify-between font-black text-xs uppercase tracking-widest ${jarStyleId === style.id
                    ? 'bg-primary border-primary text-white'
                    : 'bg-surface border-border text-text/75 hover:border-primary/40'
                    }`}
                >
                  <FormattedMessage id={style.nameId} defaultMessage={style.id} />
                  <RotateCcw size={14} className={jarStyleId === style.id ? 'text-white/80' : 'opacity-0'} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </SettingsPanel>

      <ToolPanel 
        baseWidth={currentPanelWidth} 
        baseHeight={currentPanelHeight} 
        fluid={false}
      >
        <div
          ref={panelRef}
          onPointerDown={handlePanelPointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="flex flex-col items-center justify-center w-full h-full relative group cursor-crosshair overflow-hidden touch-none select-none"
        >
          {/* Back Jar Layer (behind marbles canvas) */}
          <svg
            viewBox={`0 0 ${currentPanelWidth} ${currentPanelHeight}`}
            className="w-full h-full absolute inset-0 z-10 pointer-events-none"
            aria-hidden="true"
          >
            {/* Tinted glass interior */}
            <path d={jarFillPath} fill="rgba(56, 189, 248, 0.14)" />

            {/* Subtle goal line near top of jar */}
            <line
              x1={isJar ? botLeftX + 10 : topLeftX + (jarHeight * 0.14 * Math.tan(currentJarStyle.wallAngle)) + 8}
              y1={goalLineY}
              x2={isJar ? botRightX - 10 : topRightX - (jarHeight * 0.14 * Math.tan(currentJarStyle.wallAngle)) - 8}
              y2={goalLineY}
              stroke="currentColor"
              className="text-primary/45"
              strokeWidth={2.5}
              strokeDasharray="8 6"
            />

            {/* Measurement tick marks on inner left wall */}
            {Array.from({ length: tickCount }).map((_, idx) => {
              const frac = (idx + 1) / (tickCount + 1);
              const tickY = jarTop + jarHeight * frac;
              const leftWallX = isJar
                ? botLeftX
                : topLeftX + (tickY - jarTop) * Math.tan(currentJarStyle.wallAngle);
              return (
                <line
                  key={idx}
                  x1={leftWallX + 8}
                  y1={tickY}
                  x2={leftWallX + 26}
                  y2={tickY}
                  stroke="currentColor"
                  className="text-text/30"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Solid base strip under the jar */}
            <rect
              x={botLeftX + 14}
              y={jarBottom - 8}
              width={Math.max(0, botRightX - botLeftX - 28)}
              height={8}
              rx={4}
              fill="currentColor"
              className="text-text/15"
            />
          </svg>

          {/* Marbles Physics Canvas */}
          <canvas
            ref={canvasRef}
            width={currentPanelWidth}
            height={currentPanelHeight}
            className="w-full h-full absolute inset-0 z-20 pointer-events-none"
          />

          {/* Front Jar Layer (crisp glass outlines, rim & sheen in front of marbles) */}
          <svg
            viewBox={`0 0 ${currentPanelWidth} ${currentPanelHeight}`}
            className="w-full h-full absolute inset-0 z-20 pointer-events-none"
            aria-hidden="true"
            data-testid="marblejar-outline"
          >
            {/* Diagonal glass sheen reflections */}
            <line
              x1={botLeftX + 22}
              y1={jarTop + 26}
              x2={botLeftX + 22}
              y2={jarBottom - cornerRadius - 12}
              stroke="white"
              strokeOpacity={0.45}
              strokeWidth={6}
              strokeLinecap="round"
            />
            <line
              x1={botRightX - 24}
              y1={jarTop + 42}
              x2={botRightX - 24}
              y2={jarTop + Math.min(110, jarHeight * 0.35)}
              stroke="white"
              strokeOpacity={0.35}
              strokeWidth={4}
              strokeLinecap="round"
            />

            {/* High-contrast open-top jar outline */}
            <path
              d={jarOpenStrokePath}
              fill="none"
              stroke="currentColor"
              className="text-text/80"
              strokeWidth={7}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Jar neck / rim lips */}
            {isJar ? (
              <g>
                <rect
                  x={topLeftX - 10}
                  y={jarTop - 16}
                  width={topRightX - topLeftX + 20}
                  height={16}
                  rx={8}
                  fill="none"
                  stroke="currentColor"
                  className="text-text/80"
                  strokeWidth={6}
                />
                <line
                  x1={topLeftX + 4}
                  y1={jarTop - 8}
                  x2={topRightX - 4}
                  y2={jarTop - 8}
                  stroke="currentColor"
                  className="text-primary/40"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
              </g>
            ) : (
              <g>
                <line
                  x1={topLeftX - 10}
                  y1={jarTop}
                  x2={topLeftX + 10}
                  y2={jarTop}
                  stroke="currentColor"
                  className="text-text/80"
                  strokeWidth={7}
                  strokeLinecap="round"
                />
                <line
                  x1={topRightX - 10}
                  y1={jarTop}
                  x2={topRightX + 10}
                  y2={jarTop}
                  stroke="currentColor"
                  className="text-text/80"
                  strokeWidth={7}
                  strokeLinecap="round"
                />
              </g>
            )}
          </svg>

          {/* Status Display inside ToolPanel */}
          <div className="absolute bottom-8 left-0 right-0 flex items-center justify-center gap-8 md:gap-16 pointer-events-none z-30 italic">
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-black text-text/55 uppercase tracking-[0.4em] mb-2 leading-none">
                <FormattedMessage id="marblejar.status.marbles" defaultMessage="Marbles" />
              </span>
              <motion.span
                key={marbleCount}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="text-6xl md:text-8xl font-black text-text italic tracking-tighter leading-none tabular-nums"
              >
                {marbleCount}
              </motion.span>
            </div>

            <div className="w-px h-20 bg-border" />

            <div className="flex flex-col items-center">
              <span className="text-[10px] font-black text-text/55 uppercase tracking-[0.4em] mb-2 leading-none">
                <FormattedMessage id="marblejar.status.goal" defaultMessage="Goal" />
              </span>
              <span className="text-6xl md:text-8xl font-black text-primary italic tracking-tighter leading-none tabular-nums">
                {target}
              </span>
            </div>
          </div>

          {/* Drop Preview following mouse horizontally at top */}
          {hoverX !== null && !isRewarding && (
            <div
              style={{
                position: 'absolute',
                left: hoverX,
                top: 22,
                zIndex: 40,
                pointerEvents: 'none'
              }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-9 h-9 rounded-full border-4 border-white flex items-center justify-center overflow-hidden"
                style={{ x: '-50%', backgroundColor: nextMarbleColor }}
              >
                <div className="w-3 h-3 rounded-full bg-white/50 -translate-x-1 -translate-y-1" />
              </motion.div>
              <div
                className="w-px h-14 border-l-2 border-dashed border-text/25 mx-auto mt-1"
                style={{ transform: 'translateX(-50%)' }}
              />
            </div>
          )}

          {/* Tap Instruction & quick remove button */}
          <div className="absolute top-6 right-6 flex items-center gap-2 z-30">
            {marbleCount > 0 && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  removeLastMarble();
                }}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-surface/90 border-2 border-border hover:border-caution-border text-caution rounded-2xl backdrop-blur-md active:scale-90 transition-all"
                aria-label="Remove last marble"
              >
                <Minus size={18} strokeWidth={3} />
              </button>
            )}
            <div className="flex items-center gap-3 bg-surface/90 border-2 border-border px-4 py-2.5 rounded-2xl backdrop-blur-md pointer-events-none italic">
              <div className="text-right">
                <p className="text-[10px] font-black text-primary uppercase tracking-widest leading-none">
                  <FormattedMessage id="marblejar.status.ready" defaultMessage="Tap to add" />
                </p>
              </div>
              <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center text-white">
                <MousePointer2 size={16} strokeWidth={3} />
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Reward Overlay */}
      <AnimatePresence>
        {isRewarding && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-indigo-900/40 backdrop-blur-2xl p-8"
          >
            <motion.div
              initial={{ scale: 0.5, y: 100 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-surface rounded-card p-12 flex flex-col items-center text-center gap-8 border-8 border-border max-w-xl relative overflow-hidden italic"
            >
              <div className="relative">
                <div className="absolute -inset-12 bg-primary blur-3xl opacity-20 animate-pulse rounded-full" />
                <div className="w-40 h-40 rounded-card bg-primary flex items-center justify-center text-white relative z-10 rotate-3 border-8 border-white">
                  <Trophy size={80} strokeWidth={1.5} className="text-yellow-400" />
                </div>
                <div className="absolute -top-4 -right-4 w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center text-white animate-bounce z-20 border-4 border-white">
                  <Sparkles size={24} strokeWidth={3} />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-5xl font-black text-text leading-none uppercase tracking-tighter">
                  <FormattedMessage id="marblejar.reward.title" defaultMessage="Well Done!" />
                </h3>
                <div className="w-16 h-1.5 bg-primary mx-auto rounded-full" />
                <p className="text-base text-neutral-400 font-black uppercase tracking-widest">
                  <FormattedMessage id="marblejar.reward.subtitle" defaultMessage="Goal Reached!" />
                </p>
              </div>

              <button
                onClick={resetJar}
                className="w-full h-20 bg-primary text-white rounded-[2rem] font-black uppercase tracking-[0.2em] text-lg hover:bg-primary/90 transition-all flex items-center justify-center gap-4 border-4 border-white active:scale-95"
              >
                <RotateCcw size={24} strokeWidth={4} />
                <FormattedMessage id="marblejar.reward.reset" defaultMessage="Reset Jar" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
