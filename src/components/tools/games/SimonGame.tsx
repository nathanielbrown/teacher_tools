import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  RotateCcw,
  Gamepad2,
  Volume2,
} from 'lucide-react';
import { ToolPanel, HelpSteps } from '@shared';
import confetti from 'canvas-confetti';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile, useLocalStorage } from '@hooks';
import { audioEngine } from '@utils';

// 1. Constants
const NOTE_DURATION_SEC = 0.4;
const NOTE_HIGHLIGHT_MS = 400;

const COLORS = [
  { id: 0, color: 'green', bg: 'bg-green-500', activeBg: 'bg-green-300', freq: 415.30 },
  { id: 1, color: 'red', bg: 'bg-red-500', activeBg: 'bg-red-300', freq: 311.13 },
  { id: 2, color: 'yellow', bg: 'bg-yellow-400', activeBg: 'bg-yellow-200', freq: 247.94 },
  { id: 3, color: 'blue', bg: 'bg-blue-500', activeBg: 'bg-blue-300', freq: 207.65 },
];

// 2. Config (None)

// 3. Text (Help and Info)
const HELP_INFO = <HelpSteps prefix="simongame" stepCount={4} />;

// 4. Local Storage (In component)

// 5. Classes (None)

// 6. Functions (Helper)
const getNextColor = () => Math.floor(Math.random() * 4);

