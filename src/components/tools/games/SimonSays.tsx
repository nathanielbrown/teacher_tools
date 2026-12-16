import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  ChevronRight,
  Timer,
  Zap,
} from 'lucide-react';
import { useSettings } from '@contexts/SettingsContext';
import { useToolHeader } from '@contexts/HeaderContext';
import { useIsMobile } from '@hooks';
import { audioEngine } from '@utils';
import { ToolPanel, HelpSteps } from '@shared';
import { FormattedMessage, useIntl } from 'react-intl';

// 1. Constants
const CATEGORIES = [
  {
    id: 'classic',
    nameKey: 'simonsays.category.classic',
    gradient: 'from-blue-400 to-indigo-500',
    commands: [
      { id: 'touch_nose', text: 'Touch your nose' },
      { id: 'clap_hands', text: 'Clap your hands' },
      { id: 'jump_3', text: 'Jump 3 times' },
      { id: 'touch_toes', text: 'Touch your toes' },
      { id: 'pat_head', text: 'Pat your head' },
      { id: 'stand_leg', text: 'Stand on one leg' },
      { id: 'spin_once', text: 'Spin around once' },
      { id: 'point_ceiling', text: 'Point to the ceiling' },
    ],
  },
  {
    id: 'stretching',
    nameKey: 'simonsays.category.stretching',
    gradient: 'from-emerald-400 to-teal-500',
    commands: [
      { id: 'reach_sky', text: 'Reach for the sky' },
      { id: 'touch_toes', text: 'Touch your toes' },
      { id: 'stretch_left', text: 'Side stretch left' },
      { id: 'stretch_right', text: 'Side stretch right' },
      { id: 'roll_shoulders', text: 'Roll your shoulders' },
      { id: 'neck_circles', text: 'Neck circles' },
      { id: 'reach_ankles', text: 'Reach for your ankles' },
      { id: 'arm_circles', text: 'Big arm circles' },
    ],
  },
  {
    id: 'animals',
    nameKey: 'simonsays.category.animals',
    gradient: 'from-orange-400 to-red-500',
    commands: [
      { id: 'hop_frog', text: 'Hop like a frog' },
      { id: 'roar_lion', text: 'Roar like a lion' },
      { id: 'flap_bird', text: 'Flap like a bird' },
      { id: 'slither_snake', text: 'Slither like a snake' },
      { id: 'waddle_penguin', text: 'Waddle like a penguin' },
      { id: 'stomp_elephant', text: 'Stomp like an elephant' },
      { id: 'bark_dog', text: 'Bark like a dog' },
      { id: 'tall_giraffe', text: 'Tall like a giraffe' },
    ],
  },
  {
    id: 'funny',
    nameKey: 'simonsays.category.funny',
    gradient: 'from-purple-400 to-pink-500',
    commands: [
      { id: 'stick_tongue', text: 'Stick out your tongue' },
      { id: 'wiggle_ears', text: 'Wiggle your ears' },
      { id: 'puff_cheeks', text: 'Puff your cheeks' },
      { id: 'blink_eyes', text: 'Blink both eyes' },
      { id: 'scowl_pirate', text: 'Scowl like a pirate' },
      { id: 'blow_kiss', text: 'Blow a kiss' },
      { id: 'show_teeth', text: 'Show your teeth' },
      { id: 'wink_friend', text: 'Wink at a friend' },
    ],
  },
  {
    id: 'miming',
    nameKey: 'simonsays.category.miming',
    gradient: 'from-amber-400 to-yellow-500',
    commands: [
      { id: 'brush_teeth', text: 'Brush your teeth' },
      { id: 'drive_car', text: 'Drive a car' },
      { id: 'play_guitar', text: 'Play the guitar' },
      { id: 'eat_apple', text: 'Eat an apple' },
      { id: 'open_gift', text: 'Open a gift' },
      { id: 'sleep_hands', text: 'Sleep on your hands' },
      { id: 'row_boat', text: 'Row a boat' },
      { id: 'talk_phone', text: 'Talk on the phone' },
    ],
  },
];

const TIMER_OPTIONS = [
  { label: 'Manual', value: 0 },
  { label: '5s', value: 5 },
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '60s', value: 60 },
];

// 2. Config (None)

// 3. Text (Help and Info)
const HELP_INFO = (
  <HelpSteps
    titleId="simonsays.help.title"
    titleDefault="How to Play"
    steps={[
      {
        id: 'simonsays.help.step1',
        defaultMessage: 'Choose a category to start the game.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'simonsays.help.step2',
        defaultMessage: 'When Simon says a command, everyone must follow it.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'simonsays.help.step3',
        defaultMessage: 'If Simon does not say it, do not move!',
        badgeClassName: 'bg-primary/5 text-primary',
      },
      {
        id: 'simonsays.help.step4',
        defaultMessage: 'Use the timer at the top for automatic mode.',
        badgeClassName: 'bg-primary/5 text-primary',
      },
    ]}
  />
);

