import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { ArrowDown, ArrowUp, Gamepad2, Trophy, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { FormattedMessage } from 'react-intl';
import { HelpSteps } from '@shared';
import { useToolHeader } from '@contexts/HeaderContext';
import { useSettings } from '@contexts/SettingsContext';
import { audioEngine } from '@utils';
import { useLocalStorage, useAnimationFrame, useCanvasResize } from '@hooks';
import {
  ClassRexWorld,
  GamePhase,
  createInitialWorld,
  triggerJump,
  setDucking,
  stepWorld,
  drawWorld,
} from './ClassRex/game';

export const ClassRex: React.FC = () => {
  const { settings } = useSettings();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [gameState, setGameState] = useState<GamePhase>('START');
  const [score, setScore] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0);
  const [highScore, setHighScore] = useLocalStorage<number>('class_rex_high_score', 0);

  const worldRef = useRef<ClassRexWorld>(createInitialWorld('START'));
  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 900, height: 360 });
  const highScoreRef = useRef(highScore);
  const soundThemeRef = useRef(settings.soundTheme);

  useEffect(() => {
    highScoreRef.current = highScore;
  }, [highScore]);

  useEffect(() => {
    soundThemeRef.current = settings.soundTheme;
  }, [settings.soundTheme]);

  const startGame = useCallback(() => {
    const nextWorld = createInitialWorld('PLAYING');
    worldRef.current = nextWorld;
    setGameState('PLAYING');
    setScore(0);
    setSpeedMultiplier(1.0);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const resetGame = useCallback(() => {
    worldRef.current = createInitialWorld('START');
    setGameState('START');
    setScore(0);
    setSpeedMultiplier(1.0);
    audioEngine.playTick(soundThemeRef.current);
  }, []);

  const handleJumpAction = useCallback(() => {
    const world = worldRef.current;
    if (world.phase === 'PLAYING') {
      if (triggerJump(world)) {
        audioEngine.playTick(soundThemeRef.current);
      }
    } else if (world.phase === 'START' || world.phase === 'GAMEOVER') {
      startGame();
    }
  }, [startGame]);

  const handleDuckChange = useCallback((ducking: boolean) => {
    setDucking(worldRef.current, ducking);
  }, []);

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width, height } = canvasSizeRef.current;
    drawWorld(ctx, worldRef.current, width, height);
  }, []);

  const handleResize = useCallback(
    (width: number, height: number) => {
      if (width < 40 || height < 40) return;
      canvasSizeRef.current = { width, height };
      renderFrame();
    },
    [renderFrame]
  );

  useCanvasResize(canvasRef, containerRef, handleResize);

  const tick = useCallback(
    (deltaMs: number) => {
      const outcome = stepWorld(worldRef.current, deltaMs);

      if (outcome.score !== score) {
        setScore(outcome.score);
      }
      if (outcome.speedMultiplier !== speedMultiplier) {
        setSpeedMultiplier(outcome.speedMultiplier);
      }
      if (outcome.milestoneHit) {
        audioEngine.playSuccess(soundThemeRef.current);
      }
      if (outcome.didCrash) {
        setGameState('GAMEOVER');
        if (outcome.score > highScoreRef.current) {
          setHighScore(outcome.score);
        }
        audioEngine.playError(soundThemeRef.current);
      }

      renderFrame();
    },
    [renderFrame, score, setHighScore, speedMultiplier]
  );

  useAnimationFrame(tick, true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (!e.repeat) {
          handleJumpAction();
        }
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        handleDuckChange(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown') {
        handleDuckChange(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleJumpAction, handleDuckChange]);

  const headerActions = useMemo(
    () => (
      <div className="flex items-center gap-3 px-3 py-1.5 rounded-xl bg-warning-bg border-2 border-warning-border">
        <Trophy size={14} className="text-warning" aria-hidden="true" />
        <span className="text-[11px] font-black uppercase tracking-wider text-warning">
          <FormattedMessage id="classrex.hud.best" defaultMessage="Best" />
        </span>
        <span className="text-base font-black text-warning tabular-nums">{highScore}</span>
      </div>
    ),
    [highScore]
  );

  useToolHeader({
    help: HELP_CONTENT,
    onReset: resetGame,
    actions: headerActions,
  });

  return (
    <div className="flex-1 flex flex-col gap-3 sm:gap-4 h-full w-full min-h-0 glass-card rounded-[var(--radius-main)] border-4 border-white bg-surface p-3 sm:p-5 lg:p-6 overflow-hidden">
      {/* Compact HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="px-4 py-2 rounded-2xl bg-surface-muted border-2 border-border flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              <FormattedMessage id="classrex.hud.score" defaultMessage="Score" />
            </span>
            <span className="text-xl font-black text-text tabular-nums">{score}</span>
          </div>

          <div className="px-4 py-2 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex items-center gap-2">
            <Trophy size={14} className="text-emerald-600" aria-hidden="true" />
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
              <FormattedMessage id="classrex.hud.best" defaultMessage="Best" />
            </span>
            <span className="text-xl font-black text-emerald-700 tabular-nums">{highScore}</span>
          </div>
        </div>

        <div className="px-3.5 py-2 rounded-2xl bg-info-bg border-2 border-info-border flex items-center gap-1.5">
          <Zap size={14} className="text-info" aria-hidden="true" />
          <span className="text-[11px] font-black uppercase tracking-wider text-info">
            <FormattedMessage id="classrex.hud.speed" defaultMessage="Speed" />
          </span>
          <span className="text-sm font-black text-info tabular-nums">
            {speedMultiplier.toFixed(1)}×
          </span>
        </div>
      </div>

      {/* Responsive Game Stage */}
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          if (gameState === 'PLAYING') {
            e.preventDefault();
            handleJumpAction();
          }
        }}
        className="flex-1 min-h-[220px] relative rounded-3xl border-4 border-border overflow-hidden bg-sky-100 touch-none select-none cursor-pointer"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {gameState === 'START' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-0 flex items-center justify-center bg-surface/85 backdrop-blur-md p-4 z-20"
          >
            <div className="text-center space-y-5 max-w-sm w-full bg-surface border-4 border-border rounded-3xl p-6 sm:p-8">
              <div className="w-20 h-20 bg-emerald-500 rounded-3xl flex items-center justify-center text-white mx-auto">
                <Gamepad2 size={44} strokeWidth={2.5} aria-hidden="true" />
              </div>
              <h2 className="text-3xl sm:text-4xl font-black text-text tracking-tight uppercase">
                ClassRex
              </h2>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  startGame();
                }}
                className="w-full py-4 px-8 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black uppercase tracking-widest text-base transition-colors active:scale-95"
              >
                <FormattedMessage id="classrex.action.play" defaultMessage="Play" />
              </button>
            </div>
          </motion.div>
        )}

        {gameState === 'GAMEOVER' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-0 flex items-center justify-center bg-rose-950/60 backdrop-blur-md p-4 z-20"
          >
            <div className="text-center space-y-5 max-w-sm w-full bg-surface border-4 border-border rounded-3xl p-6 sm:p-8">
              <div className="w-16 h-16 bg-caution-bg rounded-2xl flex items-center justify-center text-caution mx-auto">
                <Trophy size={36} strokeWidth={2.5} aria-hidden="true" />
              </div>
              <h2 className="text-3xl font-black text-text tracking-tight uppercase">
                <FormattedMessage id="classrex.status.game_over" defaultMessage="Game Over" />
              </h2>
              <div className="flex justify-center items-center gap-8">
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    <FormattedMessage id="classrex.hud.score" defaultMessage="Score" />
                  </span>
                  <span className="text-4xl font-black text-text tabular-nums">{score}</span>
                </div>
                <div className="w-px h-10 bg-border" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-black text-warning uppercase tracking-widest">
                    <FormattedMessage id="classrex.hud.best" defaultMessage="Best" />
                  </span>
                  <span className="text-4xl font-black text-warning tabular-nums">
                    {highScore}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  startGame();
                }}
                className="w-full py-4 px-8 bg-primary text-white rounded-2xl font-black uppercase tracking-widest text-base transition-transform active:scale-95"
              >
                <FormattedMessage
                  id="classrex.action.play_again"
                  defaultMessage="Play Again"
                />
              </button>
            </div>
          </motion.div>
        )}
      </div>

      {/* Mobile Touch Controls + Desktop Hint */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <p className="hidden sm:block text-xs font-bold text-slate-400">
          <FormattedMessage
            id="classrex.status.controls_hint"
            defaultMessage="Space / Up to Jump • Down to Duck"
          />
        </p>

        <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleDuckChange(true);
            }}
            onPointerUp={() => handleDuckChange(false)}
            onPointerCancel={() => handleDuckChange(false)}
            onPointerLeave={() => handleDuckChange(false)}
            disabled={gameState !== 'PLAYING'}
            className="flex-1 sm:flex-none min-h-[44px] px-5 py-2.5 rounded-2xl bg-surface-muted border-2 border-border text-text font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-40 touch-none"
          >
            <ArrowDown size={16} aria-hidden="true" />
            <FormattedMessage id="classrex.action.duck" defaultMessage="Duck" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleJumpAction();
            }}
            className="flex-1 sm:flex-none min-h-[44px] px-6 py-2.5 rounded-2xl bg-emerald-600 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 touch-none"
          >
            <ArrowUp size={16} aria-hidden="true" />
            <FormattedMessage id="classrex.action.jump" defaultMessage="Jump" />
          </button>
        </div>
      </div>
    </div>
  );
};

const HELP_CONTENT = (
  <HelpSteps
    titleId="classrex.help.title"
    titleDefault="How to Play ClassRex"
    steps={[
      {
        id: 'classrex.help.step1',
        defaultMessage: 'Press Space, Up Arrow, or tap Jump to leap over cacti.',
      },
      {
        id: 'classrex.help.step2',
        defaultMessage: 'Hold Down Arrow or Duck to dodge flying dinosaurs.',
      },
      {
        id: 'classrex.help.step3',
        defaultMessage: 'The game speeds up as your score grows.',
      },
      {
        id: 'classrex.help.step4',
        defaultMessage: 'Try to beat your Best Score!',
      },
    ]}
  />
);
