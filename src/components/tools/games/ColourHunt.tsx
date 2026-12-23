import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SkipForward,
  Square,
  Play,
} from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile } from '@hooks';
import { ToolPanel, HelpSteps } from '@shared';
import { FormattedMessage } from 'react-intl';
import { audioEngine } from '@utils';

// 1. Constants
const HUNT_COLORS = [
  { name: 'Red', hex: '#ef4444' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Teal', hex: '#14b8a6' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Lime', hex: '#84cc16' },
  { name: 'Amber', hex: '#f59e0b' },
];

// 2. Config (None)

// 3. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps prefix="colourHunt" stepCount={4} title="" italic />
);

// 4. Local Storage (None)

// 5. Classes (None)

// 6. Functions (None)

// 7. Component
export const ColourHunt = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();

  const [gameState, setGameState] = useState<'ready' | 'hunting' | 'finished'>('ready');
  const [targetColor, setTargetColor] = useState(HUNT_COLORS[0]);
  const [duration, setDuration] = useState(60);
  const [timer, setTimer] = useState(60);

  const timerRef = useRef<number | null>(null);

  useToolHeader({ help: HELP_INFO });

  const startHunt = useCallback(() => {
    const randomColor = HUNT_COLORS[Math.floor(Math.random() * HUNT_COLORS.length)];
    setTargetColor(randomColor);
    setTimer(duration);
    setGameState('hunting');
    audioEngine.playTick(settings.soundTheme);
  }, [duration, settings.soundTheme]);

  const stopHunt = useCallback(() => {
    setGameState('finished');
    if (timerRef.current) window.clearInterval(timerRef.current);
    audioEngine.playTick(settings.soundTheme);
  }, [settings.soundTheme]);

  const skipColor = useCallback(() => {
    const randomColor = HUNT_COLORS[Math.floor(Math.random() * HUNT_COLORS.length)];
    setTargetColor(randomColor);
    setTimer(duration);
    audioEngine.playTick(settings.soundTheme);
  }, [duration, settings.soundTheme]);

  const playAgain = useCallback(() => {
    startHunt();
  }, [startHunt]);

  useEffect(() => {
    if (gameState === 'hunting') {
      timerRef.current = window.setInterval(() => {
        setTimer(prev => {
          if (prev <= 1) {
            setGameState('finished');
            if (timerRef.current) window.clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [gameState]);

  return (
    <ToolPanel alignTop fluid={true} contentClassName="italic" baseWidth={isMobile ? 440 : 1000} baseHeight={750}>
      <div className={`flex-1 w-full h-full min-h-0 overflow-y-auto flex flex-col items-center justify-center gap-6 relative z-10 p-3 sm:p-6 ${isMobile ? '' : 'max-w-4xl mx-auto'}`}>

        <div className="w-full relative flex flex-col gap-6">
          <AnimatePresence mode="wait">
            {gameState === 'ready' ? (
              <motion.div
                key="ready"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className={`bg-surface border-card border-border flex flex-col items-center text-center gap-6 rounded-card ${isMobile ? 'p-8 w-full' : 'p-12 lg:p-16'}`}
              >
                <button
                  onClick={startHunt}
                  className="mt-4 flex items-center gap-6 px-10 py-6 sm:px-12 sm:py-8 bg-primary text-white rounded-card font-black uppercase tracking-widest text-xl sm:text-2xl hover:bg-primary/90 transition-all active:scale-95 touch-manipulation"
                >
                  <FormattedMessage id="colourHunt.start" defaultMessage="Start Hunt" />
                </button>
              </motion.div>
            ) : (
              <div className="flex flex-col gap-6 w-full items-center">
                <motion.div
                  key="active"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`w-full flex flex-col items-center justify-center min-h-[260px] sm:min-h-[350px] relative overflow-hidden transition-colors duration-700 border-8 border-white/20 rounded-card ${isMobile ? 'p-6' : 'p-12 lg:p-16'}`}
                  style={{ backgroundColor: targetColor.hex }}
                >
                  <div className="relative z-10 flex flex-col items-center gap-6 sm:gap-10">
                    <motion.h2
                      initial={{ y: 20, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      className="text-5xl sm:text-8xl lg:text-[10rem] font-black text-white uppercase tracking-tighter text-center leading-none italic break-words max-w-full"
                    >
                      <FormattedMessage id={`colourHunt.color.${targetColor.name.toLowerCase()}`} defaultMessage={targetColor.name} />
                    </motion.h2>

                    <AnimatePresence>
                      {gameState === 'finished' && (
                        <motion.div
                          initial={{ scale: 0, rotate: -10 }}
                          animate={{ scale: 1, rotate: 0 }}
                          className="bg-primary px-8 py-4 rounded-[2rem] border-4 border-white/20"
                        >
                          <span className="text-2xl sm:text-3xl font-black text-white uppercase tracking-widest italic">
                            <FormattedMessage id="colourHunt.timesUp" defaultMessage="Time's Up!" />
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>

                {/* Controls under the color */}
                <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 w-full">
                  <div className="bg-surface px-8 py-5 rounded-card border-card border-border flex flex-col items-center justify-center min-w-[160px]">
                    <div className="text-[10px] font-black text-text/50 uppercase tracking-widest mb-1">Time Left</div>
                    <div className="text-5xl sm:text-6xl font-black text-primary tabular-nums tracking-tighter leading-none italic">{timer}s</div>
                  </div>

                  {gameState === 'hunting' && (
                    <div className="flex gap-3 sm:gap-4">
                      <button
                        onClick={stopHunt}
                        className="w-16 h-16 sm:w-20 sm:h-20 bg-surface border-4 border-border rounded-3xl flex items-center justify-center text-text/60 hover:text-caution hover:border-caution-border transition-all active:scale-95 touch-manipulation"
                        title="Stop Hunt"
                      >
                        <Square size={28} fill="currentColor" />
                      </button>
                      <button
                        onClick={skipColor}
                        className="w-16 h-16 sm:w-20 sm:h-20 bg-surface border-4 border-border rounded-3xl flex items-center justify-center text-text/60 hover:text-primary hover:border-primary/30 transition-all active:scale-95 touch-manipulation"
                        title="Skip Color"
                      >
                        <SkipForward size={28} fill="currentColor" />
                      </button>
                    </div>
                  )}

                  {gameState === 'finished' && (
                    <button
                      onClick={playAgain}
                      className="flex items-center gap-4 px-10 py-6 sm:px-12 sm:py-8 bg-primary text-white rounded-card font-black uppercase tracking-widest text-lg sm:text-xl hover:bg-primary/90 transition-all active:scale-95 italic touch-manipulation"
                    >
                      <Play size={24} fill="currentColor" /> <FormattedMessage id="colourHunt.playAgain" defaultMessage="Play Again" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>

        {gameState === 'ready' && (
          <div className={`w-full bg-surface border-4 border-border p-5 sm:p-8 flex flex-wrap items-center justify-center gap-4 sm:gap-8 ${isMobile ? 'rounded-3xl' : 'rounded-card max-w-3xl'}`}>
            <div className="flex items-center gap-2 sm:gap-3">
              {[30, 60, 120].map(s => (
                <button
                  key={s}
                  onClick={() => { setDuration(s); setTimer(s); audioEngine.playTick(settings.soundTheme); }}
                  className={`min-h-[44px] px-6 sm:px-8 py-3 sm:py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all touch-manipulation ${
                    duration === s ? 'bg-primary text-white' : 'bg-surface-muted text-text/60 hover:bg-surface hover:border-primary/30 border-4 border-transparent'
                  }`}
                >
                  {s >= 60 ? `${s / 60}m` : `${s}s`}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </ToolPanel>
  );
};

