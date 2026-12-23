import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Matter from 'matter-js';
import { MousePointer2 } from 'lucide-react';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps } from '@shared';
import { useAnimationFrame, useIsMobile } from '@hooks';
import {
  DEBUG_PHYSICS,
  TABLE_WIDTH,
  TABLE_HEIGHT,
  BALL_RADIUS,
  POCKET_RADIUS,
  POCKET_POSITIONS,
  BALL_COLORS,
  Point2D,
  PoolBall,
  ShotPrediction,
  getTablePoint,
  createPoolEngine,
  stepPoolEngine,
  computeShotPrediction,
} from './PoolGame/physics';

const TABLE_VISUAL_PAD = 40;

export const PoolGame: React.FC = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const stageRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Matter.Engine | null>(null);
  const renderRef = useRef<Matter.Render | null>(null);

  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [balls, setBalls] = useState<PoolBall[]>([]);
  const [cueBall, setCueBall] = useState<PoolBall | null>(null);
  const [isAiming, setIsAiming] = useState(false);
  const [aimPoint, setAimPoint] = useState<Point2D>({ x: 0, y: 0 });
  const [power, setPower] = useState(0);
  const [prediction, setPrediction] = useState<ShotPrediction | null>(null);
  const aimOriginRef = useRef<Point2D | null>(null);
  const isAimCancelledRef = useRef(false);

  const initPhysics = useCallback(() => {
    if (renderRef.current) {
      Matter.Render.stop(renderRef.current);
      renderRef.current.canvas.remove();
      renderRef.current = null;
    }

    if (engineRef.current) {
      Matter.Engine.clear(engineRef.current);
    }

    const engine = createPoolEngine(() => audioEngine.playSuccess(settings.soundTheme));
    engineRef.current = engine;

    if (DEBUG_PHYSICS && containerRef.current) {
      const render = Matter.Render.create({
        element: containerRef.current,
        engine,
        options: {
          width: TABLE_WIDTH,
          height: TABLE_HEIGHT,
          wireframes: true,
          background: 'transparent',
        },
      });

      if (render.canvas?.style) {
        render.canvas.style.position = 'absolute';
        render.canvas.style.top = '0';
        render.canvas.style.left = '0';
        render.canvas.style.pointerEvents = 'none';
        render.canvas.style.opacity = '0.7';
        render.canvas.style.zIndex = '100';
      }

      Matter.Render.run(render);
      renderRef.current = render;
    }

    setIsAiming(false);
    setPrediction(null);
  }, [settings.soundTheme]);

  useEffect(() => {
    initPhysics();
    return () => {
      if (renderRef.current) {
        Matter.Render.stop(renderRef.current);
        renderRef.current.canvas.remove();
        renderRef.current = null;
      }
      if (engineRef.current) {
        Matter.Engine.clear(engineRef.current);
      }
    };
  }, [initPhysics]);

  const stepPhysics = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const currentBalls = stepPoolEngine(engine);
    setBalls(currentBalls);
    setCueBall(currentBalls.find((b) => b.id === 'ball-0') ?? null);
  }, []);

  useAnimationFrame(stepPhysics, true);

  const helpContent = useMemo(
    () => <HelpSteps prefix="poolgame" stepCount={4} />,
    []
  );

  useToolHeader({
    help: helpContent,
    onReset: initPhysics,
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateStageSize = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({ width: rect.width, height: rect.height });
    };
    const resizeObserver = new ResizeObserver(updateStageSize);
    resizeObserver.observe(el);
    window.addEventListener('resize', updateStageSize);
    updateStageSize();
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateStageSize);
    };
  }, []);

  const isRotated = isMobile && (stageSize.width === 0 || stageSize.height >= stageSize.width);
  const logicalWidth = isRotated
    ? TABLE_HEIGHT + TABLE_VISUAL_PAD * 2
    : TABLE_WIDTH + TABLE_VISUAL_PAD * 2;
  const logicalHeight = isRotated
    ? TABLE_WIDTH + TABLE_VISUAL_PAD * 2
    : TABLE_HEIGHT + TABLE_VISUAL_PAD * 2;
  const tableScale =
    stageSize.width > 0 && stageSize.height > 0
      ? Math.min(stageSize.width / logicalWidth, stageSize.height / logicalHeight)
      : 1;

  const updateAim = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current || !cueBall || !engineRef.current) return;
      const point = getTablePoint(clientX, clientY, containerRef.current, isRotated);
      const origin = aimOriginRef.current ?? cueBall;
      const dx = point.x - origin.x;
      const dy = point.y - origin.y;
      const relativeAim = { x: cueBall.x + dx, y: cueBall.y + dy };
      const dist = Math.hypot(dx, dy);
      setAimPoint(relativeAim);
      setPower(Math.min(dist / 2, 50));
      setPrediction(dist >= 10 ? computeShotPrediction(engineRef.current, cueBall, relativeAim) : null);
    },
    [cueBall, isRotated]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cueBall || !engineRef.current || !containerRef.current) return;
    const bodies = Matter.Composite.allBodies(engineRef.current.world);
    const isMoving = bodies.some(
      (b) => b.label?.startsWith('ball-') && Matter.Vector.magnitude(b.velocity) > 0.1
    );
    if (isMoving) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const startPt = getTablePoint(e.clientX, e.clientY, containerRef.current, isRotated);
    aimOriginRef.current = startPt;
    isAimCancelledRef.current = false;
    setIsAiming(true);
    setAimPoint({ x: cueBall.x, y: cueBall.y });
    setPower(0);
    setPrediction(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isAiming && !isAimCancelledRef.current) updateAim(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    const dist = cueBall ? Math.hypot(cueBall.x - aimPoint.x, cueBall.y - aimPoint.y) : 0;
    if (isAiming && !isAimCancelledRef.current && cueBall && engineRef.current && dist >= 10) {
      const dx = cueBall.x - aimPoint.x;
      const dy = cueBall.y - aimPoint.y;
      const angle = Math.atan2(dy, dx);
      const force = Math.min(power * 0.0015, 0.15);
      const bodies = Matter.Composite.allBodies(engineRef.current.world);
      const cueBody = bodies.find((b) => b.label === 'ball-0');
      if (cueBody) {
        Matter.Body.applyForce(cueBody, cueBody.position, {
          x: Math.cos(angle) * force,
          y: Math.sin(angle) * force,
        });
        audioEngine.playTick(settings.soundTheme);
      }
    }
    aimOriginRef.current = null;
    isAimCancelledRef.current = false;
    setIsAiming(false);
    setPower(0);
    setPrediction(null);
  };

  const handleCancelShot = () => {
    isAimCancelledRef.current = true;
    aimOriginRef.current = null;
    setIsAiming(false);
    setPower(0);
    setPrediction(null);
  };

  const handlePointerCancel = () => {
    handleCancelShot();
  };

  return (
    <ToolPanel scalable={false}>
      <div className="w-full h-full flex-1 min-h-0 flex flex-col items-center justify-center relative overflow-hidden group bg-[#1a1a1a] rounded-card border-[8px] sm:border-[12px] border-[#3e2723]">
        <div className="tool-grid-bg opacity-30 pointer-events-none" />

        <div
          ref={stageRef}
          className="flex-1 min-h-0 w-full relative flex items-center justify-center overflow-hidden touch-none cursor-crosshair"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <div
            ref={containerRef}
            data-testid="pool-table"
            data-rotated={isRotated ? 'true' : 'false'}
            className="relative overflow-visible z-10 pointer-events-none shrink-0"
            style={{
              width: TABLE_WIDTH,
              height: TABLE_HEIGHT,
              transform: isRotated
                ? `scale(${tableScale}) rotate(-90deg)`
                : `scale(${tableScale})`,
              transformOrigin: 'center center',
              background: 'radial-gradient(ellipse at center, #1e824c 0%, #0a3d1c 100%)',
            }}
          >
          <svg
            width={TABLE_WIDTH}
            height={TABLE_HEIGHT}
            className="absolute inset-0 overflow-visible pointer-events-none"
          >
            <defs>
              <clipPath id="ballClip">
                <circle cx="0" cy="0" r={BALL_RADIUS} />
              </clipPath>
              <radialGradient id="ballVolume" cx="30%" cy="30%" r="70%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.6)" />
                <stop offset="40%" stopColor="rgba(255,255,255,0)" />
                <stop offset="100%" stopColor="rgba(0,0,0,0.6)" />
              </radialGradient>
              <radialGradient id="pocketGrad">
                <stop offset="0%" stopColor="#050505" />
                <stop offset="80%" stopColor="#1a1a1a" />
                <stop offset="100%" stopColor="#2c2c2c" />
              </radialGradient>
              <linearGradient id="cushionTop" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#229954" />
                <stop offset="100%" stopColor="#145a32" />
              </linearGradient>
              <linearGradient id="cushionBottom" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#229954" />
                <stop offset="100%" stopColor="#145a32" />
              </linearGradient>
              <linearGradient id="cushionLeft" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#229954" />
                <stop offset="100%" stopColor="#145a32" />
              </linearGradient>
              <linearGradient id="cushionRight" x1="100%" y1="0%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#229954" />
                <stop offset="100%" stopColor="#145a32" />
              </linearGradient>
              <linearGradient id="cueGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2a1a17" />
                <stop offset="80%" stopColor="#d2b48c" />
                <stop offset="100%" stopColor="#fff" />
              </linearGradient>
            </defs>

            {/* Visual Cushions */}
            <g>
              <polygon points="30,-20 370,-20 360,0 40,0" fill="url(#cushionTop)" />
              <polygon points="430,-20 770,-20 760,0 440,0" fill="url(#cushionTop)" />
              <polygon points="30,420 370,420 360,400 40,400" fill="url(#cushionBottom)" />
              <polygon points="430,420 770,420 760,400 440,400" fill="url(#cushionBottom)" />
              <polygon points="-20,30 -20,370 0,360 0,40" fill="url(#cushionLeft)" />
              <polygon points="820,30 820,370 800,360 800,40" fill="url(#cushionRight)" />
            </g>

            {/* Pockets */}
            {POCKET_POSITIONS.map((p, i) => (
              <g key={i}>
                <circle cx={p.x} cy={p.y} r={POCKET_RADIUS + 6} fill="#1a1110" />
                <circle cx={p.x} cy={p.y} r={POCKET_RADIUS} fill="url(#pocketGrad)" />
              </g>
            ))}

            {/* Prediction Lines */}
            {prediction && cueBall && (
              <g>
                <line
                  x1={cueBall.x}
                  y1={cueBall.y}
                  x2={prediction.impact.x}
                  y2={prediction.impact.y}
                  stroke="rgba(255,255,255,0.4)"
                  strokeWidth="1.5"
                  strokeDasharray="6,6"
                />
                {prediction.type === 'ball' && (
                  <>
                    <circle
                      cx={prediction.impact.x}
                      cy={prediction.impact.y}
                      r={BALL_RADIUS}
                      fill="rgba(255,255,255,0.1)"
                      stroke="rgba(255,255,255,0.4)"
                      strokeWidth="1"
                    />
                    <line
                      x1={prediction.impact.x}
                      y1={prediction.impact.y}
                      x2={prediction.impact.x + prediction.cuePath.dx}
                      y2={prediction.impact.y + prediction.cuePath.dy}
                      stroke="rgba(255,255,255,0.6)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <line
                      x1={prediction.targetPath.x}
                      y1={prediction.targetPath.y}
                      x2={prediction.targetPath.x + prediction.targetPath.dx}
                      y2={prediction.targetPath.y + prediction.targetPath.dy}
                      stroke="#f1c40f"
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0.9"
                    />
                    <circle
                      cx={prediction.targetPath.x + prediction.targetPath.dx}
                      cy={prediction.targetPath.y + prediction.targetPath.dy}
                      r="4"
                      fill="#f1c40f"
                    />
                    {renderCompassAngle(
                      prediction.targetPath.x,
                      prediction.targetPath.y,
                      prediction.targetPath.dx,
                      prediction.targetPath.dy,
                      isRotated
                    )}
                  </>
                )}
                {prediction.type === 'cushion' && (
                  <>
                    <circle
                      cx={prediction.impact.x}
                      cy={prediction.impact.y}
                      r={BALL_RADIUS}
                      fill="rgba(255,255,255,0.05)"
                      stroke="rgba(255,255,255,0.3)"
                      strokeWidth="1"
                    />
                    <line
                      x1={prediction.impact.x}
                      y1={prediction.impact.y}
                      x2={prediction.impact.x + prediction.bouncePath.dx}
                      y2={prediction.impact.y + prediction.bouncePath.dy}
                      stroke="#3498db"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray="8,6"
                      opacity="0.9"
                    />
                    <circle
                      cx={prediction.impact.x + prediction.bouncePath.dx}
                      cy={prediction.impact.y + prediction.bouncePath.dy}
                      r="4"
                      fill="#3498db"
                    />
                    {renderCompassAngle(
                      prediction.impact.x,
                      prediction.impact.y,
                      prediction.bouncePath.dx,
                      prediction.bouncePath.dy,
                      isRotated
                    )}
                  </>
                )}
              </g>
            )}

            {/* Cue Alignment */}
            {isAiming && cueBall && (
              <g>
                {(() => {
                  const angleRad = Math.atan2(cueBall.y - aimPoint.y, cueBall.x - aimPoint.x);
                  let angleDeg = Math.round((angleRad * 180) / Math.PI);
                  if (angleDeg < 0) angleDeg += 360;
                  const r = 45;
                  const endX = cueBall.x + r * Math.cos(angleRad);
                  const endY = cueBall.y + r * Math.sin(angleRad);
                  const largeArcFlag = angleDeg > 180 ? 1 : 0;
                  const angleTextX = cueBall.x + (r + 20) * Math.cos(angleRad / 2);
                  const angleTextY = cueBall.y + (r + 20) * Math.sin(angleRad / 2);
                  return (
                    <g>
                      <line
                        x1={cueBall.x}
                        y1={cueBall.y}
                        x2={cueBall.x + r}
                        y2={cueBall.y}
                        stroke="rgba(255,255,255,0.3)"
                        strokeWidth="1.5"
                      />
                      <path
                        d={`M ${cueBall.x + r} ${cueBall.y} A ${r} ${r} 0 ${largeArcFlag} 1 ${endX} ${endY}`}
                        fill="none"
                        stroke="rgba(255,255,255,0.6)"
                        strokeWidth="2.5"
                      />
                      <text
                        x={angleTextX}
                        y={angleTextY}
                        fill="white"
                        fontSize="14"
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        fontWeight="black"
                        transform={isRotated ? `rotate(90, ${angleTextX}, ${angleTextY})` : undefined}
                      >
                        {angleDeg}°
                      </text>
                    </g>
                  );
                })()}
                <g
                  transform={`rotate(${(Math.atan2(cueBall.y - aimPoint.y, cueBall.x - aimPoint.x) * 180) / Math.PI}, ${cueBall.x}, ${cueBall.y})`}
                >
                  <rect
                    x={cueBall.x - BALL_RADIUS - 300 - power * 2}
                    y={cueBall.y - 5}
                    width="300"
                    height="10"
                    fill="url(#cueGradient)"
                    rx="2"
                  />
                </g>
              </g>
            )}

            {/* Pool Balls */}
            {balls.map((ball) => (
              <g key={ball.id} transform={`translate(${ball.x}, ${ball.y})`}>
                <g transform={`rotate(${(ball.angle * 180) / Math.PI})`} clipPath="url(#ballClip)">
                  <circle r={BALL_RADIUS} fill={BALL_COLORS[ball.index] ?? '#ffffff'} />
                  {ball.index >= 9 && (
                    <rect
                      x={-BALL_RADIUS}
                      y={-BALL_RADIUS * 0.4}
                      width={BALL_RADIUS * 2}
                      height={BALL_RADIUS * 0.8}
                      fill="#fff"
                    />
                  )}
                  {ball.index > 0 && <circle r={BALL_RADIUS * 0.55} fill="#fff" />}
                  {ball.index > 0 && (
                    <text
                      y="3.5"
                      textAnchor="middle"
                      fontSize="10"
                      fill="#000"
                      fontWeight="black"
                      style={{ pointerEvents: 'none', userSelect: 'none', fontFamily: 'Outfit' }}
                    >
                      {ball.index}
                    </text>
                  )}
                </g>
                <circle r={BALL_RADIUS} fill="url(#ballVolume)" pointerEvents="none" />
                <circle
                  r={BALL_RADIUS}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="0.5"
                  pointerEvents="none"
                />
              </g>
            ))}
          </svg>
          </div>
        </div>

        {isMobile ? (
          <div className="shrink-0 w-full px-3 py-2 bg-black/40 border-t border-white/10 flex items-center justify-between gap-2 z-20">
            <div className="flex items-center gap-2.5 min-w-0 pointer-events-none">
              <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-white border border-white/20 shrink-0">
                <MousePointer2 size={16} strokeWidth={3} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-white uppercase tracking-widest leading-none">
                  Aim &amp; Shoot
                </p>
                <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mt-1 leading-none">
                  Drag Anywhere
                </p>
              </div>
            </div>
            {isAiming && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleCancelShot();
                }}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-rose-600 text-white text-xs font-black uppercase tracking-widest shrink-0"
              >
                Cancel Shot
              </button>
            )}
          </div>
        ) : (
          <div className="absolute bottom-12 right-12 flex items-center gap-4 z-20">
            {isAiming && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleCancelShot();
                }}
                className="min-h-[44px] px-4 py-2 rounded-2xl bg-rose-600 text-white text-xs font-black uppercase tracking-widest"
              >
                Cancel Shot
              </button>
            )}
            <div className="flex items-center gap-4 bg-white/5 border-2 border-white/10 p-6 rounded-[2rem] backdrop-blur-md pointer-events-none">
              <div className="text-right">
                <p className="text-[10px] font-black text-white uppercase tracking-widest leading-none">
                  Aim &amp; Shoot
                </p>
                <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mt-1.5 leading-none">
                  Drag Cue Ball
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white border border-white/20">
                <MousePointer2 size={20} strokeWidth={3} />
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolPanel>
  );
};