// 7. Component
export const SimonGame = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [gameState, setGameState] = useState<'menu' | 'playing' | 'playback' | 'gameover'>('menu');
  const [sequence, setSequence] = useState<number[]>([]);
  const [userStep, setUserStep] = useState(0);
  const [activeButton, setActiveButton] = useState<number | null>(null);
  const [highScore, setHighScore] = useLocalStorage<number>('simon_game_high_score', 0);
  const playbackAbortRef = useRef(0);
  const activeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      playbackAbortRef.current += 1;
      if (activeTimeoutRef.current) {
        clearTimeout(activeTimeoutRef.current);
        activeTimeoutRef.current = null;
      }
    };
  }, []);

  const resetGame = useCallback(() => {
    playbackAbortRef.current += 1;
    if (activeTimeoutRef.current) {
      clearTimeout(activeTimeoutRef.current);
      activeTimeoutRef.current = null;
    }
    setGameState('menu');
    setSequence([]);
    setUserStep(0);
    setActiveButton(null);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const playSequence = useCallback(async (newSequence: number[]) => {
    const token = ++playbackAbortRef.current;
    if (activeTimeoutRef.current) {
      clearTimeout(activeTimeoutRef.current);
      activeTimeoutRef.current = null;
    }
    setGameState('playback');
    await new Promise(r => setTimeout(r, 800));
    if (playbackAbortRef.current !== token) return;
    
    for (let i = 0; i < newSequence.length; i++) {
      if (playbackAbortRef.current !== token) return;
      const colorId = newSequence[i];
      const colorObj = COLORS[colorId];
      
      setActiveButton(colorId);
      audioEngine.playTone(colorObj.freq, NOTE_DURATION_SEC);
      await new Promise(r => setTimeout(r, 500));
      if (playbackAbortRef.current !== token) return;
      setActiveButton(null);
      await new Promise(r => setTimeout(r, 200));
    }
    
    if (playbackAbortRef.current !== token) return;
    setGameState('playing');
    setUserStep(0);
  }, []);

  const startGame = () => {
    const firstColor = getNextColor();
    const newSequence = [firstColor];
    setSequence(newSequence);
    playSequence(newSequence);
    audioEngine.playTick(settings.soundTheme);
  };

  const handleButtonClick = useCallback(async (id: number) => {
    if (gameState !== 'playing') return;
    
    const colorObj = COLORS[id];
    audioEngine.playTone(colorObj.freq, NOTE_DURATION_SEC);
    if (activeTimeoutRef.current) {
      clearTimeout(activeTimeoutRef.current);
    }
    setActiveButton(id);
    activeTimeoutRef.current = setTimeout(() => {
      setActiveButton(null);
      activeTimeoutRef.current = null;
    }, NOTE_HIGHLIGHT_MS);

    if (id === sequence[userStep]) {
      if (userStep === sequence.length - 1) {
        // Round complete
        const nextColor = getNextColor();
        const nextSequence = [...sequence, nextColor];
        setSequence(nextSequence);
        if (nextSequence.length - 1 > highScore) {
          setHighScore(nextSequence.length - 1);
        }
        playSequence(nextSequence);
      } else {
        setUserStep(prev => prev + 1);
      }
    } else {
      // Game Over
      setGameState('gameover');
      audioEngine.playAlarm(settings.soundTheme);
      if (sequence.length - 1 >= 5) {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      }
    }
  }, [gameState, sequence, userStep, highScore, playSequence, settings.soundTheme, setHighScore]);

  useToolHeader({ help: HELP_INFO, onReset: resetGame });

  return (
    <ToolPanel 
      baseWidth={isMobile ? 400 : 1200} 
      baseHeight={isMobile ? 800 : 900} 
      fluid={isMobile}
      alignTop={isMobile}
      contentClassName="items-center justify-center italic"
    >
      <AnimatePresence mode="wait">
        {gameState === 'menu' ? (
          <motion.div 
            key="menu"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            className="w-full max-w-xl flex flex-col items-center relative z-10 px-4"
          >
            {/* Branding Header */}
            <div className="text-center space-y-4 shrink-0 mb-8 lg:mb-12">
              <div className="space-y-1">
                 <h1 className="text-4xl lg:text-6xl font-black text-text tracking-tighter uppercase leading-none">Simon Game</h1>
              </div>
            </div>

            <div className="bg-slate-50/50 p-6 lg:p-16 rounded-card border-card border-white space-y-6 lg:space-y-12 w-full text-center">
               <div className="p-6 lg:p-10 bg-surface rounded-card border-card border-transparent hover:border-primary/20 transition-all group">
                  <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em] mb-2 lg:mb-4 block">Best Score</span>
                  <span className="text-5xl lg:text-7xl font-black text-primary italic tracking-tighter tabular-nums leading-none block group-hover:scale-110 transition-transform">{highScore}</span>
               </div>

               <button
                onClick={startGame}
                className="w-full h-20 lg:h-24 bg-primary text-white rounded-card font-black text-xl lg:text-2xl uppercase tracking-widest transition-all active:scale-95 flex items-center justify-center gap-4 lg:gap-6 hover:bg-primary/90"
              >
                <Play size={isMobile ? 24 : 32} fill="currentColor" strokeWidth={0} /> Play
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="playing"
            initial={{ opacity: 0, scale: 1.1, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="flex-1 flex flex-col items-center justify-center relative z-10 w-full px-4"
          >
            {/* Game Over Overlay */}
            <AnimatePresence>
              {gameState === 'gameover' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.1 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-surface/40 backdrop-blur-xl rounded-main m-2 md:m-4"
                >
                  <div className="bg-surface p-8 lg:p-16 rounded-card border-8 border-rose-500 flex flex-col items-center gap-6 lg:gap-10 text-center max-w-sm lg:max-w-md w-full mx-4">
                    <div className="w-16 h-16 lg:w-24 lg:h-24 bg-rose-500 rounded-2xl lg:rounded-[2rem] flex items-center justify-center text-white -rotate-6">
                      <RotateCcw size={isMobile ? 32 : 48} strokeWidth={3} />
                    </div>
                    <div>
                      <h2 className="text-2xl lg:text-4xl font-black text-text tracking-tighter uppercase leading-tight mb-1 lg:mb-2">Game Over</h2>
                      <p className="text-[10px] font-black text-neutral-400 uppercase tracking-[0.2em] italic">Score: {sequence.length - 1}</p>
                    </div>
                    <div className="flex flex-col gap-3 lg:gap-4 w-full">
                      <button
                        onClick={startGame}
                        className="w-full h-14 lg:h-20 bg-primary text-white font-black text-lg lg:text-xl uppercase tracking-widest rounded-2xl lg:rounded-[2rem] hover:bg-primary/90 transition-all active:scale-95 flex items-center justify-center gap-3 lg:gap-4"
                      >
                        <RotateCcw size={isMobile ? 18 : 24} strokeWidth={3} /> Try Again
                      </button>
                      <button
                        onClick={resetGame}
                        className="w-full h-12 lg:h-16 bg-background text-neutral-400 font-black text-[11px] lg:text-[12px] uppercase tracking-widest rounded-xl hover:bg-slate-100 transition-all"
                      >
                        Quit
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* In-Stage Score / Best Bar */}
            <div className="flex items-center gap-4 px-5 py-2 mb-4 bg-background border-2 border-border rounded-2xl">
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">Score</span>
                <span className="text-xl font-black text-text tabular-nums leading-none">
                  {gameState === 'gameover' ? Math.max(0, sequence.length - 1) : sequence.length}
                </span>
              </div>
              <div className="w-px h-7 bg-border" />
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-black text-primary/70 uppercase tracking-widest">Best</span>
                <span className="text-xl font-black text-primary tabular-nums leading-none">
                  {highScore}
                </span>
              </div>
            </div>

            {/* The Simon Circle Interface */}
            <div className={`grid grid-cols-2 gap-4 lg:gap-8 p-6 lg:p-12 bg-dark-bg rounded-main relative transition-all duration-700 ${gameState === 'gameover' ? 'opacity-20 blur-xl scale-90 rotate-3 pointer-events-none' : 'scale-100'}`}>
              <div className="absolute inset-0 bg-primary/5 rounded-main animate-pulse pointer-events-none" />
              
              {COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  onPointerDown={() => handleButtonClick(color.id)}
                  disabled={gameState !== 'playing'}
                  aria-label={color.color}
                  className={`
                    w-32 h-32 md:w-44 md:h-44 lg:w-56 lg:h-56 rounded-card transition-all duration-300 border-4 md:border-8 border-white/5 relative overflow-hidden group touch-none
                    ${activeButton === color.id ? `${color.activeBg} scale-105` : `${color.bg} opacity-40 [@media(hover:hover)]:hover:opacity-100 hover:border-white/20`}
                    ${gameState === 'playing' ? 'cursor-pointer active:scale-90 active:opacity-100' : 'cursor-default'}
                  `}
                >
                  <div className="absolute inset-2 md:inset-3 border-2 md:border-4 border-white/10 rounded-card pointer-events-none" />
                  <div className="absolute top-3 md:top-4 lg:top-6 left-3 md:left-4 lg:left-6 w-2 h-2 lg:w-3 lg:h-3 rounded-full bg-surface/20 group-hover:bg-surface/40 transition-colors pointer-events-none" />
                </button>
              ))}
              
              {/* Central Core Indicator */}
              <div className={`absolute inset-0 m-auto ${isMobile ? 'w-20 h-20' : 'w-24 h-24 lg:w-44 lg:h-44'} bg-dark-bg rounded-full flex items-center justify-center border-[6px] lg:border-[12px] border-dark-border group/center`}>
                <div className="text-center relative">
                  <div className="absolute -inset-8 lg:-inset-12 bg-primary/20 rounded-full blur-xl lg:blur-3xl opacity-0 group-hover/center:opacity-100 transition-opacity" />
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={gameState}
                      initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
                      className="relative z-10"
                    >
                      {gameState === 'playback' ? (
                        <div className="flex flex-col items-center gap-1 lg:gap-2">
                           <Volume2 size={isMobile ? 24 : 40} className="text-primary/70 animate-bounce" strokeWidth={3} />
                        </div>
                      ) : gameState === 'playing' ? (
                        <div className="flex flex-col items-center gap-1 lg:gap-2">
                           <div className="w-2.5 h-2.5 lg:w-4 lg:h-4 bg-emerald-400 rounded-full animate-pulse" />
                        </div>
                      ) : (
                        <Gamepad2 size={isMobile ? 24 : 40} className="text-text" strokeWidth={1} />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Status Feedback */}
            <div className="mt-8 lg:mt-16 text-center italic">
              <p className="text-[10px] lg:text-[12px] font-black text-slate-300 uppercase tracking-[0.4em] lg:tracking-[0.6em] animate-pulse">
                {gameState === 'playback' ? "Watch..." : 
                 gameState === 'playing' ? "Your turn!" : "Ready?"}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </ToolPanel>
  );
};