// 4. Local Storage (None)

// 5. Classes (None)

// 6. Functions (None)

// 7. Component
export const SimonSays = () => {
  const { settings } = useSettings();
  const isMobile = useIsMobile();
  const intl = useIntl();

  const [gameState, setGameState] = useState<'menu' | 'playing'>('menu');
  const [selectedCategory, setSelectedCategory] = useState(CATEGORIES[0]);
  const [timerValue, setTimerValue] = useState(0); // 0 = Manual
  const [currentCommand, setCurrentCommand] = useState<{
    isSimon: boolean;
    command: { id: string; text: string };
  } | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(100);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const messageTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isMessageVisible, setIsMessageVisible] = useState(true);

  const generateCommand = useCallback(() => {
    if (messageTimeoutRef.current) clearTimeout(messageTimeoutRef.current);

    const isSimon = Math.random() > 0.3;
    const commands = selectedCategory.commands;
    const command = commands[Math.floor(Math.random() * commands.length)];

    setCurrentCommand({ isSimon, command });
    setProgress(100);
    audioEngine.playTick(settings.soundTheme);

    if (!isSimon) {
      setIsMessageVisible(false);
      messageTimeoutRef.current = setTimeout(() => {
        setIsMessageVisible(true);
      }, 5000);
    } else {
      setIsMessageVisible(true);
    }
  }, [selectedCategory, settings.soundTheme]);

  const resetGame = useCallback(() => {
    setGameState('menu');
    setCurrentCommand(null);
    setIsPaused(false);
    setProgress(100);
    setIsMessageVisible(true);
    if (timerRef.current) clearInterval(timerRef.current);
    if (messageTimeoutRef.current) clearTimeout(messageTimeoutRef.current);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (messageTimeoutRef.current) clearTimeout(messageTimeoutRef.current);
    };
  }, []);

  const startGame = (category: (typeof CATEGORIES)[number]) => {
    setSelectedCategory(category);
    setGameState('playing');
    generateCommand();
  };

  useEffect(() => {
    if (gameState === 'playing' && timerValue > 0 && !isPaused) {
      const step = 100 / (timerValue * 20); // 50ms intervals
      timerRef.current = setInterval(() => {
        setProgress(prev => {
          if (prev <= 0) {
            generateCommand();
            return 100;
          }
          return prev - step;
        });
      }, 50);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, timerValue, isPaused, generateCommand]);

  const headerActions = useMemo(() => {
    if (gameState === 'menu') return null;
    return (
      <div className="flex items-center gap-2 md:gap-4 italic">
        {isMobile ? (
          <select
            value={timerValue}
            onChange={(e) => {
              setTimerValue(Number(e.target.value));
              setProgress(100);
            }}
            className="px-4 py-2 bg-surface border-2 border-border text-text rounded-xl font-black text-[10px] uppercase tracking-widest outline-none focus:border-indigo-600 transition-all"
          >
            {TIMER_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.value === 0 ? intl.formatMessage({ id: 'simonsays.timer.manual', defaultMessage: 'Manual' }) : opt.label}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex bg-surface p-1 rounded-xl border-2 border-border">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                onClick={() => {
                  setTimerValue(opt.value);
                  setProgress(100);
                }}
                className={`px-3 py-1.5 rounded-lg font-black text-[10px] transition-all uppercase tracking-widest ${
                  timerValue === opt.value
                    ? 'bg-primary text-white'
                    : 'text-neutral-400 hover:text-primary'
                }`}
              >
                {opt.value === 0 ? (
                  <FormattedMessage id="simonsays.timer.manual" defaultMessage="Manual" />
                ) : opt.label}
              </button>
            ))}
          </div>
        )}

        {timerValue > 0 && (
          <button
            onClick={() => setIsPaused(!isPaused)}
            className={`p-2 rounded-xl transition-all border ${
              isPaused
                ? 'bg-success-bg text-success border-success-border'
                : 'bg-warning-bg text-warning border-warning-border'
            }`}
          >
            {isPaused ? <Play size={20} /> : <Pause size={20} />}
          </button>
        )}
      </div>
    );
  }, [gameState, timerValue, isPaused, isMobile, intl]);

  useToolHeader({ help: HELP_INFO, onReset: resetGame, actions: headerActions });

  return (
    <ToolPanel className="font-['Outfit'] select-none" baseWidth={isMobile ? 600 : 1200} baseHeight={800} fluid={!isMobile}>
      <AnimatePresence mode="wait">
        {gameState === 'menu' ? (
          <motion.div 
            key="menu"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex-1 flex flex-col items-center justify-center space-y-12"
          >
            <div className="text-center space-y-4 italic">
              <h1 className="text-6xl font-black text-text tracking-tighter uppercase leading-none">
                <FormattedMessage id="simonsays.title" defaultMessage="Simon Says" />
              </h1>
            </div>

            <div className={`grid gap-6 w-full max-w-6xl ${isMobile ? 'grid-cols-1 px-4' : 'md:grid-cols-3 lg:grid-cols-5'}`}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => startGame(cat)}
                  className={`group relative ${isMobile ? 'h-28' : 'h-64'} rounded-[2.5rem] overflow-hidden transition-all hover:scale-105 active:scale-95 `}
                >
                  <div className={`absolute inset-0 bg-gradient-to-br ${cat.gradient} opacity-90`} />
                  <div className={`absolute inset-0 flex flex-col items-center justify-center ${isMobile ? 'p-2' : 'p-6'} text-white space-y-4 italic`}>
                    <span className={`${isMobile ? 'text-xl' : 'text-2xl lg:text-3xl'} font-black tracking-tighter uppercase`}>
                      <FormattedMessage id={cat.nameKey} defaultMessage={cat.id.charAt(0).toUpperCase() + cat.id.slice(1)} />
                    </span>
                  </div>
                  <div className="absolute inset-0 bg-surface opacity-0 group-hover:opacity-10 transition-opacity" />
                </button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="playing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex-1 flex flex-col gap-8 relative h-full w-full"
          >
            <div className={`flex-1 flex flex-col items-center justify-center bg-surface relative overflow-hidden border-4 border-border ${isMobile ? 'rounded-none p-6' : 'rounded-[4rem] p-12'}`}>
               {/* Progress Bar (if auto-timer) */}
               {timerValue > 0 && (
                 <div className="absolute top-0 left-0 w-full h-3 bg-background">
                    <motion.div 
                       className="h-full bg-primary"
                       initial={{ width: '100%' }}
                       animate={{ width: `${progress}%` }}
                       transition={{ duration: 0.05, ease: 'linear' }}
                    />
                 </div>
               )}

               <AnimatePresence mode="wait">
                 <motion.div
                   key={`${currentCommand?.command.id}-${currentCommand?.isSimon}`}
                   initial={{ opacity: 0, scale: 0.9, y: 30 }}
                   animate={{ opacity: 1, scale: 1, y: 0 }}
                   exit={{ opacity: 0, scale: 1.1, y: -30 }}
                   transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                   className="text-center space-y-12 max-w-3xl flex flex-col items-center justify-center h-full mx-auto italic"
                 >
                    <div className="space-y-6 min-h-[80px] flex items-center justify-center">
                      {isMessageVisible && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className={`inline-flex items-center gap-3 px-8 py-3 rounded-full text-xl font-black uppercase tracking-widest italic ${
                            currentCommand?.isSimon
                              ? 'bg-blue-600 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {currentCommand?.isSimon ? (
                            <>
                              <Zap size={24} className="fill-white" />
                              <FormattedMessage id="simonsays.says" defaultMessage="Simon Says..." />
                            </>
                          ) : (
                            <>
                              <Timer size={24} className="fill-white" />
                              <FormattedMessage id="simonsays.didntsay" defaultMessage="Simon didn't say!" />
                            </>
                          )}
                        </motion.div>
                      )}
                    </div>

                    <h2 className="text-7xl md:text-9xl font-black text-text tracking-tighter leading-none uppercase">
                      <FormattedMessage
                        id={`simonsays.command.${currentCommand?.command.id}`}
                        defaultMessage={currentCommand?.command.text}
                      />
                    </h2>
                 </motion.div>
               </AnimatePresence>
            </div>

            {/* Next Command Button - only if Manual */}
            {timerValue === 0 && (
              <div className="flex justify-center pt-4 pb-4">
                <button
                  onClick={generateCommand}
                  className="group flex items-center gap-6 px-16 py-8 bg-primary text-white rounded-[3rem] font-black text-4xl hover:bg-primary/90 active:scale-95 transition-all tracking-tighter italic uppercase"
                >
                  <FormattedMessage id="simonsays.next" defaultMessage="Next" />
                  <ChevronRight size={48} className="group-hover:translate-x-2 transition-transform" />
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </ToolPanel>
  );
};