const renderCompassAngle = (
  cx: number,
  cy: number,
  targetDx: number,
  targetDy: number,
  isRotated = false
) => {
  const angleRad = Math.atan2(targetDy, targetDx);
  const compassRad = Math.atan2(targetDx, -targetDy);
  let compassDeg = Math.round((compassRad * 180) / Math.PI);
  if (compassDeg < 0) compassDeg += 360;
  const r = 25;
  const startX = cx;
  const startY = cy - r;
  const endX = cx + r * Math.cos(angleRad);
  const endY = cy + r * Math.sin(angleRad);
  const largeArcFlag = compassDeg > 180 ? 1 : 0;
  const bisectAngle = -Math.PI / 2 + compassRad / 2;
  const textX = cx + (r + 15) * Math.cos(bisectAngle);
  const textY = cy + (r + 15) * Math.sin(bisectAngle);

  return (
    <g>
      <line
        x1={cx}
        y1={cy}
        x2={cx}
        y2={cy - r}
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1"
        strokeDasharray="2,2"
      />
      <path
        d={`M ${startX} ${startY} A ${r} ${r} 0 ${largeArcFlag} 1 ${endX} ${endY}`}
        fill="none"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1.5"
      />
      <text
        x={textX}
        y={textY}
        fill="white"
        fontSize="10"
        textAnchor="middle"
        alignmentBaseline="middle"
        fontWeight="bold"
        transform={isRotated ? `rotate(90, ${textX}, ${textY})` : undefined}
      >
        {compassDeg}°
      </text>
    </g>
  );
};


